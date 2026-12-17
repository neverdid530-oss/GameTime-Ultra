#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod features;
use rusqlite::{params, Connection};
use std::{
    collections::{HashMap, HashSet},
    sync::Mutex,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
use tauri::{Manager, State};

type ResultStr<T> = Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
struct Tracker {
    db: Connection,
    live: HashMap<String, i64>,
    pin: Option<String>,
    warning: String,
    last: i64,
    error: Option<String>,
}
#[derive(serde::Serialize)]
struct Game {
    title: String,
    exe: String,
    live: bool,
    sessions: Vec<(i64, i64)>,
}
impl Tracker {
    fn new(db: Connection) -> ResultStr<Self> {
        db.execute_batch("PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS games(title TEXT PRIMARY KEY,exe TEXT UNIQUE COLLATE NOCASE,path TEXT);
 CREATE TABLE IF NOT EXISTS deaths(title TEXT PRIMARY KEY REFERENCES games(title),n INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY,title TEXT REFERENCES games(title),start INTEGER,stop INTEGER);
 CREATE INDEX IF NOT EXISTS game_time ON sessions(title,start);
 INSERT OR IGNORE INTO games VALUES
 ('Wuthering Waves','Client-Win64-Shipping.exe',NULL),
 ('Cyberpunk 2077','Cyberpunk2077.exe',NULL),
 ('Red Dead Redemption 2','RDR2.exe',NULL),
 ('Honkai Star Rail','StarRail.exe',NULL),
 ('Genshin Impact','GenshinImpact.exe',NULL),
 ('Elden Ring','eldenring.exe',NULL);").map_err(err)?;
        Ok(Self {
            db,
            live: HashMap::new(),
            pin: None,
            warning: String::new(),
            last: 0,
            error: None,
        })
    }
    fn rules(&self) -> ResultStr<Vec<(String, String, Option<String>)>> {
        let mut q = self
            .db
            .prepare("SELECT title,exe,path FROM games ORDER BY title")
            .map_err(err)?;
        let rows = q
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }
    fn tick(&mut self, now: i64, running: HashSet<String>) -> ResultStr<()> {
        let tx = self.db.transaction().map_err(err)?;
        let mut next = HashMap::new();
        let continuous = now >= self.last && now - self.last <= 15;
        for title in running {
            let id = if let Some(&id) = self.live.get(&title).filter(|_| continuous) {
                tx.execute("UPDATE sessions SET stop=? WHERE id=?", params![now, id])
                    .map_err(err)?;
                id
            } else {
                tx.execute(
                    "INSERT INTO sessions(title,start,stop) VALUES(?,?,?)",
                    params![title, now, now],
                )
                .map_err(err)?;
                tx.last_insert_rowid()
            };
            next.insert(title, id);
        }
        tx.commit().map_err(err)?;
        self.live = next;
        self.last = now;
        Ok(())
    }
}
#[tauri::command]
fn dashboard(state: State<Mutex<Tracker>>) -> ResultStr<Vec<Game>> {
    let t = state.lock().map_err(err)?;
    if let Some(e) = &t.error {
        return Err(e.clone());
    }
    let mut q = t
        .db
        .prepare("SELECT start,stop FROM sessions WHERE title=? AND stop>start ORDER BY start DESC")
        .map_err(err)?;
    t.rules()?
        .into_iter()
        .map(|(title, exe, _)| {
            let sessions = q
                .query_map([&title], |r| Ok((r.get(0)?, r.get(1)?)))
                .map_err(err)?
                .collect::<Result<_, _>>()
                .map_err(err)?;
            Ok(Game {
                live: t.live.contains_key(&title),
                title,
                exe,
                sessions,
            })
        })
        .collect()
}
#[tauri::command]
async fn add_game(title: String, state: State<'_, Mutex<Tracker>>) -> ResultStr<()> {
    let title = title.trim();
    if title.is_empty() {
        return Err("Enter a game name".into());
    }
    let Some(file) = rfd::AsyncFileDialog::new()
        .add_filter("Windows game", &["exe"])
        .pick_file()
        .await
    else {
        return Ok(());
    };
    let exe = file.file_name();
    if !exe.to_lowercase().ends_with(".exe") {
        return Err("Choose an .exe file".into());
    }
    let path = file.path().to_string_lossy().to_lowercase();
    let t = state.lock().map_err(err)?;
    t.db.execute("INSERT INTO games VALUES(?,?,?) ON CONFLICT(title) DO UPDATE SET exe=excluded.exe,path=excluded.path",params![title,exe,path]).map_err(|e|if e.to_string().contains("UNIQUE"){"Executable name already tracked. Use its existing game title.".into()}else{err(e)})?;
    Ok(())
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    window.app_handle().exit(0)
                } else {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(Mutex::new(
                Tracker::new(Connection::open(dir.join("playtime.sqlite3"))?)
                    .map_err(std::io::Error::other)?,
            ));
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut sys = System::new();
                loop {
                    sys.refresh_processes_specifics(
                        ProcessesToUpdate::All,
                        true,
                        ProcessRefreshKind::nothing().with_exe(UpdateKind::Always),
                    );
                    let now = SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_secs() as i64;
                    {
                        let state = handle.state::<Mutex<Tracker>>();
                        let mut t = state.lock().unwrap();
                        let result = t.rules().and_then(|rules| {
                            let running = rules
                                .into_iter()
                                .filter(|(_, exe, path)| {
                                    sys.processes().values().any(|p| {
                                        p.name().to_string_lossy().eq_ignore_ascii_case(exe)
                                            && match path {
                                                Some(full) => p.exe().is_some_and(|f| {
                                                    f.to_string_lossy().to_lowercase() == *full
                                                }),
                                                None if exe == "Client-Win64-Shipping.exe" => {
                                                    p.exe().is_some_and(|f| {
                                                        f.to_string_lossy()
                                                            .to_lowercase()
                                                            .replace(' ', "")
                                                            .contains("wutheringwaves")
                                                    })
                                                }
                                                None => true,
                                            }
                                    })
                                })
                                .map(|r| r.0)
                                .collect();
                            t.tick(now, running)
                        });
                        t.error = result.err();
                    }
                    std::thread::sleep(Duration::from_secs(5))
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            dashboard,
            add_game,
            features::keys,
            features::counter,
            features::hud,
            features::artwork,
            features::lookup
        ])
        .run(tauri::generate_context!())
        .expect("Failed to start GameTime Ultra");
}
#[test]
fn session_boundaries() {
    let mut t = Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    for n in [100, 105, 110, 200, 205, 210, 215] {
        t.tick(
            n,
            if n == 210 {
                HashSet::new()
            } else {
                HashSet::from(["Elden Ring".into()])
            },
        )
        .unwrap();
    }
    assert_eq!(
        t.db.query_row("SELECT count(*),sum(stop-start) FROM sessions", [], |r| Ok(
            (r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)
        ))
        .unwrap(),
        (3, 15)
    );
}

#[test]
fn counter_is_per_game_and_never_negative() {
    let mut t = Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    assert!(t.change(1).is_err());
    t.live.insert("Elden Ring".into(), 1);
    t.change(1).unwrap();
    t.live.insert("Cyberpunk 2077".into(), 2);
    assert!(t.change(1).is_err());
    t.pin = Some("Cyberpunk 2077".into());
    t.change(1).unwrap();
    t.change(-1).unwrap();
    t.change(-1).unwrap();
    let t = Tracker::new(t.db).unwrap();
    for (title, expected) in [("Cyberpunk 2077", 0), ("Elden Ring", 1)] {
        assert_eq!(
            t.db.query_row("SELECT n FROM deaths WHERE title=?", [title], |r| r
                .get::<_, i32>(0))
                .unwrap(),
            expected
        );
    }
}
