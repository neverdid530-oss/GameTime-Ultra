// Local discovery only. No credentials, launch arguments or network requests.
use std::{
    collections::BTreeSet,
    env, fs,
    path::{Path, PathBuf},
};
#[derive(Default, serde::Serialize)]
pub struct Discovery {
    pub profiles: Vec<String>,
    pub games: Vec<Installed>,
}
#[derive(serde::Serialize)]
pub struct Installed {
    title: String,
    paths: Vec<String>,
}
fn text(path: &Path) -> Option<String> {
    let metadata = fs::symlink_metadata(path).ok()?;
    if !metadata.is_file() || metadata.len() > 4_194_304 {
        return None;
    }
    fs::read_to_string(path).ok()
}
fn values<'a>(data: &'a str, k: &'a str) -> impl Iterator<Item = String> + 'a {
    data.lines().filter_map(move |line| {
        let mut fields = line.trim().split('"');
        if fields.next()? != "" || !fields.next()?.eq_ignore_ascii_case(k) {
            return None;
        }
        if !fields.next()?.trim().is_empty() {
            return None;
        }
        Some(fields.next()?.replace(r"\\", r"\"))
    })
}
fn local(p: &Path) -> bool {
    let s = p.to_string_lossy();
    !s.starts_with(r"\\")
        && !s.starts_with("//")
        && p.is_absolute()
        && p.components()
            .all(|c| !matches!(c, std::path::Component::ParentDir))
}
fn valid_exe(p: &Path) -> bool {
    let file = p
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();
    file.ends_with(".exe")
        && ![
            "unins",
            "crashreport",
            "crashpad",
            "setup.exe",
            "redist",
            "prereq",
        ]
        .iter()
        .any(|s| file.contains(*s))
}
fn candidates(root: &Path) -> Vec<String> {
    let mut queue = std::collections::VecDeque::from([(root.to_owned(), 0)]);
    let mut out = Vec::new();
    let mut budget = 4000;
    while let Some((dir, depth)) = queue.pop_front() {
        if !local(&dir) || budget == 0 {
            break;
        }
        let Ok(rd) = fs::read_dir(dir) else { continue };
        for entry in rd.flatten() {
            if budget == 0 {
                break;
            }
            budget -= 1;
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            let path = entry.path();
            if kind.is_dir() && depth < 4 && !path.is_symlink() {
                queue.push_back((path, depth + 1));
            } else if kind.is_file() && valid_exe(&path) {
                let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
                out.push((size, path.to_string_lossy().into_owned()));
            }
        }
    }
    out.sort_by(|a, b| b.cmp(a));
    out.into_iter().take(20).map(|(_, v)| v).collect()
}
fn steam(root: &Path) -> Discovery {
    let mut result = Discovery::default();
    if let Some(data) = text(&root.join("config/loginusers.vdf")) {
        result.profiles = values(&data, "PersonaName")
            .filter(|s| !s.is_empty())
            .take(20)
            .collect();
    }
    let mut dirs = BTreeSet::from([root.join("steamapps")]);
    if let Some(data) = text(&root.join("steamapps/libraryfolders.vdf")) {
        for folder in values(&data, "path").take(32) {
            let path = PathBuf::from(folder);
            if local(&path) {
                dirs.insert(path.join("steamapps"));
            }
        }
    }
    for dir in dirs {
        let Ok(read) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in read.flatten() {
            let file = entry.file_name().to_string_lossy().to_lowercase();
            if !(file.starts_with("appmanifest_") && file.ends_with(".acf")) {
                continue;
            }
            let Some(data) = text(&entry.path()) else {
                continue;
            };
            let (Some(title), Some(folder)) = (
                values(&data, "name").next(),
                values(&data, "installdir").next(),
            ) else {
                continue;
            };
            if folder.contains(['/', '\\', ':'])
                || folder == ".."
                || folder == "."
                || folder.is_empty()
            {
                continue;
            }
            let path = dir.join("common").join(folder);
            if path.is_dir() && !path.is_symlink() {
                result.games.push(Installed {
                    title,
                    paths: candidates(&path),
                });
            }
        }
    }
    result
}
fn epic(root: &Path) -> Discovery {
    let mut result = Discovery::default();
    let Ok(rd) = fs::read_dir(root) else {
        return result;
    };
    for e in rd.flatten() {
        if e.path().extension().and_then(|s| s.to_str()) != Some("item") {
            continue;
        }
        let Some(raw) = text(&e.path()) else { continue };
        let Ok(data) =
            serde_json::from_str::<serde_json::Value>(raw.trim_start_matches('\u{feff}'))
        else {
            continue;
        };
        let (Some(title), Some(dir), Some(exe)) = (
            data["DisplayName"].as_str(),
            data["InstallLocation"].as_str(),
            data["LaunchExecutable"].as_str(),
        ) else {
            continue;
        };
        if data["bIsIncompleteInstall"] == true || !local(Path::new(dir)) {
            continue;
        }
        let path = Path::new(dir).join(exe);
        if local(&path) && path.starts_with(dir) && path.is_file() && valid_exe(&path) {
            result.games.push(Installed {
                title: title.to_string(),
                paths: vec![path.to_string_lossy().into_owned()],
            });
        }
    }
    result
}
fn folder(root: &Path) -> Discovery {
    let mut result = Discovery::default();
    if let Ok(rd) = fs::read_dir(root) {
        for entry in rd.flatten().take(300) {
            if !entry.file_type().is_ok_and(|t| t.is_dir()) || entry.path().is_symlink() {
                continue;
            }
            let paths = candidates(&entry.path());
            if !paths.is_empty() {
                result.games.push(Installed {
                    title: entry.file_name().to_string_lossy().into_owned(),
                    paths,
                })
            }
        }
    }
    result
}
pub fn discover(service: &str, custom: Option<PathBuf>) -> Result<Discovery, String> {
    let mut out = if let Some(dir) = custom {
        if !local(&dir) {
            return Err("Choose a local games folder.".into());
        }
        if service == "Steam" && dir.join("steamapps").is_dir() {
            steam(&dir)
        } else if service == "Epic Games" && dir.join("Manifests").is_dir() {
            epic(&dir.join("Manifests"))
        } else {
            folder(&dir)
        }
    } else {
        match service {
            "Steam" => {
                #[cfg(windows)]
                let root = windows_registry::CURRENT_USER
                    .open(r"Software\Valve\Steam")
                    .and_then(|key| key.get_string("SteamPath"))
                    .ok()
                    .map(PathBuf::from)
                    .filter(|dir| local(dir));
                #[cfg(not(windows))]
                let root: Option<PathBuf> = None;
                steam(&root.unwrap_or_else(|| PathBuf::from(r"C:\Program Files (x86)\Steam")))
            }
            "Epic Games" => epic(
                &PathBuf::from(
                    env::var_os("ProgramData").unwrap_or_else(|| r"C:\ProgramData".into()),
                )
                .join("Epic/EpicGamesLauncher/Data/Manifests"),
            ),
            "GOG" => folder(Path::new(r"C:\GOG Games")),
            "Xbox" => folder(Path::new(r"C:\XboxGames")),
            _ => Discovery::default(),
        }
    };
    out.games.sort_by_key(|g| g.title.to_lowercase());
    out.games
        .dedup_by(|a, b| a.title == b.title && a.paths == b.paths);
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn steam_finds_local_profiles_and_games() {
        let root = env::temp_dir().join(format!("gt-test-steam-{}", std::process::id()));
        let dir = root.join("steamapps/common/Example/Game/Binaries/Win64");
        fs::create_dir_all(&dir).unwrap();
        fs::create_dir_all(root.join("config")).unwrap();
        fs::write(
            root.join("config/loginusers.vdf"),
            "\"PersonaName\"  \"Gamer\"",
        )
        .unwrap();
        fs::write(
            root.join("steamapps/appmanifest_123.acf"),
            "\"name\"  \"New Game\"\n\"installdir\"  \"Example\"",
        )
        .unwrap();
        fs::write(dir.join("setup.exe"), "").unwrap();
        fs::write(dir.join("play.exe"), "").unwrap();
        let data = steam(&root);
        assert_eq!(data.profiles, ["Gamer"]);
        assert_eq!(data.games[0].title, "New Game");
        assert_eq!(data.games[0].paths.len(), 1);
        assert!(data.games[0].paths[0].ends_with("play.exe"));
        let _ = fs::remove_dir_all(root);
    }
    #[test]
    fn epic_skips_uninstalled_games() {
        let root = env::temp_dir().join(format!("gt-test-epic-{}", std::process::id()));
        fs::create_dir_all(&root).unwrap();
        let data = serde_json::json!({"DisplayName":"Quest","InstallLocation":root,"LaunchExecutable":"quest.exe"});
        fs::write(root.join("test.item"), data.to_string()).unwrap();
        assert!(epic(&root).games.is_empty());
        fs::write(root.join("quest.exe"), "").unwrap();
        assert_eq!(epic(&root).games[0].title, "Quest");
        let _ = fs::remove_dir_all(root);
    }
}
