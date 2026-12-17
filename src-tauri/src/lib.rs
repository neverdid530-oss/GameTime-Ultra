use rusqlite::{params, Connection, Result};
use serde::Serialize;
use std::{collections::HashSet, path::Path, sync::LazyLock};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

#[derive(Serialize, Debug, Clone)]
pub struct Process {
    pub exe: String,
    pub path: Option<String>,
}

pub fn processes(system: &mut System) -> Vec<Process> {
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet),
    );
    let mut list: Vec<_> = system
        .processes()
        .values()
        .filter_map(|process| {
            let exe = process.name().to_string_lossy().to_lowercase();
            exe.ends_with(".exe").then(|| Process {
                exe,
                path: process.exe().map(|v| v.to_string_lossy().into_owned()),
            })
        })
        .collect();
    list.sort_by(|a, b| (&a.exe, &a.path).cmp(&(&b.exe, &b.path)));
    list.dedup_by(|a, b| a.exe == b.exe && a.path == b.path);
    list
}

#[derive(Serialize, Debug)]
pub struct Game {
    pub id: i64,
    pub title: String,
    pub exe: String,
    pub path: Option<String>,
    pub steam: i64,
    pub pinned: bool,
    pub enabled: bool,
}

#[derive(Serialize, Debug)]
pub struct Session {
    pub game: i64,
    pub start: i64,
    pub end: i64,
    pub live: bool,
}

#[derive(Serialize)]
pub struct Snapshot {
    pub games: Vec<Game>,
    pub sessions: Vec<Session>,
    pub tracking: bool,
}

struct Entry {
    steam: i64,
    title: String,
    names: Vec<String>,
}
static GAMES: LazyLock<Vec<Entry>> = LazyLock::new(|| {
    let rows: Vec<Vec<serde_json::Value>> =
        serde_json::from_str(include_str!("../../src/catalog.json")).unwrap();
    rows.iter()
        .map(|r| Entry {
            steam: r[0].as_i64().unwrap(),
            title: r[1].as_str().unwrap().into(),
            names: r[2..].iter().map(|n| n.as_str().unwrap().into()).collect(),
        })
        .collect()
});

fn known(exe: &str) -> Option<&'static Entry> {
    GAMES
        .iter()
        .find(|g| g.names.iter().any(|n| n.eq_ignore_ascii_case(exe)))
}

pub struct Tracker(Connection);

impl Tracker {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        let db = Connection::open(path)?;
        db.execute_batch(
            "PRAGMA foreign_keys=ON;
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY, title TEXT NOT NULL, exe TEXT NOT NULL COLLATE NOCASE UNIQUE,
            path TEXT, steam INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0,
            enabled INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS sessions (
            game INTEGER NOT NULL REFERENCES games(id), start INTEGER NOT NULL,
            end INTEGER NOT NULL CHECK(end>=start), live INTEGER NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX IF NOT EXISTS active_game ON sessions(game) WHERE live=1;
        CREATE INDEX IF NOT EXISTS recent ON sessions(end DESC);
        CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
        INSERT OR IGNORE INTO preferences VALUES ('tracking',1);
        PRAGMA user_version=1;
        UPDATE sessions SET live=0 WHERE live=1;",
        )?;
        Ok(Self(db))
    }

    pub fn tracking(&self) -> Result<bool> {
        self.0.query_row(
            "SELECT value FROM preferences WHERE key='tracking'",
            [],
            |r| r.get(0),
        )
    }

    pub fn set_tracking(&mut self, enabled: bool) -> Result<()> {
        let tx = self.0.transaction()?;
        tx.execute(
            "UPDATE preferences SET value=? WHERE key='tracking'",
            [enabled],
        )?;
        if !enabled {
            tx.execute("UPDATE sessions SET live=0 WHERE live=1", [])?;
        }
        tx.commit()
    }

    pub fn add(&self, title: &str, exe: &str, path: Option<String>, steam: i64) -> Result<()> {
        self.0.execute(
            "INSERT INTO games(title,exe,path,steam) VALUES(?,?,?,?)",
            params![title, exe.to_lowercase(), path, steam],
        )?;
        Ok(())
    }

