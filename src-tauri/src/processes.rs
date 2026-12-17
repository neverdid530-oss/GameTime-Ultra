// A separate short-lived snapshot keeps the chooser off the SQLite and tracking threads.
use std::{collections::BTreeMap, time::Duration};
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

#[derive(serde::Serialize)]
pub struct Program {
    exe: String,
    path: Option<String>,
    pids: Vec<u32>,
    memory: u64,
    cpu: f32,
}

struct Sample {
    exe: String,
    path: Option<String>,
    pid: u32,
    memory: u64,
    cpu: f32,
}

fn local_path(raw: String) -> Option<String> {
    let s = raw.strip_prefix(r"\\?\").unwrap_or(&raw);
    let bytes = s.as_bytes();
    if bytes.len() < 4 || !bytes[0].is_ascii_alphabetic() || &bytes[1..3] != b":\\" {
        return None;
    }
    Some(s.to_owned())
}

fn group(samples: impl Iterator<Item = Sample>, cores: usize) -> Vec<Program> {
    let mut groups = BTreeMap::new();
    for s in samples {
        let key = (
            s.exe.to_lowercase(),
            s.path.as_ref().map(|v| v.to_lowercase()),
        );
        let item = groups.entry(key).or_insert_with(|| Program {
            exe: s.exe,
            path: s.path,
            pids: Vec::new(),
            memory: 0,
            cpu: 0.0,
        });
        item.pids.push(s.pid);
        item.memory = item.memory.saturating_add(s.memory);
        if s.cpu.is_finite() {
            item.cpu = (item.cpu + s.cpu / cores.max(1) as f32).clamp(0.0, 100.0);
        }
    }
    groups
        .into_values()
        .map(|mut g| {
            g.pids.sort_unstable();
            g
        })
        .collect()
}

pub fn snapshot() -> Vec<Program> {
    let mut system = System::new();
    system.refresh_cpu_usage();
    let refresh = ProcessRefreshKind::nothing().with_cpu();
    system.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh);
    std::thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL.max(Duration::from_millis(350)));
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        refresh.with_memory().with_exe(UpdateKind::Always),
    );
    let samples = system.processes().values().filter_map(|p| {
        let exe = p.name().to_string_lossy().into_owned();
        if !crate::library::exe_name(&exe) {
            return None;
        }
        let path = p
            .exe()
            .and_then(|path| path.to_str())
            .and_then(|s| local_path(s.to_owned()));
        Some(Sample {
            exe,
            path,
            pid: p.pid().as_u32(),
            memory: p.memory(),
            cpu: p.cpu_usage(),
        })
    });
    group(samples, system.cpus().len())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[cfg(windows)]
    #[test]
    fn windows_picker_includes_this_test_program() {
        let pid = std::process::id();
        let snapshot = snapshot();
        let current = snapshot
            .iter()
            .find(|program| program.pids.contains(&pid))
            .expect("the current executable should appear");
        assert!(current.exe.to_lowercase().ends_with(".exe"));
        assert!(current.memory > 0);
    }
    fn sample(pid: u32, path: Option<&str>) -> Sample {
        Sample {
            exe: if pid == 3 {
                "BROWSER.EXE"
            } else {
                "browser.exe"
            }
            .into(),
            pid,
            path: path.map(String::from),
            cpu: 25.0,
            memory: 1024,
        }
    }
    #[test]
    fn combines_same_path_and_preserves_pids() {
        let result = group(
            [
                sample(5, Some(r"C:\Apps\browser.exe")),
                sample(3, Some(r"c:\apps\BROWSER.EXE")),
            ]
            .into_iter(),
            4,
        );
        assert_eq!(result.len(), 1);
        assert_eq!(result[0].pids, [3, 5]);
        assert_eq!(result[0].memory, 2048);
        assert_eq!(result[0].cpu, 12.5);
    }
    #[test]
    fn keeps_installations_and_protected_processes_separate() {
        let result = group(
            [
                sample(1, None),
                sample(2, Some(r"C:\Browser.exe")),
                sample(3, Some(r"D:\Browser.exe")),
            ]
            .into_iter(),
            2,
        );
        assert_eq!(result.len(), 3);
        assert!(result[0].path.is_none());
    }
    #[test]
    fn network_and_device_paths_fall_back_to_filename() {
        assert_eq!(
            local_path(r"\\?\C:\Games\r.exe".into()).as_deref(),
            Some(r"C:\Games\r.exe")
        );
        assert!(local_path(r"\\server\file.exe".into()).is_none());
        assert!(local_path(r"\Device\HarddiskVolume1\file.exe".into()).is_none());
    }
}
