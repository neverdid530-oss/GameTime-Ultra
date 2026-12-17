use playtrace::{processes, Process, Snapshot, Tracker};
use std::{
    path::Path,
    sync::{Arc, Mutex},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use sysinfo::System;
use tauri::{Manager, State};

struct Monitor {
    db: Tracker,
    error: Option<String>,
}
type Shared = Arc<Mutex<Monitor>>;

fn access<T>(
    state: State<Shared>,
    op: impl FnOnce(&mut Monitor) -> rusqlite::Result<T>,
) -> Result<T, String> {
    let mut monitor = state.lock().map_err(|_| "Tracker unavailable")?;
    op(&mut monitor).map_err(|err| err.to_string())
}
#[tauri::command]
fn snapshot(state: State<Shared>) -> Result<Snapshot, String> {
    let monitor = state.lock().map_err(|_| "Tracker unavailable")?;
    if let Some(error) = &monitor.error {
        return Err(error.clone());
    }
    monitor.db.snapshot().map_err(|err| err.to_string())
}

#[tauri::command]
fn set_tracking(state: State<Shared>, enabled: bool) -> Result<(), String> {
    access(state, |m| m.db.set_tracking(enabled))
}
#[tauri::command]
fn change_game(state: State<Shared>, id: i64, pinned: bool, enabled: bool) -> Result<(), String> {
    access(state, |m| m.db.change(id, pinned, enabled))
}
#[tauri::command]
fn add_game(
    state: State<Shared>,
    title: String,
    exe: String,
    path: Option<String>,
    steam: i64,
) -> Result<(), String> {
    let title = title.trim();
    let exe = exe.trim();
    if title.is_empty()
        || title.chars().count() > 100
        || exe.len() <= 4
        || exe.len() > 255
        || !exe.to_lowercase().ends_with(".exe")
        || exe.contains(['/', '\\', ':', '\0'])
        || !(0..=u32::MAX as i64).contains(&steam)
    {
        return Err("Enter a game title and an executable name ending in .exe.".into());
    }
    if let Some(p) = &path {
        let p = Path::new(p);
        if !p.is_absolute()
            || !p
                .file_name()
                .is_some_and(|s| s.to_string_lossy().to_lowercase() == exe.to_lowercase())
        {
            return Err("Select a matching executable file.".into());
        }
    }
    access(state, |m| m.db.add(title, exe, path, steam)).map_err(|e| {
        if e.contains("UNIQUE") {
            "That executable is already in your library.".into()
        } else {
            e
        }
    })
}
#[tauri::command]
async fn running() -> Result<Vec<Process>, String> {
    tauri::async_runtime::spawn_blocking(|| processes(&mut System::new()))
        .await
        .map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let directory = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let shared = Arc::new(Mutex::new(Monitor {
                db: Tracker::open(directory.join("playtrace.sqlite3"))?,
                error: None,
            }));
            app.manage(shared.clone());
            thread::spawn(move || {
                let mut system = System::new();
                loop {
                    let enabled = match shared.lock() {
                        Ok(m) => m.db.tracking().unwrap_or(true),
                        Err(_) => break,
                    };
                    if enabled {
                        let list = processes(&mut system);
                        let now = SystemTime::now()
                            .duration_since(UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_secs() as i64;
                        let Ok(mut monitor) = shared.lock() else {
                            break;
                        };
                        monitor.error = monitor.db.scan(&list, now).err().map(|e| e.to_string());
                    }
                    thread::sleep(Duration::from_secs(3));
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            snapshot,
            change_game,
            add_game,
            set_tracking,
            running
        ])
        .run(tauri::generate_context!())
        .expect("Unable to run Playtrace");
}