    pub fn change(&mut self, id: i64, pinned: bool, enabled: bool) -> Result<()> {
        let tx = self.0.transaction()?;
        tx.execute(
            "UPDATE games SET pinned=?,enabled=? WHERE id=?",
            params![pinned, enabled, id],
        )?;
        if !enabled {
            tx.execute("UPDATE sessions SET live=0 WHERE game=? AND live=1", [id])?;
        }
        tx.commit()
    }

    fn library(db: &Connection) -> Result<Vec<Game>> {
        let mut query=db.prepare("SELECT id,title,exe,path,steam,pinned,enabled FROM games ORDER BY title COLLATE NOCASE")?;
        let rows = query.query_map([], |r| {
            Ok(Game {
                id: r.get(0)?,
                title: r.get(1)?,
                exe: r.get(2)?,
                path: r.get(3)?,
                steam: r.get(4)?,
                pinned: r.get(5)?,
                enabled: r.get(6)?,
            })
        })?;
        rows.collect()
    }

    // A session's end is always its last checkpoint, including after a crash or sleep.
    pub fn scan(&mut self, list: &[Process], now: i64) -> Result<()> {
        if !self.tracking()? {
            return Ok(());
        }
        let tx = self.0.transaction()?;
        let mut games = Self::library(&tx)?;
        let mut active = HashSet::new();
        for process in list {
            let entry = known(&process.exe);
            let matches = |g: &&Game| g.exe.eq_ignore_ascii_case(&process.exe);
            let existing = games.iter().find(matches).or_else(|| {
                games
                    .iter()
                    .find(|g| entry.is_some_and(|e| e.names.contains(&g.exe)))
            });
            // Generic Unreal Engine binary used by multiple titles. Only infer
            // Wuthering Waves from its installation directory, never the filename alone.
            if process
                .exe
                .eq_ignore_ascii_case("client-win64-shipping.exe")
                && existing.is_none_or(|g| g.path.is_none() && g.title == "Wuthering Waves")
                && !process
                    .path
                    .as_ref()
                    .is_some_and(|p| p.to_lowercase().replace(' ', "").contains("wutheringwaves"))
            {
                continue;
            }
            let id = if let Some(game) = existing {
                if !game.enabled {
                    continue;
                }
                if let Some(path) = &game.path {
                    if !process
                        .path
                        .as_ref()
                        .is_some_and(|p| p.to_lowercase() == path.to_lowercase())
                    {
                        continue;
                    }
                }
                game.id
            } else if let Some(e) = entry {
                tx.execute(
                    "INSERT INTO games (title,exe,steam) VALUES(?,?,?)",
                    params![e.title, e.names[0], e.steam],
                )?;
                let id = tx.last_insert_rowid();
                games = Self::library(&tx)?;
                id
            } else {
                continue;
            };
            active.insert(id);
        }
        let open: Vec<(i64, i64)> = tx
            .prepare("SELECT game,end FROM sessions WHERE live=1")?
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<Result<_>>()?;
        for (id, end) in open {
            let continuous = (0..=15).contains(&(now - end));
            let keep = continuous && active.remove(&id);
            tx.execute(
                "UPDATE sessions SET live=?,end=? WHERE game=? AND live=1",
                params![keep, if continuous { now } else { end }, id],
            )?;
        }
        for id in active {
            tx.execute(
                "INSERT INTO sessions(game,start,end) VALUES(?,?,?)",
                params![id, now, now],
            )?;
        }
        tx.commit()
    }

    pub fn snapshot(&self) -> Result<Snapshot> {
        let mut query = self
            .0
            .prepare("SELECT game,start,end,live FROM sessions ORDER BY end DESC,start DESC")?;
        let sessions = query
            .query_map([], |r| {
                Ok(Session {
                    game: r.get(0)?,
                    start: r.get(1)?,
                    end: r.get(2)?,
                    live: r.get(3)?,
                })
            })?
            .collect::<Result<_>>()?;
        Ok(Snapshot {
            games: Self::library(&self.0)?,
            sessions,
            tracking: self.tracking()?,
        })
    }
}
