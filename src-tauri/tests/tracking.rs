use playtrace::{Process, Tracker};
fn proc(exe: &str) -> Process {
    Process {
        exe: exe.into(),
        path: None,
    }
}

#[test]
fn tracks_known_games_once_and_ignores_other_apps() {
    let mut t = Tracker::open(":memory:").unwrap();
    let list = [
        proc("ELDENRING.EXE"),
        proc("eldenring.exe"),
        proc("browser.exe"),
        proc("bg3.exe"),
        proc("bg3_dx11.exe"),
    ];
    t.scan(&list, 100).unwrap();
    t.scan(&list, 103).unwrap();
    let data = t.snapshot().unwrap();
    assert_eq!(data.games.len(), 2);
    assert_eq!(data.sessions.len(), 2);
    assert!(data
        .sessions
        .iter()
        .all(|s| s.live && s.start == 100 && s.end == 103));
    t.scan(&[], 106).unwrap();
    assert!(t
        .snapshot()
        .unwrap()
        .sessions
        .iter()
        .all(|s| !s.live && s.end == 106));
}
#[test]
fn custom_path_is_case_insensitive_and_pause_retains_history() {
    let mut t = Tracker::open(":memory:").unwrap();
    t.add("Custom", "custom.exe", Some("C:/demo/custom.exe".into()), 0)
        .unwrap();
    assert!(t.add("Again", "CUSTOM.EXE", None, 0).is_err());
    t.scan(&[proc("custom.exe")], 100).unwrap();
    assert!(t.snapshot().unwrap().sessions.is_empty());
    let list = [Process {
        exe: "custom.exe".into(),
        path: Some("c:/DEMO/custom.exe".into()),
    }];
    t.scan(&list, 103).unwrap();
    t.scan(&list, 106).unwrap();
    t.set_tracking(false).unwrap();
    t.scan(&list, 109).unwrap();
    t.set_tracking(true).unwrap();
    t.change(1, true, false).unwrap();
    t.scan(&list, 112).unwrap();
    let data = t.snapshot().unwrap();
    assert!(data.games[0].pinned);
    assert_eq!(data.sessions.len(), 1);
    assert!(!data.sessions[0].live);
    assert_eq!(data.sessions[0].end, 106);
}
#[test]
fn gaps_and_clock_rollbacks_split_sessions() {
    let mut t = Tracker::open(":memory:").unwrap();
    for time in [100, 103, 900, 903, 50, 53] {
        t.scan(&[proc("eldenring.exe")], time).unwrap();
    }
    let data = t.snapshot().unwrap();
    assert_eq!(data.sessions.len(), 3);
    assert!(data.sessions.iter().all(|s| s.end - s.start == 3));
}
#[test]
fn disk_recovery_closes_at_last_checkpoint() {
    let file = std::env::temp_dir().join(format!("playtrace-test-{}.sqlite", std::process::id()));
    {
        let mut t = Tracker::open(&file).unwrap();
        t.scan(&[proc("eldenring.exe")], 100).unwrap();
        t.scan(&[proc("eldenring.exe")], 103).unwrap();
    }
    let data = Tracker::open(&file).unwrap().snapshot().unwrap();
    assert!(!data.sessions[0].live);
    assert_eq!(data.sessions[0].end, 103);
    std::fs::remove_file(file).unwrap();
}
#[cfg(unix)]
#[test]
fn detects_live_executable() {
    let dir = std::env::temp_dir().join(format!("playtrace-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let file = dir.join("playtest.exe");
    std::fs::copy("/bin/sleep", &file).unwrap();
    let mut child = std::process::Command::new(&file).arg("6").spawn().unwrap();
    let mut system = sysinfo::System::new();
    let list = playtrace::processes(&mut system);
    child.kill().unwrap();
    child.wait().unwrap();
    let after = playtrace::processes(&mut system);
    std::fs::remove_file(&file).unwrap();
    std::fs::remove_dir(dir).unwrap();
    assert!(list
        .iter()
        .any(|p| p.exe == "playtest.exe" && p.path.as_deref() == file.to_str()));
    assert!(!after.iter().any(|p| p.path.as_deref() == file.to_str()));
}

#[test]
fn generic_filename_requires_correct_installation_folder() {
    let mut t = Tracker::open(":memory:").unwrap();
    let mut game = proc("client-win64-shipping.exe");
    game.path = Some("C:/Other/game/client-win64-shipping.exe".into());
    t.scan(&[game.clone()], 100).unwrap();
    assert!(t.snapshot().unwrap().games.is_empty());
    game.path = Some("C:/Wuthering Waves/Game/Client-Win64-Shipping.exe".into());
    t.scan(&[game], 103).unwrap();
    assert_eq!(t.snapshot().unwrap().games[0].title, "Wuthering Waves");
}
