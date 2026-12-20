#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod detection;
mod desktop;
mod vault;
mod features;
mod game_icon;
mod performance;
mod launchers;
mod library;
mod processes;
use rusqlite::OptionalExtension;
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
// Steam can store forward slashes even when Windows reports backslashes.
fn windows_path(raw: &str) -> String {
    raw.trim_start_matches(r"\\?\")
        .replace('/', r"\")
        .to_lowercase()
}
struct Tracker {
    db: Connection,
    discovery: detection::Discovery,
    live: HashMap<String, i64>,
    pending: std::collections::VecDeque<String>,
    paused: bool,
    detected: HashSet<String>,
    clients: HashMap<String,String>,
    pin: Option<String>,
    warning: String,
    last: i64,
    error: Option<String>,
}
#[derive(serde::Serialize)]
struct Game {
    title: String,
    exe: String,
    path: Option<String>,
    tracking_path: Option<String>,
    matched_client: Option<String>,
    automatic_client: Option<&'static str>,
    custom_tracking: bool,
    tracking_reset: bool,
    launcher: bool,
    favorite: bool,
    app: bool,
    archived: bool,
    deaths: i64,
    live: bool,
    active_seconds: Option<i64>,
    sessions: Vec<(i64, i64)>,
}
impl Tracker {
    fn new(db: Connection) -> ResultStr<Self> {
        db.execute_batch("PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS games(title TEXT PRIMARY KEY,exe TEXT UNIQUE COLLATE NOCASE,path TEXT);
 CREATE TABLE IF NOT EXISTS preferences(title TEXT PRIMARY KEY REFERENCES games(title), favorite INTEGER DEFAULT 0, archived INTEGER DEFAULT 0, app INTEGER DEFAULT 0);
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
            discovery: detection::Discovery::init(&db)?,
            db,
            live: HashMap::new(),
            pending: Default::default(),
            paused: false,
            detected: HashSet::new(),
            clients: HashMap::new(),
            pin: None,
            warning: String::new(),
            last: 0,
            error: None,
        })
    }
    #[cfg(test)]
    fn rules(&self, include_archived: bool) -> ResultStr<Vec<(String, String, Option<String>)>> {
        let mut q = self
            .db
            .prepare("SELECT title,exe,path FROM games WHERE ? OR title NOT IN (SELECT title FROM preferences WHERE archived=1) ORDER BY title")
            .map_err(err)?;
        let rows = q
            .query_map([include_archived], |r| {
                Ok((r.get(0)?, r.get(1)?, r.get(2)?))
            })
            .map_err(err)?;
        rows.collect::<Result<_, _>>().map_err(err)
    }
    fn tick(&mut self, now: i64, running: HashSet<String>) -> ResultStr<()> {
        self.detected = running.clone();
        if self.paused {
            self.live.clear();
            return Ok(());
        }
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
#[derive(serde::Serialize)]
struct Dashboard {
    games: Vec<Game>,
    suggestions: i64,
}

#[tauri::command]
fn dashboard(state: State<Mutex<Tracker>>) -> ResultStr<Dashboard> {
    let t = state.lock().map_err(err)?;
    let suggestions = t.db.query_row("SELECT count(*) FROM found_games WHERE state='review'", [], |r|r.get(0)).map_err(err)?;
    Ok(Dashboard { games:snapshot(&t)?, suggestions })
}

// Two ordered queries per refresh, regardless of library size.
fn snapshot(t: &Tracker) -> ResultStr<Vec<Game>> {
    if let Some(e) = &t.error {
        return Err(e.clone());
    }
    let mut q=t.db.prepare_cached("SELECT g.title,g.exe,g.path,coalesce(p.favorite,0),coalesce(p.archived,0),
        coalesce(p.app,0),coalesce(d.n,0),o.exe,o.path,EXISTS(SELECT 1 FROM tracking_reset z WHERE z.title=g.title),s.path
        FROM games g LEFT JOIN timer_source s ON s.title=g.title LEFT JOIN preferences p ON p.title=g.title
        LEFT JOIN deaths d ON d.title=g.title LEFT JOIN tracking_override o ON o.title=g.title
        ORDER BY g.title").map_err(err)?;
    let mut games=q.query_map([],|r|{
        let title:String=r.get(0)?;
        let original:String=r.get(1)?;
        let path:Option<String>=r.get(2)?;
        let tracked:Option<String>=r.get(7)?;
        let custom_tracking=tracked.is_some();
        let tracking_reset:bool=r.get(9)?;
        let tracking_path=if tracking_reset {None} else if custom_tracking { r.get(8)? } else { path.clone().or(r.get(10)?) };
        // The database key is normalized for matching. Preserve the actual filename in the UI.
        let filename = detection::basename(path.as_deref().unwrap_or(original.as_str()));
        let launcher = detection::is_launcher(filename);
        let exe = tracked.unwrap_or_else(|| filename.to_owned());
        let live=t.detected.contains(&title);
        let matched_client=if live {t.clients.get(&title).cloned()} else {None};
        let automatic_client=if launcher && !custom_tracking {detection::title_alias(&title)} else {None};
        Ok(Game{live,tracking_reset,matched_client,automatic_client,title,exe,path,tracking_path,custom_tracking,launcher,
            favorite:r.get(3)?,archived:r.get(4)?,app:r.get(5)?,deaths:r.get(6)?,
            active_seconds:None,sessions:Vec::new()})
    }).map_err(err)?.collect::<Result<Vec<_>,_>>().map_err(err)?;
    let mut q=t.db.prepare_cached("SELECT title,id,start,stop FROM sessions ORDER BY title,start DESC").map_err(err)?;
    let mut rows=q.query([]).map_err(err)?;
    let positions:HashMap<String,usize>=games.iter().enumerate().map(|(i,g)|(g.title.clone(),i)).collect();
    while let Some(row)=rows.next().map_err(err)? {
        let title:String=row.get(0).map_err(err)?;
        let Some(&i)=positions.get(&title) else {continue};
        let id:i64=row.get(1).map_err(err)?;
        let start:i64=row.get(2).map_err(err)?;
        let end:i64=row.get(3).map_err(err)?;
        if end>start { games[i].sessions.push((start,end)); }
        if t.live.get(&title)==Some(&id){games[i].active_seconds=Some(end-start);}
    }
    Ok(games)
}

#[tauri::command]
fn discovery_report(state:State<Mutex<Tracker>>) -> ResultStr<detection::Report> {
    let t=state.lock().map_err(err)?;
    detection::report(&t)
}
#[tauri::command]
fn discovery_change(state:State<Mutex<Tracker>>, action:String, key:String, value:String) -> ResultStr<()> {
    state.lock().map_err(err)?.discovery_change(&action,&key,&value)
}
#[tauri::command]
fn set_tracking(state:State<Mutex<Tracker>>, title:String, value:Option<String>, reset:Option<bool>) -> ResultStr<()> {
    let binding=value.as_deref().map(library::program).transpose()?;
    let mut t=state.lock().map_err(err)?;
    if let Some((exe,path))=binding {
        detection::set_override(&mut t,&title,&exe,path.as_deref())
    } else {
        detection::reset_timer(&mut t,&title,!reset.unwrap_or(false))
    }
}
#[tauri::command]
async fn running_processes() -> ResultStr<Vec<processes::Program>> {
    tauri::async_runtime::spawn_blocking(processes::snapshot)
        .await
        .map_err(err)
}

#[tauri::command]
fn steamgrid_preferences() -> ResultStr<()> {
    std::process::Command::new("explorer.exe")
        .arg("https://www.steamgriddb.com/profile/preferences/api")
        .spawn()
        .map_err(err)?;
    Ok(())
}
#[tauri::command]
fn startup(app: tauri::AppHandle, enable: Option<bool>) -> ResultStr<bool> {
    use tauri_plugin_autostart::ManagerExt;
    let startup = app.autolaunch();
    if let Some(on) = enable {
        if on {
            startup.enable().map_err(err)?
        } else {
            startup.disable().map_err(err)?
        }
    }
    startup.is_enabled().map_err(err)
}
#[tauri::command]
async fn discover_games(service: String, custom: bool) -> ResultStr<Option<launchers::Discovery>> {
    let dir = if custom {
        let Some(f) = rfd::AsyncFileDialog::new()
            .set_title("Select a library containing game folders")
            .pick_folder()
            .await
        else {
            return Ok(None);
        };
        Some(f.path().to_owned())
    } else {
        None
    };
    tauri::async_runtime::spawn_blocking(move || launchers::discover(&service, dir))
        .await
        .map_err(err)?
        .map(Some)
}
#[tauri::command]
async fn save_recap(png: Vec<u8>) -> ResultStr<bool> {
    if png.len() > 8_000_000 || !png.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("Invalid recap image.".into());
    }
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name("GameTime-Wrapped.png")
        .add_filter("PNG image", &["png"])
        .save_file().await else { return Ok(false) };
    if !file.path().extension().is_some_and(|e| e.eq_ignore_ascii_case("png")) {
        return Err("Choose a .png file.".into());
    }
    let path = file.path().to_owned();
    tauri::async_runtime::spawn_blocking(move || std::fs::write(path, png))
        .await.map_err(err)?.map_err(err)?;
    Ok(true)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                if window.label() == "main" {
                    let state = window.state::<Mutex<Tracker>>();
                    if let Ok(mut t) = state.lock() {
                        for p in paths.iter().take(32) {
                            if p.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe")) {
                                t.pending.push_back(p.to_string_lossy().into_owned())
                            }
                        }
                    };
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    if desktop::stays() {
                        api.prevent_close();
                        let _ = window.hide();
                    } else { window.app_handle().exit(0) }
                } else {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let _ = desktop::install(app);
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(Mutex::new(
                Tracker::new(Connection::open(dir.join("playtime.sqlite3"))?)
                    .map_err(std::io::Error::other)?,
            ));
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut sys = System::new();
                let mut scanner=detection::Scanner::default();
                desktop::listen();
                loop {
                    sys.refresh_processes_specifics(
                        ProcessesToUpdate::All,
                        true,
                        ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet),
                    );
                    let state=handle.state::<Mutex<Tracker>>();
                    let enabled={
                        let t=state.lock().unwrap();
                        !t.paused && t.discovery.mode!="off"
                    };
                    let index=scanner.sample(&sys,enabled);
                    let now = SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_secs() as i64;
                    let (quick,playing)={
                        let mut t=state.lock().unwrap();
                        t.error=t.scan(now,&index).err();
                        (t.discovery.confirming(),!t.paused && t.target().is_ok_and(|title|t.detected.contains(&title)))
                    };
                    if features::AUTO.load(std::sync::atomic::Ordering::Relaxed) {
                        if let Some(w)=handle.get_webview_window("overlay"){
                            if w.is_visible().ok()==Some(!playing) {
                                let _=if playing {features::show_overlay(&w)} else {w.hide()};
                            }
                        }
                    }
                    std::thread::sleep(Duration::from_millis(450));
                    std::thread::park_timeout(Duration::from_millis(if quick {1050} else if index.launcher_focused {1550} else {3550}));
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            desktop::desktop,
            desktop::diagnostics,
            vault::vault,
            save_recap,
            dashboard,
            discovery_report,
            discovery_change,
            set_tracking,
            startup,
            discover_games,
            running_processes,
            steamgrid_preferences,
            library::save_program,
            library::browse,
            library::preference,
            library::take_drop,
            library::pause_tracking,
            library::launch,
            library::reset_executable,
            features::keys,
            detection::extra_paths,detection::return_game, features::metadata, features::steam_details, features::discover_feed, features::usage, performance::capture, features::reference, features::counter, game_icon::game_icon,
            features::hud,
            features::fit_overlay,
            features::overlay_input,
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
    t.detected.insert("Elden Ring".into());
    t.change(1).unwrap();
    t.detected.insert("Cyberpunk 2077".into());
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
#[test]
fn pause_splits_sessions_and_archive_excludes_rules() {
    let mut t = Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    let running = HashSet::from(["Elden Ring".to_string()]);
    for n in [100, 105, 110, 115, 120, 125] {
        t.paused = n == 110 || n == 115;
        t.tick(n, running.clone()).unwrap();
        assert_eq!(t.detected, running)
    }
    assert_eq!(
        t.db.query_row("SELECT sum(stop-start) FROM sessions", [], |r| r
            .get::<_, i32>(0))
            .unwrap(),
        10
    );
    t.db.execute(
        "INSERT INTO preferences(title,archived) VALUES('Elden Ring',1)",
        [],
    )
    .unwrap();
    assert_eq!(t.rules(false).unwrap().len(), 5);
    assert_eq!(t.rules(true).unwrap().len(), 6);
}

#[test]
fn apps_do_not_take_over_the_game_counter() {
    let mut t = Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    t.db.execute("INSERT INTO games VALUES('Music','Music.exe',NULL)", [])
        .unwrap();
    t.db.execute("INSERT INTO preferences(title,app) VALUES('Music',1)", [])
        .unwrap();
    t.detected.insert("Music".into());
    assert!(t.change(1).is_err());
    t.detected.insert("Elden Ring".into());
    t.change(1).unwrap();
    let games = snapshot(&t).unwrap();
    assert!(games.iter().find(|g| g.title == "Music").unwrap().app);
    assert_eq!(
        games
            .iter()
            .find(|g| g.title == "Elden Ring")
            .unwrap()
            .deaths,
        1
    );
}
#[test]
fn upgrade_and_restore_preserve_existing_history() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE games(title TEXT PRIMARY KEY,exe TEXT UNIQUE COLLATE NOCASE,path TEXT);
 CREATE TABLE sessions(id INTEGER PRIMARY KEY,title TEXT REFERENCES games(title),start INTEGER,stop INTEGER);
 INSERT INTO games VALUES('Custom','demo.exe','C:/demo.exe');
 INSERT INTO sessions VALUES(5,'Custom',20,120);").unwrap();
    let mut t = Tracker::new(db).unwrap();
    for archived in [true, false] {
        t.db.execute("INSERT INTO preferences(title,archived,favorite) VALUES('Custom',?,1) ON CONFLICT(title) DO UPDATE SET archived=excluded.archived",[archived]).unwrap();
        t = Tracker::new(t.db).unwrap();
        assert_eq!(
            t.rules(false).unwrap().iter().any(|v| v.0 == "Custom"),
            !archived
        );
        let game = snapshot(&t)
            .unwrap()
            .into_iter()
            .find(|g| g.title == "Custom")
            .unwrap();
        assert!(game.favorite);
        assert_eq!(game.sessions, vec![(20, 120)]);
        assert_eq!(game.archived, archived);
    }
}

#[test]
fn launcher_and_process_paths_match() {
    let from_steam = windows_path("C:/Games/Example/Game.exe");
    assert_eq!(from_steam, windows_path(r"\\?\C:\games\Example\GAME.exe"));
    assert_ne!(from_steam, windows_path(r"D:\Games\Example\Game.exe"));
}
#[test]
fn active_seconds_reset_after_a_gap() {
    let mut t = Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    let read = |t: &Tracker| {
        snapshot(t)
            .unwrap()
            .into_iter()
            .find(|g| g.title == "Elden Ring")
            .unwrap()
            .active_seconds
    };
    let games = HashSet::from(["Elden Ring".to_string()]);
    t.tick(10, games.clone()).unwrap();
    t.tick(20, games.clone()).unwrap();
    assert_eq!(read(&t), Some(10));
    t.tick(60, games).unwrap();
    assert_eq!(read(&t), Some(0));
    t.tick(65, HashSet::new()).unwrap();
    assert_eq!(read(&t), None);
}
