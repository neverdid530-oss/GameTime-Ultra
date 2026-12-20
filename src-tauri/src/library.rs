use super::*;
use std::path::{Path, PathBuf};
pub(crate) fn exe_name(value: &str) -> bool {
    let name = value.trim();
    name.len() > 4
        && name.to_ascii_lowercase().ends_with(".exe")
        && !name.contains(['/', '\\', ':', '"', '*', '?', '<', '>', '|'])
        && !name.chars().any(char::is_control)
}
pub(crate) fn program(value: &str) -> ResultStr<(String, Option<String>)> {
    let raw = value.trim().trim_matches('"');
    if exe_name(raw) {
        return Ok((raw.into(), None));
    }
    let p = Path::new(raw);
    let name = p.file_name().and_then(|s| s.to_str()).unwrap_or("");
    if !p.is_absolute() || raw.starts_with(['\\', '/']) || !exe_name(name) || !p.is_file() {
        return Err("Select a local .exe file or enter just its filename.".into());
    }
    Ok((name.into(), Some(raw.into())))
}
#[tauri::command]
pub async fn browse() -> ResultStr<Option<String>> {
    Ok(rfd::AsyncFileDialog::new()
        .add_filter("Windows program", &["exe"])
        .pick_file()
        .await
        .map(|file| file.path().to_string_lossy().into_owned()))
}
#[tauri::command]
pub fn save_program(
    state: State<Mutex<Tracker>>,
    title: String,
    value: String,
    app_kind: bool,
    replace: bool,
) -> ResultStr<()> {
    let name = title.trim();
    if name.is_empty() || name.len() > 320 {
        return Err("Enter a title".into());
    }
    let (exe, path) = program(&value)?;
    let mut t = state.lock().map_err(err)?;
    if detection::is_launcher(&exe) {
        if app_kind {return Err("Launchers are excluded from timers. Select the running game client instead.".into())}
    } else {
        detection::available(&t.db,name,&exe,path.as_deref())?;
    }
    let tx = t.db.transaction().map_err(err)?;
    let existing: Option<String> = tx
        .query_row(
            "SELECT title FROM games WHERE title=? COLLATE NOCASE",
            [name],
            |r| r.get(0),
        )
        .optional()
        .map_err(err)?;
    if existing.is_some() && !replace {
        return Err("That title already exists. Use its menu to link a new .exe.".into());
    }
    if replace && existing.as_deref() != Some(name) {
        return Err("Choose an existing title".into());
    }
    let file_key=path.as_deref().map(windows_path).unwrap_or_else(||exe.clone());
    if let Some(p)=&path {
        tx.execute("DELETE FROM found_games WHERE key=? AND state='review'",[windows_path(p)]).map_err(err)?;
    }
    tx.execute("INSERT INTO games VALUES(?,?,?) ON CONFLICT(title) DO UPDATE SET exe=excluded.exe,path=excluded.path",params![name,file_key,path]).map_err(|e|if e.to_string().contains("UNIQUE"){"This executable name is already tracked. Check your library or archived titles.".into()}else{err(e)})?;
    tx.execute("DELETE FROM timer_source WHERE title=?",[name]).map_err(err)?;
    tx.execute("INSERT INTO preferences(title,app) VALUES(?,?) ON CONFLICT(title) DO UPDATE SET app=excluded.app",params![name,app_kind]).map_err(err)?;
    tx.commit().map_err(err)?;
    if let Some(p) = &path {
        t.discovery.stop_review(p);
    }
    t.live.remove(name);
    t.detected.remove(name);
    Ok(())
}
#[tauri::command]
pub fn preference(
    state: State<Mutex<Tracker>>,
    title: String,
    field: String,
    value: bool,
) -> ResultStr<()> {
    let mut t = state.lock().map_err(err)?;
    if !["favorite", "archived", "app"].contains(&field.as_str()) {
        return Err("Unknown preference".into());
    }
    t.db.execute(&format!("INSERT INTO preferences(title,{field}) VALUES(?,?) ON CONFLICT(title) DO UPDATE SET {field}=excluded.{field}"),params![title,value]).map_err(err)?;
    if field == "app" && value && t.pin.as_ref() == Some(&title) {
        t.pin = None;
    }
    if field == "archived" && value {
        t.live.remove(&title);
        t.detected.remove(&title);
        if t.pin.as_ref() == Some(&title) {
            t.pin = None;
        }
    }
    Ok(())
}
// Unlink only the launch target. Keep automatic matching scoped to its original path.
pub(crate) fn unlink_play(t:&mut Tracker,title:&str,path:&str)->ResultStr<()> {
    let tx=t.db.transaction().map_err(err)?;
    let changed=tx.execute("UPDATE games SET path=NULL WHERE title=? AND path=?",
        params![title,path]).map_err(err)?;
    if changed!=1 {return Err("The Play shortcut changed. Reopen the game menu.".into())}
    tx.execute("INSERT OR REPLACE INTO timer_source(title,path) VALUES(?,?)",
        params![title,path]).map_err(err)?;
    tx.commit().map_err(err)
}

#[tauri::command]
pub fn reset_executable(state:State<Mutex<Tracker>>,title:String,path:String)->ResultStr<()> {
    let mut t=state.lock().map_err(err)?;
    unlink_play(&mut t,&title,&path)
}

#[tauri::command]
pub fn launch(state: State<Mutex<Tracker>>, title: String) -> ResultStr<()> {
    let raw: String = {
        let t = state.lock().map_err(err)?;
        if t.detected.contains(&title) {
            return Err("Already running".into());
        }
        t.db.query_row(
            "SELECT path FROM games WHERE title=? AND path IS NOT NULL",
            [title],
            |r| r.get(0),
        )
        .map_err(|_| "Link an executable first")?
    };
    let (_, path) = program(&raw)?;
    let p = PathBuf::from(path.ok_or("Link an executable first")?);
    let mut child = std::process::Command::new(&p)
        .current_dir(p.parent().ok_or("Missing parent folder")?)
        .spawn()
        .map_err(|e| format!("Could not start the program. {e}"))?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}
#[tauri::command]
pub fn pause_tracking(state: State<Mutex<Tracker>>, paused: bool) -> ResultStr<()> {
    let mut t = state.lock().map_err(err)?;
    t.paused = paused;
    t.discovery.reset();
    t.live.clear();
    Ok(())
}
#[tauri::command]
pub fn take_drop(state: State<Mutex<Tracker>>) -> ResultStr<Option<String>> {
    Ok(state.lock().map_err(err)?.pending.pop_front())
}

#[test]
fn filenames_only() {
    assert!(exe_name("Some Game.EXE"));
    for n in [
        "cmd.exe /c foo",
        "../test.exe",
        "file.bat",
        "*.exe",
        "C:\\bad.exe",
        "a.exe:evil.exe",
    ] {
        assert!(!exe_name(n))
    }
}
