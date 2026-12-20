// All detection is local. Only the foreground game candidate is inspected for game markers.
// No window text, command lines, process memory or network access.
use super::*;
use std::path::Path;

#[cfg(windows)]
fn foreground_pid() -> u32 {
    #[link(name = "user32")]
    extern "system" {
        fn GetForegroundWindow() -> isize;
        fn GetWindowThreadProcessId(hwnd: isize, pid: *mut u32) -> u32;
    }
    let mut pid = 0;
    // SAFETY: the handle comes from Windows, and pid is writable for this call.
    unsafe {
        let window = GetForegroundWindow();
        if window != 0 {
            GetWindowThreadProcessId(window, &mut pid);
        }
    }
    pid
}
#[cfg(not(windows))]
fn foreground_pid() -> u32 { 0 }

pub(crate) fn basename(path: &str) -> &str {
    path.rsplit(['/', '\\']).next().unwrap_or(path)
}

pub(crate) fn is_launcher(name: &str) -> bool {
    let lower = basename(name).to_lowercase();
    lower == "silverpalaceclient.exe" || lower.contains("launcher") || matches!(lower.as_str(),
        "launch.exe" | "bootstrapper.exe" | "start_protected_game.exe" |
        "riotclientux.exe" | "riotclientuxrender.exe" | "steamwebhelper.exe" |
        "epicwebhelper.exe" | "ealauncher.exe" | "origin.exe" | "originwebhelperservice.exe" |
        "ubisoftconnectwebcore.exe" | "galaxyclienthelper.exe" | "battle.net helper.exe" |
        "steam.exe" | "hoyoplay.exe" | "battle.net.exe" | "riotclientservices.exe" |
        "eadesktop.exe" | "ubisoftconnect.exe" | "galaxyclient.exe" | "playnite.desktopapp.exe" |
        "xboxpcapp.exe" | "rockstargameslauncher.exe" | "upc.exe")
}

fn skip(name: &str, key: &str) -> bool {
    is_launcher(name) || [
        "helper","unins","crash","setup","installer","redist","prereq","update",
        "patcher","anti-cheat","anticheat","battleye","reporter","bootstrapper",
        "overlay","webview","service","shipping-eac","easyanticheat","crashpad","cefhelper","webhelper","dxsetup","benchmarktool","diagnostic","uninstall","configurator","settings.exe","bugreport","crashpad_handler","splashscreen","webbrowser","supporttool","cefclient","cefsubprocess",
        "gametime-ultra","dedicatedserver","wallpaper32","wallpaper64",
    ].iter().any(|s| name.contains(*s))
    || matches!(name, "chrome.exe"|"msedge.exe"|"firefox.exe"|"brave.exe"|"opera.exe"|
        "explorer.exe"|"discord.exe"|"spotify.exe"|"obs64.exe"|"code.exe"|"steam.exe"|
        "steamerrorreporter.exe"|"notepad.exe"|"unity.exe"|"unrealeditor.exe"|"cmd.exe"|
        "powershell.exe"|"conhost.exe"|"java.exe"|"javaw.exe"|"rundll32.exe"|"python.exe"|
        "start_protected_game.exe"|"vc_redist.x64.exe"|"gamebar.exe")
    || [r"\windows\",r"\temp\",r"\_commonredist\",r"\easyanticheat\",r"\binaries\thirdparty\",r"\steamworks shared\",r"\wallpaper_engine\"]
        .iter().any(|s| key.contains(*s))
}

#[derive(Clone, Debug)]
pub(crate) struct Candidate {
    path: String,
    key: String,
    exe: String,
    name: String,
    reason: String,
    strong: bool,
    launched: bool,
}

fn folded(s: &str) -> String {
    s.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}
// Match complete installation folders, not arbitrary substrings in another game's path.
fn wuwa_install(path:&str)->bool {
    path.split(['/', '\\']).any(|part|matches!(folded(part).as_str(),
        "wutheringwaves"|"wutheringwavesgame"|"wuwa"|"wuwagame"|"鸣潮"|"鳴潮"))
}
fn inspect(raw: &str, launched:bool) -> Option<Candidate> {
    let path = raw.trim_start_matches(r"\\?\").replace('/', r"\");
    let key = windows_path(&path);
    let bytes = key.as_bytes();
    if bytes.len()<7 || !bytes[0].is_ascii_alphabetic() || &bytes[1..3] != b":\\" ||
        key[2..].contains(':') || key.split('\\').any(|p|p=="..") {
        return None;
    }
    let exe = basename(&path).to_owned();
    let lower = exe.to_ascii_lowercase();
    if !library::exe_name(&exe) || skip(&lower, &key) {return None}
    let stem = &exe[..exe.len()-4];
    let dirs:Vec<_> = path.split('\\').collect();
    let mut store = None;
    let mut folder = None;
    for (i, dir) in dirs.iter().enumerate().take(dirs.len().saturating_sub(1)) {
        let tag = match dir.to_lowercase().as_str() {
            "common" if i>0 && dirs[i-1].eq_ignore_ascii_case("steamapps") => "Steam",
            "epic games" => "Epic Games",
            "gog games" => "GOG",
            "xboxgames" => "Xbox",
            "ea games"|"origin games" => "EA",
            "riot games" => "Riot",
            "games" if i>0 && dirs[i-1].eq_ignore_ascii_case("Ubisoft Game Launcher") => "Ubisoft",
            "games"|"my games"|"pc games"|"steamlibrary"|"game library"|"pcgames"|"gamepass"|"videogames"|"video games" => "Games folder",
            _ => continue
        };
        if i+2 < dirs.len() { folder = Some(dirs[i+1]); }
        store = Some(tag);
        if tag!="Games folder" {break;}
    }
    let suffix = ["-win64-shipping","-wingdk-shipping","-win32-shipping","-windows-shipping","-win64-release"]
        .into_iter().find(|s|stem.to_ascii_lowercase().ends_with(s));
    let base = suffix.map(|s| &stem[..stem.len()-s.len()]).unwrap_or(stem);
    let generic = matches!(base.to_ascii_lowercase().as_str(),"game"|"client"|"start"|"play"|"main"|"win64"|"app"|"windows");
    let dir = Path::new(&path).parent();
    // A packaged Unreal project often starts a small bootstrap executable first.
    if suffix.is_none() && dir.is_some_and(|p| {
        let bin=p.join(stem).join("Binaries").join("Win64");
        bin.join(format!("{stem}-Win64-Shipping.exe")).is_file()
    }) {return None}
    let engine = if suffix.is_some() {
        Some("Unreal Engine")
    } else if dir.is_some_and(|p|p.join("UnityPlayer.dll").is_file() && p.join(format!("{stem}_Data")).is_dir()) {
        Some("Unity")
    } else if dir.is_some_and(|p|p.join(format!("{stem}.pck")).is_file()) {
        Some("Godot")
    } else if key.contains(r"\binaries\win64\") &&
        dir.is_some_and(|p|p.join("../../Content/Paks").is_dir()) {
        Some("Unreal Engine")
    } else if dir.is_some_and(|p|p.join("data.win").is_file() && p.join("options.ini").is_file()) {
        Some("GameMaker")
    } else { None };
    let vendor = dirs.iter().skip(1).find(|d| matches!(d.to_ascii_lowercase().as_str(),
        "kuro games"|"kurogames"|"hoyoplay"|"hoyoverse"|"mihoyo"|"battle.net"|"rockstar games"|"ubisoft"));
    let known = match lower.as_str() {
        "endfield.exe" => Some("Arknights Endfield"),
        "aniimo-win64-shipping.exe" | "aniimoclient-win64-shipping.exe" => Some("Aniimo"),
        "rdr2.exe" => Some("Red Dead Redemption 2"),
        "cyberpunk2077.exe" => Some("Cyberpunk 2077"),
        "eldenring.exe" => Some("Elden Ring"),
        "valorant-win64-shipping.exe" => Some("VALORANT"),
        _ => None,
    };
    let title = if let Some(name)=known {name} else if lower=="silverpalaceclient-win64-shipping.exe" {
        "Silver Palace"
    } else if lower=="genshinimpact.exe" || lower=="yuanshen.exe" {
        "Genshin Impact"
    } else if lower=="starrail.exe" {
        "Honkai Star Rail"
    } else if lower=="zenlesszonezero.exe" {
        "Zenless Zone Zero"
    } else if wuwa_install(&key) && lower=="client-win64-shipping.exe" {
        "Wuthering Waves"
    } else if let Some(f) = folder {
        f
    } else if generic && dirs.len()>2 {
        dirs.iter().rev().skip(1).copied().find(|s| !matches!(s.to_lowercase().as_str(),
            "win64"|"win32"|"binaries"|"bin"|"client"|"content"|"game"|"x64"|"windows"|"release")).unwrap_or(base)
    } else { base };
    let title = title.replace('_'," ").trim().to_owned();
    if title.is_empty() || title.len()>320 {return None}
    let (reason, strong) = if lower=="silverpalaceclient-win64-shipping.exe" {
        ("Silver Palace gameplay client".into(), true)
    } else if matches!(lower.as_str(),"yuanshen.exe"|"genshinimpact.exe"|"starrail.exe"|"zenlesszonezero.exe") && (vendor.is_some() || launched) {
        ("Launcher game executable".to_string(),true)
    } else if lower=="client-win64-shipping.exe" && wuwa_install(&key) {
        ("Wuthering Waves client".into(),true)
    } else if known.is_some() && (launched || engine.is_some() || store.is_some() ||
        dirs.iter().any(|d|folded(d)==folded(base))) {
        ("Recognized game client".into(),true)
    } else if let Some(tag) = store {
        let confident = (tag!="Games folder" && folder.is_some()) || engine.is_some() ||
            folder.is_some_and(|f| folded(f)==folded(base) && !generic);
        (tag.to_string(),confident)
    } else if let Some(engine) = engine {
        (engine.to_string(),true)
    } else if dir.is_some_and(|p|p.join("steam_api64.dll").is_file() || p.join("steam_api.dll").is_file()) {
        ("Steam runtime outside library".into(),false)
    } else if dir.is_some_and(|p|p.join("renpy").is_dir() && p.join("game").is_dir()) {
        ("Ren'Py game".into(),true)
    } else if known.is_some() {
        ("Possible game client".into(),false)
    } else if launched {
        ("Started by a launcher".into(),false)
    } else if vendor.is_some() || key.contains(r"\binaries\win64\") {
        ("Possible game installation".into(),false)
    } else {
        return None
    };
    Some(Candidate {path,key,exe,name:title,reason,strong,launched})
}

#[derive(Default)]
pub(crate) struct Index {
    paths: HashSet<String>,
    names: HashMap<String,String>,
    wuwa: Option<String>,
    focus: Option<Candidate>,
    pub(crate) launcher_focused: bool,
}
impl Index {
    fn insert(&mut self, exe:&str, path:Option<&str>) {
        // Keep launchers for ancestry and Play, never for timekeeping, including legacy app rows.
        if is_launcher(exe) || path.is_some_and(|p|is_launcher(basename(p))) {return}
        self.names.insert(exe.to_ascii_lowercase(),exe.to_owned());
        if exe.eq_ignore_ascii_case("yuanshen.exe") {
            self.names.entry("genshinimpact.exe".into()).or_insert_with(||exe.to_owned());
        }
        if let Some(p) = path {
            let key = windows_path(p);
            if exe.eq_ignore_ascii_case("Client-Win64-Shipping.exe") && wuwa_install(&key) {
                self.wuwa = Some(p.to_owned());
            }
            self.paths.insert(key);
        }
    }
}
#[derive(Default)]
pub(crate) struct Scanner {
    // Cache both positive and negative file evidence for the currently focused process.
    last: Option<(u32,u64,String,Option<Candidate>)>,
    // Keep short-lived launcher/bridge ancestry across process exits.
    ancestry: HashMap<u32,(u64,u64)>,
}
impl Scanner {
    pub(crate) fn sample(&mut self, sys:&System, discover:bool) -> Index {
        let mut index = Index::default();
        let foreground = if discover {foreground_pid()} else {0};
        let now=SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
        self.ancestry.retain(|_,(_,seen)|now.saturating_sub(*seen)<60);
        if discover {
            for (pid,p) in sys.processes(){
                if is_launcher(&p.name().to_string_lossy()) {
                    self.ancestry.insert(pid.as_u32(),(p.start_time(),now));
                }
            }
            // Propagate through short-lived launcher helpers independently of process iteration order.
            for _ in 0..4 {
            let mut changed=false;
            for (pid,p) in sys.processes(){
                if self.ancestry.get(&pid.as_u32())==Some(&(p.start_time(),now)){continue}
                let Some(parent)=p.parent() else {continue};
                if let Some((start,seen))=self.ancestry.get(&parent.as_u32()).copied(){
                    if start<=p.start_time() && p.start_time()<=seen+5 && sys.process(parent).is_none_or(|a|a.start_time()==start) {
                        changed=true;
                        self.ancestry.insert(pid.as_u32(),(p.start_time(),now));
                    }
                }
            }
            if !changed {break}
            }
        } else {self.ancestry.clear()}
        for (pid,process) in sys.processes() {
            let name=process.name().to_string_lossy();
            let path=process.exe().and_then(Path::to_str);
            let name=path.map(basename).unwrap_or(&name);
            if !name.to_ascii_lowercase().ends_with(".exe") {continue}
            index.insert(name,path);
            if foreground!=0 && pid.as_u32()==foreground {
                index.launcher_focused=is_launcher(name);
                if let Some(p) = path {
                    let start=process.start_time();
                    if !self.last.as_ref().is_some_and(|v|v.0==foreground && v.1==start && v.2==p) {
                        let mut current=process;
                        let mut launched=false;
                        for _ in 0..6 {
                            let Some(id)=current.parent() else {break};
                            let parent=sys.process(id);
                            if let Some((born,seen))=self.ancestry.get(&id.as_u32()){
                                if *born<=current.start_time() && current.start_time()<=seen+5 && parent.is_none_or(|a|a.start_time()==*born) {
                                    launched=true;
                                    break
                                }
                            }
                            let Some(next)=parent else {break};
                            if next.start_time()>current.start_time(){break}
                            current=next;
                        }
                        self.last=Some((foreground,start,p.to_string(),inspect(p,launched)));
                    }
                    index.focus=self.last.as_ref().and_then(|v|v.3.clone());
                }
            }
        }
        if !discover { self.last=None; }
        index
    }
}

#[derive(Default)]
pub(crate) struct Discovery {
    pub mode:String,
    probe:Option<(Candidate,i64)>,
    reviewing:HashMap<String,i64>,
}
impl Discovery {
    pub fn init(db:&Connection)->ResultStr<Self>{
        db.execute_batch("CREATE TABLE IF NOT EXISTS extra_games(
             path TEXT PRIMARY KEY COLLATE NOCASE,title TEXT NOT NULL REFERENCES games(title),exe TEXT NOT NULL);
           CREATE TABLE IF NOT EXISTS tracking_override(
             title TEXT PRIMARY KEY REFERENCES games(title), exe TEXT NOT NULL, path TEXT);
           CREATE TABLE IF NOT EXISTS timer_source(
             title TEXT PRIMARY KEY REFERENCES games(title),path TEXT NOT NULL);
           CREATE TABLE IF NOT EXISTS tracking_reset(
             title TEXT NOT NULL REFERENCES games(title),exe TEXT NOT NULL,path TEXT);
           CREATE INDEX IF NOT EXISTS reset_title ON tracking_reset(title);
           CREATE TABLE IF NOT EXISTS discovery_settings(id INTEGER PRIMARY KEY, mode TEXT NOT NULL);
           INSERT OR IGNORE INTO discovery_settings VALUES(1,'auto');
           CREATE TABLE IF NOT EXISTS found_games(
             key TEXT PRIMARY KEY, path TEXT NOT NULL, label TEXT NOT NULL, reason TEXT NOT NULL,
             state TEXT NOT NULL, seen INTEGER NOT NULL);
           CREATE TABLE IF NOT EXISTS review_time(
             id INTEGER PRIMARY KEY, key TEXT NOT NULL REFERENCES found_games(key) ON DELETE CASCADE,
             start INTEGER NOT NULL, stop INTEGER NOT NULL);
           CREATE INDEX IF NOT EXISTS review_key ON review_time(key);").map_err(err)?;
        let mode=db.query_row("SELECT mode FROM discovery_settings WHERE id=1",[],|r|r.get(0)).map_err(err)?;
        Ok(Self{mode,..Default::default()})
    }
    // Called after committing a manual link and removing its pending suggestion.
    pub(crate) fn stop_review(&mut self, path: &str) {
        let key = windows_path(path);
        self.reviewing.remove(&key);
        if self.probe.as_ref().is_some_and(|(p, _)| p.key == key) {
            self.probe = None;
        }
    }
    pub fn confirming(&self)->bool{self.probe.is_some()}
    pub fn reset(&mut self) {
        self.probe=None;
        self.reviewing.clear();
    }
}

struct Rule {
    title:String, exe:String, path:Option<String>, explicit:bool, app:bool, archived:bool,
}
fn rules(db:&Connection)->ResultStr<Vec<Rule>>{
    let mut stmt=db.prepare_cached("SELECT g.title,coalesce(o.exe,g.exe),
       CASE WHEN o.title IS NULL THEN coalesce(g.path,s.path) ELSE o.path END,o.title IS NOT NULL,
       coalesce(p.app,0),(coalesce(p.archived,0) OR EXISTS(SELECT 1 FROM tracking_reset z WHERE z.title=g.title)) FROM games g
       LEFT JOIN timer_source s ON s.title=g.title LEFT JOIN tracking_override o ON o.title=g.title LEFT JOIN preferences p ON p.title=g.title
       UNION ALL SELECT x.title,x.exe,x.path,1,coalesce(p.app,0),coalesce(p.archived,0)
       FROM extra_games x LEFT JOIN preferences p ON p.title=x.title
       UNION ALL SELECT title,exe,path,1,0,1 FROM tracking_reset").map_err(err)?;
    let rows=stmt.query_map([],|r|{
        let exe:String=r.get(1)?;
        Ok(Rule{title:r.get(0)?,exe:basename(&exe).to_string(),path:r.get(2)?,explicit:r.get(3)?,app:r.get(4)?,archived:r.get(5)?})
    }).map_err(err)?;
    rows.collect::<Result<_,_>>().map_err(err)
}

pub(crate) fn title_alias(title:&str)->Option<&'static str>{
    match folded(title).as_str() {
        "arknightsendfield"|"endfield"=>Some("endfield.exe"),
        "valorant"=>Some("valorant-win64-shipping.exe"),
        "silverpalace"=>Some("silverpalaceclient-win64-shipping.exe"),
        "wutheringwaves"|"wuwa"=>Some("client-win64-shipping.exe"),
        "genshinimpact"=>Some("genshinimpact.exe"),
        "honkaistarrail"|"hsr"=>Some("starrail.exe"),
        "zenlesszonezero"|"zzz"=>Some("zenlesszonezero.exe"),
        "eldenring"=>Some("eldenring.exe"),
        "cyberpunk2077"=>Some("cyberpunk2077.exe"),
        "reddeadredemption2"=>Some("rdr2.exe"),
        _=>None,
    }
}
impl Rule {
    fn effective_name(&self)->Option<String>{
        if !self.explicit && !self.app && is_launcher(&self.exe) {
            title_alias(&self.title).map(String::from)
        } else {Some(self.exe.to_ascii_lowercase())}
    }
    fn matched_client<'a>(&'a self,index:&'a Index)->Option<&'a str>{
        let launcher = is_launcher(&self.exe);
        if launcher && (self.app || self.explicit) {return None}
        if !launcher {
            if let Some(p)=&self.path {
                return index.paths.contains(&windows_path(p)).then_some(p.as_str())
            }
        }
        let exe=self.effective_name()?;
        if !self.explicit && !self.app && exe=="client-win64-shipping.exe" &&
            title_alias(&self.title)==Some("client-win64-shipping.exe") {
            return index.wuwa.as_deref();
        }
        index.names.get(&exe).map(String::as_str)
    }
    fn owns(&self,exe:&str,path:Option<&str>)->bool{
        if !self.app && !self.explicit && is_launcher(&self.exe) && exe.eq_ignore_ascii_case("yuanshen.exe") && title_alias(&self.title)==Some("genshinimpact.exe"){return true}
        if !self.exe.eq_ignore_ascii_case(exe) {
            if !self.app && !self.explicit && is_launcher(&self.exe) && title_alias(&self.title).is_some_and(|v|v.eq_ignore_ascii_case(exe)){
                return !exe.eq_ignore_ascii_case("client-win64-shipping.exe") ||
                    path.is_none_or(|p| wuwa_install(p))
            }
            return false
        }
        match (self.path.as_ref(),path) {
            (Some(a),Some(b))=>windows_path(a)==windows_path(b),
            (None,Some(p)) if !self.app && !self.explicit && exe.eq_ignore_ascii_case("client-win64-shipping.exe") && title_alias(&self.title)==Some("client-win64-shipping.exe")=>
                wuwa_install(p),
            _=>true,
        }
    }
}

// Resolve a launcher to an existing library title without a per-game alias.
// A library root (Steam, Epic, etc.) on its own is never evidence of ownership.
fn launcher_owner<'a>(rules:&'a [Rule], c:&Candidate)->(Option<&'a Rule>,bool) {
    let dirs:Vec<_>=c.key.split('\\').skip(1).map(folded).collect();
    let mut possible=None;
    for r in rules {
        if r.app || r.explicit || !is_launcher(&r.exe) {continue}
        let title=folded(&r.title);
        if title.len()<3 || matches!(title.as_str(),"bin"|"game"|"games"|"client"|"launcher"|
            "common"|"steam"|"steamapps"|"epicgames"|"programfiles"|"win64"|"binaries"|"content") {continue}
        let named_folder=dirs.iter().take(dirs.len().saturating_sub(1)).any(|part|part==&title);
        let same_install=r.path.as_ref().is_some_and(|raw|{
            let path=windows_path(raw);
            let Some((root,_))=path.rsplit_once('\\') else {return false};
            let folder=folded(basename(root));
            if folder.len()<3 || matches!(folder.as_str(),"games"|"programfiles"|"programfilesx86"|
                "steam"|"common"|"launcher"|"epicgames"|"steamapps"|"desktop"|"downloads"|"bin"|"users") {return false}
            let dedicated=folded(r.exe.rsplit_once('.').map_or(r.exe.as_str(),|(stem,_)|stem)).replace("launcher","")==title;
            c.key.strip_prefix(root).is_some_and(|rest|rest.starts_with('\\')) &&
                (folder==title || (dedicated && c.launched))
        });
        if !same_install && !named_folder {continue}
        if possible.is_some(){return (None,true)}
        possible=Some(r);
    }
    (possible,false)
}

pub fn available(db:&Connection,title:&str,exe:&str,path:Option<&str>)->ResultStr<()> {
    if let Some(other)=rules(db)?.into_iter().find(|r| r.title!=title && r.owns(exe,path)) {
        return Err(format!("Already tracked by {}. Check the library or archive.",other.title));
    }
    Ok(())
}

// Keep previous process identities out of discovery while the game is unbound.
// These inactive rows never start sessions. The Play path stays in games.
pub fn reset_timer(t:&mut Tracker,title:&str,resume:bool)->ResultStr<()> {
    let tx=t.db.transaction().map_err(err)?;
    if resume {
        tx.execute("DELETE FROM tracking_reset WHERE title=?",[title]).map_err(err)?;
    } else {
        let eligible:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM games g LEFT JOIN preferences p
            ON p.title=g.title WHERE g.title=? AND coalesce(p.app,0)=0)",[title],|r|r.get(0)).map_err(err)?;
        if !eligible {return Err("Select a game to reset.".into())}
        tx.execute("INSERT INTO tracking_reset(title,exe,path)
            SELECT g.title,g.exe,coalesce(g.path,s.path) FROM games g LEFT JOIN timer_source s ON s.title=g.title WHERE g.title=?1 AND NOT EXISTS(SELECT 1 FROM tracking_reset WHERE title=?1)
            UNION ALL SELECT title,exe,path FROM tracking_override WHERE title=?1
            UNION ALL SELECT title,exe,path FROM extra_games WHERE title=?1",[title]).map_err(err)?;
        tx.execute("DELETE FROM tracking_override WHERE title=?",[title]).map_err(err)?;
        tx.execute("DELETE FROM extra_games WHERE title=?",[title]).map_err(err)?;
    }
    tx.commit().map_err(err)?;
    t.live.remove(title);
    t.clients.remove(title);
    t.detected.remove(title);
    if t.pin.as_deref()==Some(title) {t.pin=None;}
    Ok(())
}

pub fn set_override(t:&mut Tracker,title:&str,exe:&str,path:Option<&str>)->ResultStr<()> {
    if is_launcher(exe) || path.is_some_and(|p|is_launcher(basename(p))){return Err("Choose the actual game process after opening the launcher.".into())}
    available(&t.db,title,exe,path)?;
    let tx=t.db.transaction().map_err(err)?;
    tx.execute("DELETE FROM tracking_reset WHERE title=?",[title]).map_err(err)?;
    tx.execute("INSERT INTO tracking_override(title,exe,path) VALUES(?,?,?)
      ON CONFLICT(title) DO UPDATE SET exe=excluded.exe,path=excluded.path",params![title,exe,path]).map_err(err)?;
    if let Some(p)=path {
        tx.execute("DELETE FROM found_games WHERE key=? AND state='review'",[windows_path(p)]).map_err(err)?;
    }
    tx.commit().map_err(err)?;
    if let Some(p)=path {
        t.discovery.stop_review(p);
    }
    t.live.remove(title);
    t.detected.remove(title);
    Ok(())
}

impl Tracker {
    pub(crate) fn scan(&mut self,now:i64,index:&Index)->ResultStr<()>{
        let list=rules(&self.db)?;
        let mut running=HashSet::new();
        self.clients.clear();
        let mut known=false;
        // Confirm an interrupted first launch only while the exact executable is still present.
        // Weak matches must stay in front. A newly focused game always takes priority.
        let candidate=index.focus.as_ref().or_else(||self.discovery.probe.as_ref()
            .filter(|(c,start)|c.strong && (0..=5).contains(&(now-*start)) && index.paths.contains(&c.key))
            .map(|(c,_)|c)).cloned();
        let focused=candidate.as_ref().map(|c|folded(&c.name));
        for rule in &list {
            let client=rule.matched_client(index);
            let matches=client.is_some();
            if let Some(path)=client.filter(|_|!rule.archived) {
                self.clients.entry(rule.title.clone()).or_insert_with(||path.to_owned());
                running.insert(rule.title.clone());
            }
            if let Some(c)=&candidate {
                known |= matches && !rule.explicit && !rule.app && is_launcher(&rule.exe) && focused.as_deref()==Some(folded(&rule.title).as_str());
                known |= rule.owns(&c.exe,Some(&c.path));
            }
        }
        if self.paused || self.discovery.mode=="off" {
            self.discovery.reset();
        } else {
            let continuous=now>=self.last && now-self.last<=15;
            if !continuous { self.discovery.reset(); }
            self.discovery.reviewing.retain(|key,_|index.paths.contains(key));
            for id in self.discovery.reviewing.values() {
                self.db.execute("UPDATE review_time SET stop=? WHERE id=?",params![now,id]).map_err(err)?;
            }
            let previous=self.discovery.probe.take();
            if let Some(c)=candidate.as_ref().filter(|c|!known && !self.discovery.reviewing.contains_key(&c.key)) {
                // A splash screen or a brief focus change never creates a library entry.
                if let Some((_,start))=previous.filter(|(prior,_)|prior.key==c.key && continuous) {
                    if now-start<1 {
                        self.discovery.probe=Some((c.clone(),start));
                        return self.tick(now,running)
                    }
                    let existing:Option<String>=self.db.query_row("SELECT state FROM found_games WHERE key=?",
                        [&c.key],|r|r.get(0)).optional().map_err(err)?;
                    if existing.is_none() || existing.as_deref()==Some("review") {
                        let guess=folded(&c.name);
                        let exact=list.iter().find(|r|folded(&r.title)==guess);
                        let (owner,ambiguous)=launcher_owner(&list,c);
                        let conflict=ambiguous || matches!((exact,owner),(Some(a),Some(b)) if a.title!=b.title);
                        let same=exact.or(owner);
                        let supported=c.strong || (owner.is_some() && c.launched);
                        let reason=if conflict {"Multiple possible games. Check the client before approving."}
                            else if owner.is_some() {"Game client in matching installation folder"}
                            else {c.reason.as_str()};
                        let can_bind=same.is_some_and(|r|!r.app && !r.explicit && is_launcher(&r.exe));
                        let auto=existing.is_none() && self.discovery.mode=="auto" && supported && !conflict &&
                            (same.is_none() || can_bind);
                        if same.is_none() || (can_bind && !same.is_some_and(|r|r.archived)) {
                            let label=same.map(|r|r.title.as_str()).unwrap_or(&c.name);
                            let tx=self.db.transaction().map_err(err)?;
                            tx.execute("INSERT INTO found_games(key,path,label,reason,state,seen) VALUES(?,?,?,?,'review',?)
                              ON CONFLICT(key) DO UPDATE SET seen=excluded.seen",params![c.key,c.path,label,reason,now]).map_err(err)?;
                            tx.execute("INSERT INTO review_time(key,start,stop) VALUES(?,?,?)",params![c.key,start,now]).map_err(err)?;
                            let id=tx.last_insert_rowid();
                            tx.commit().map_err(err)?;
                            self.discovery.reviewing.insert(c.key.clone(),id);
                            if auto {
                                self.approve(&c.key,label)?;
                                self.clients.insert(label.to_owned(),c.path.clone());
                                running.insert(label.to_owned());
                            }
                        }
                    }
                } else { self.discovery.probe=Some((c.clone(),now)); }
            }
        }
        self.tick(now,running)
    }

    fn approve(&mut self,key:&str,label:&str)->ResultStr<()>{
        let name=label.trim();
        if name.is_empty() || name.len()>320 || name.chars().any(char::is_control) {
            return Err("Choose a valid game title.".into());
        }
        let path:String=self.db.query_row("SELECT path FROM found_games WHERE key=? AND state='review'",
            [key],|r|r.get(0)).optional().map_err(err)?.ok_or("This suggestion has changed. Refresh the list.")?;
        let exe=basename(&path);
        let same=rules(&self.db)?.into_iter().find(|r|folded(&r.title)==folded(name));
        if same.as_ref().is_some_and(|r|r.title!=name || r.explicit || r.app || r.archived || !is_launcher(&r.exe)){
            return Err("Title already in use. Edit the suggestion or set the tracking process on that game.".into());
        }
        available(&self.db,name,exe,Some(&path))?;
        let tx=self.db.transaction().map_err(err)?;
        if same.is_some(){
            tx.execute("INSERT INTO tracking_override(title,exe,path) VALUES(?,?,?)",params![name,exe,path]).map_err(err)?;
        } else {
            // Use a path key for discoveries so two games called Game.exe can coexist.
            tx.execute("INSERT INTO games(title,exe,path) VALUES(?,?,?)",params![name,key,path]).map_err(err)?;
        }
        let mut active_id=None;
        let spans={
            let mut q=tx.prepare("SELECT id,start,stop FROM review_time WHERE key=? ORDER BY start").map_err(err)?;
            let rows=q.query_map([key],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?))).map_err(err)?;
            rows.collect::<Result<Vec<_>,_>>().map_err(err)?
        };
        for (id,a,b) in spans {
            tx.execute("INSERT INTO sessions(title,start,stop) VALUES(?,?,?)",params![name,a,b]).map_err(err)?;
            if self.discovery.reviewing.get(key)==Some(&id) { active_id=Some(tx.last_insert_rowid()); }
        }
        tx.execute("DELETE FROM review_time WHERE key=?",[key]).map_err(err)?;
        tx.execute("UPDATE found_games SET state='added',label=? WHERE key=?",params![name,key]).map_err(err)?;
        tx.commit().map_err(err)?;
        self.discovery.reviewing.remove(key);
        if let Some(id)=active_id {
            self.live.insert(name.to_string(),id);
            self.detected.insert(name.to_string());
        }
        Ok(())
    }
    pub fn discovery_change(&mut self,action:&str,key:&str,value:&str)->ResultStr<()> {
        match action {
            "mode" if matches!(value,"auto"|"review"|"off")=>{
                self.db.execute("UPDATE discovery_settings SET mode=? WHERE id=1",[value]).map_err(err)?;
                self.discovery.mode=value.into();
                self.discovery.probe=None;
                if value=="off"{self.discovery.reset()}
            }
            "approve"=>self.approve(key,value)?,
            "ignore"=>{
                let tx=self.db.transaction().map_err(err)?;
                tx.execute("UPDATE found_games SET state='ignored' WHERE key=? AND state='review'",[key]).map_err(err)?;
                tx.execute("DELETE FROM review_time WHERE key=?",[key]).map_err(err)?;
                tx.commit().map_err(err)?;
                self.discovery.reviewing.remove(key);
            }
            "restore"=>{
                self.db.execute("DELETE FROM found_games WHERE key=? AND state='ignored'",[key]).map_err(err)?;
                self.discovery.probe=None;
            }
            _=>return Err("Unknown discovery action.".into())
        }
        Ok(())
    }
}

#[derive(serde::Serialize)]
pub struct Found {
    key:String, path:String, label:String, reason:String, state:String, seen:i64, seconds:i64, live:bool,
}
#[derive(serde::Serialize)]
pub struct Report {mode:String, entries:Vec<Found>}
pub fn report(t:&Tracker)->ResultStr<Report>{
    let mut q=t.db.prepare_cached("SELECT key,path,label,reason,state,seen,
            coalesce((SELECT sum(stop-start) FROM review_time WHERE key=f.key),0)
            FROM found_games f ORDER BY seen DESC,label").map_err(err)?;
    let rows=q.query_map([],|r|{
        let key:String=r.get(0)?;
        Ok(Found{live:t.discovery.reviewing.contains_key(&key),key,path:r.get(1)?,label:r.get(2)?,
            reason:r.get(3)?,state:r.get(4)?,seen:r.get(5)?,seconds:r.get(6)?})
    }).map_err(err)?;
    let entries=rows.collect::<Result<Vec<_>,_>>().map_err(err)?;
    Ok(Report{mode:t.discovery.mode.clone(),entries})
}

#[cfg(test)]
mod tests {
    use super::*;
    const FIRST:&str=r"D:\SteamLibrary\steamapps\common\New World\bin\Game.exe";
    const SECOND:&str=r"E:\XboxGames\Second Game\Content\Game.exe";

    fn scene(paths:&[&str])->Index {
        let mut index=Index::default();
        for p in paths {index.insert(basename(p),Some(p));}
        index.focus=paths.first().and_then(|p|inspect(p,false));
        index
    }
    fn tracker()->Tracker {Tracker::new(Connection::open_in_memory().unwrap()).unwrap()}

    #[test]
    fn silver_palace_tracks_client_only_and_respects_untrack(){
        let mut t=tracker();
        let initial=snapshot(&t).unwrap().len();
        let stub=r"D:\Games\Silver Palace\SilverPalaceClient.exe";
        let client=r"D:\Games\Silver Palace\Binaries\Win64\SilverPalaceClient-Win64-Shipping.exe";
        assert!(inspect(stub,true).is_none());
        t.scan(10,&scene(&[client,stub])).unwrap();
        t.scan(14,&scene(&[client,stub])).unwrap();
        t.scan(18,&scene(&[stub])).unwrap();
        let before=snapshot(&t).unwrap();
        assert_eq!(before.len(),initial+1);
        let before=before.iter().find(|g|g.title=="Silver Palace").unwrap();
        // Only the launcher remains at 18. The last confirmed gameplay sample was 14.
        assert_eq!(before.sessions,[(10,14)]);
        assert!(!before.app && !before.live);
        t.db.execute("INSERT INTO preferences(title,archived) VALUES('Silver Palace',1) ON CONFLICT(title) DO UPDATE SET archived=1",[]).unwrap();
        t.scan(22,&scene(&[client,stub])).unwrap();
        t.scan(26,&scene(&[client,stub])).unwrap();
        let after=snapshot(&t).unwrap();
        assert_eq!(after.len(),initial+1);
        let after=after.iter().find(|g|g.title=="Silver Palace").unwrap();
        assert!(after.archived && !after.live);
        assert_eq!(after.sessions,before.sessions);
    }
    #[test]
    fn switching_focus_after_launch_keeps_strong_matches_only(){
        let mut t=tracker();
        let desktop=r"C:\Windows\explorer.exe";
        t.scan(10,&scene(&[FIRST])).unwrap();
        t.scan(12,&scene(&[desktop,FIRST])).unwrap();
        assert!(t.detected.contains("New World"));
        let weak=r"D:\Games\Other\bin\mystery.exe";
        t.scan(14,&scene(&[weak])).unwrap();
        t.scan(16,&scene(&[desktop,weak])).unwrap();
        t.scan(18,&scene(&[SECOND])).unwrap();
        t.scan(20,&scene(&[desktop])).unwrap();
        assert_eq!(report(&t).unwrap().entries.len(),1);
    }
    #[test]
    fn game_clients_and_custom_folders(){
        for (path,name) in [(r"D:\Portable\AniimoClient-Win64-Shipping.exe","Aniimo"),
            (r"D:\PCGames\Space Quest\SpaceQuest.exe","Space Quest"),
            (r"D:\Standalone\Endfield.exe","Arknights Endfield")] {
            let candidate=inspect(path,true).unwrap();
            assert!(candidate.strong);
            assert_eq!(candidate.name,name);
        }
    }
    #[test]
    fn wuwa_launcher_and_unrelated_unreal_client_never_count(){
        let mut t=tracker();
        let launcher=r"C:\Program Files\Wuthering Waves\launcher.exe";
        let other=r"D:\NotWutheringWaves\Client-Win64-Shipping.exe";
        let game=r"D:\WuWa\Client\Binaries\Win64\Client-Win64-Shipping.exe";
        t.db.execute("UPDATE games SET exe=?,path=? WHERE title='Wuthering Waves'",
            params![windows_path(launcher),launcher]).unwrap();
        for (n,paths) in [(1,vec![launcher,other]),(4,vec![launcher,game]),
            (8,vec![game,launcher]),(12,vec![launcher,other])] {
            t.scan(n,&scene(&paths)).unwrap();
            let g=snapshot(&t).unwrap().into_iter().find(|g|g.title=="Wuthering Waves").unwrap();
            assert_eq!(g.path.as_deref(),Some(launcher));
            assert_eq!(g.live,n==4 || n==8);
            assert_eq!(g.matched_client.as_deref(),g.live.then_some(game));
            if n==12 {assert_eq!(g.sessions,[(4,8)]);}
        }
    }
    #[test]
    fn arbitrary_launcher_learns_unrelated_binary_name_and_reuses_path(){
        let mut t=tracker();
        let launcher=r"D:\Indie\Neon Trails\launcher.exe";
        let client=r"D:\Indie\Neon Trails\Build\Binaries\Win64\Orchid-Win64-Shipping.exe";
        t.db.execute("INSERT INTO games VALUES('Neon Trails',?,?)",params![windows_path(launcher),launcher]).unwrap();
        for (n,paths) in [(1,vec![launcher]),(4,vec![client,launcher]),(6,vec![client]),(9,vec![launcher])] {
            t.scan(n,&scene(&paths)).unwrap();
        }
        let mut t=Tracker::new(t.db).unwrap();
        t.scan(15,&scene(&[launcher,client])).unwrap();
        let games=snapshot(&t).unwrap();
        assert!(!games.iter().any(|g|g.title=="Orchid"));
        let g=games.iter().find(|g|g.title=="Neon Trails").unwrap();
        assert_eq!(g.sessions,[(4,6)]);
        assert_eq!(g.path.as_deref(),Some(launcher));
        assert_eq!(g.matched_client.as_deref(),Some(client));
    }
    #[test]
    fn ambiguous_client_waits_for_review(){
        let mut t=tracker();
        for name in ["Amber Valley","Cloud Tower"] {
            let path=format!(r"D:\{}\launcher.exe",name);
            t.db.execute("INSERT INTO games VALUES(?,?,?)",params![name,windows_path(&path),path]).unwrap();
        }
        let path=r"D:\Amber Valley\Cloud Tower\Star-Win64-Shipping.exe";
        for n in [1,3] {t.scan(n,&scene(&[path])).unwrap();}
        assert!(t.detected.is_empty());
        assert_eq!(report(&t).unwrap().entries[0].state,"review");
    }
    #[test]
    fn shared_launcher_does_not_adopt_unrelated_programs(){
        let mut t=tracker();
        let launcher=r"D:\Steam\steam.exe";
        t.db.execute("INSERT INTO games VALUES('Amber Valley',?,?)",params![windows_path(launcher),launcher]).unwrap();
        let candidate=inspect(r"D:\Steam\Random.exe",true).unwrap();
        assert!(launcher_owner(&rules(&t.db).unwrap(),&candidate).0.is_none());
    }
    #[test]
    fn launcher_only_never_ticks_even_for_legacy_app_and_extra_paths(){
        let mut t=tracker();
        let stub=r"C:\Program Files\SilverPalaceLauncherGlobal\SilverPalaceClient.exe";
        let launcher=r"C:\Program Files\SilverPalaceLauncherGlobal\launcher.exe";
        let real=r"C:\Program Files\SilverPalaceLauncherGlobal\Silver Palace\SilverPalace\Binaries\Win64\SilverPalaceClient-Win64-Shipping.exe";
        t.db.execute("INSERT INTO games VALUES('Old stub',?,?)",params![windows_path(stub),stub]).unwrap();
        t.db.execute("INSERT INTO preferences(title,app) VALUES('Old stub',1)",[]).unwrap();
        t.db.execute("INSERT INTO sessions(title,start,stop) VALUES('Old stub',1,5)",[]).unwrap();
        t.db.execute("INSERT INTO games VALUES('Silver Palace',?,?)",params![windows_path(real),real]).unwrap();
        t.db.execute("INSERT INTO extra_games VALUES(?,'Silver Palace','launcher.exe')",[launcher]).unwrap();
        for (n,paths) in [(10,vec![stub,launcher]),(14,vec![stub,launcher]),
            (18,vec![launcher,real,stub]),(24,vec![stub,real]),(28,vec![stub,launcher]),(32,vec![launcher])] {
            t.scan(n,&scene(&paths)).unwrap();
            assert_eq!(t.detected.len(),if n==18 || n==24 {1} else {0});
        }
        let games=snapshot(&t).unwrap();
        assert_eq!(games.iter().find(|g|g.title=="Old stub").unwrap().sessions,[(1,5)]);
        assert_eq!(games.iter().find(|g|g.title=="Silver Palace").unwrap().sessions,[(18,24)]);
    }

    #[test]
    fn store_and_helper_processes_do_not_start_game_timers(){
        let mut index=Index::default();
        for name in ["Steam.exe","HoYoPlay.exe","EpicGamesLauncher.exe","EpicWebHelper.exe",
            "launch.exe","RiotClientServices.exe","SilverPalaceClient.exe","start_protected_game.exe"] {
            index.insert(name,None);
        }
        assert!(index.names.is_empty());
        assert!(!is_launcher(r"D:\MyLauncher\RealGame.exe"));
    }
    #[test]
    fn reset_automatic_game_keeps_history_and_play_until_resumed(){
        let mut t=tracker();
        let client=r"D:\Games\Silver Palace\SilverPalaceClient-Win64-Shipping.exe";
        for n in [10,12,20] {t.scan(n,&scene(&[client])).unwrap();}
        let title="Silver Palace";
        assert!(t.detected.contains(title));
        reset_timer(&mut t,title,false).unwrap();
        assert!(!t.live.contains_key(title) && !t.detected.contains(title));
        let mut t=Tracker::new(t.db).unwrap();
        for n in [24,28] {t.scan(n,&scene(&[client])).unwrap();}
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title==title).unwrap();
        assert!(game.tracking_reset && !game.live && !game.archived);
        assert_eq!(game.path.as_deref(),Some(client));
        assert_eq!(game.sessions,[(10,20)]);
        reset_timer(&mut t,title,true).unwrap();
        t.scan(32,&scene(&[client])).unwrap();
        assert!(t.detected.contains(title));
    }

    #[test]
    fn reset_clears_old_processes_and_manual_choice_reenables_only_selected_game(){
        let mut t=tracker();
        let title="Elden Ring";
        let old=r"D:\Games\Alpha\Alpha.exe";
        let alt=r"D:\Games\Beta\Beta.exe";
        set_override(&mut t,title,"Alpha.exe",Some(old)).unwrap();
        t.db.execute("INSERT INTO extra_games VALUES(?,?,?)",params![alt,title,"Beta.exe"]).unwrap();
        reset_timer(&mut t,title,false).unwrap();
        for n in [10,14,18,22] {
            let p=if n<18 {old} else {alt};
            t.scan(n,&scene(&[p,r"D:\Games\Cyberpunk2077.exe"])).unwrap();
            assert_eq!(t.detected,HashSet::from(["Cyberpunk 2077".to_string()]));
        }
        assert!(set_override(&mut t,title,"launcher.exe",None).is_err());
        set_override(&mut t,title,"New.exe",None).unwrap();
        t.scan(25,&scene(&[alt])).unwrap();
        assert!(!t.detected.contains(title));
        t.scan(29,&scene(&[r"D:\New.exe"])).unwrap();
        assert!(t.detected.contains(title));
    }
    #[test]
    fn unlink_play_keeps_exact_timer_and_works_with_tracking_reset(){
        let mut t=tracker();
        let game=r"D:\Games\Silver Palace\SilverPalaceClient-Win64-Shipping.exe";
        let title="Silver Palace";
        for n in [10,12,20] {t.scan(n,&scene(&[game])).unwrap();}
        assert!(library::unlink_play(&mut t,title,"stale.exe").is_err());
        library::unlink_play(&mut t,title,game).unwrap();
        t.scan(24,&scene(&[game])).unwrap();
        let g=snapshot(&t).unwrap().into_iter().find(|g|g.title==title).unwrap();
        assert!(g.path.is_none() && g.live);
        assert_eq!(g.tracking_path.as_deref(),Some(game));
        assert_eq!(g.sessions,[(10,24)]);
        let mut t=Tracker::new(t.db).unwrap();
        t.scan(28,&scene(&[r"E:\Other\SilverPalaceClient-Win64-Shipping.exe"])).unwrap();
        assert!(!t.detected.contains(title));
        reset_timer(&mut t,title,false).unwrap();
        t.scan(32,&scene(&[game])).unwrap();
        let g=snapshot(&t).unwrap().into_iter().find(|g|g.title==title).unwrap();
        assert!(g.path.is_none() && g.tracking_path.is_none() && !g.live);
        assert_eq!(g.sessions,[(10,24)]);
    }

    #[test]
    fn unlink_after_reset_does_not_reactivate_timer(){
        let mut t=tracker();
        let path=r"D:\Games\Elden Ring\eldenring.exe";
        t.db.execute("UPDATE games SET path=? WHERE title='Elden Ring'",[path]).unwrap();
        reset_timer(&mut t,"Elden Ring",false).unwrap();
        library::unlink_play(&mut t,"Elden Ring",path).unwrap();
        for n in [1,4] {t.scan(n,&scene(&[path])).unwrap();}
        let g=snapshot(&t).unwrap().into_iter().find(|g|g.title=="Elden Ring").unwrap();
        assert!(g.path.is_none() && g.tracking_reset && !g.live);
    }

    #[test]
    fn first_launch_is_backdated_and_survives_restart(){
        let mut t=tracker();
        t.scan(10,&scene(&[FIRST,FIRST])).unwrap();
        assert!(t.detected.is_empty());
        t.scan(14,&scene(&[FIRST,FIRST])).unwrap();
        t.scan(18,&scene(&[r"C:\Windows\explorer.exe",FIRST])).unwrap();
        t.scan(22,&scene(&[])).unwrap();
        assert!(t.live.is_empty());
        let mut t=Tracker::new(t.db).unwrap();
        t.scan(30,&scene(&[FIRST])).unwrap();
        t.scan(34,&scene(&[FIRST])).unwrap();
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title=="New World").unwrap();
        assert_eq!(game.sessions,[(30,34),(10,18)]);
        assert_eq!(game.exe,"Game.exe");
    }
    #[test]
    fn same_exe_name_in_two_installations_is_not_double_counted(){
        let mut t=tracker();
        for (n,path) in [(1,FIRST),(5,FIRST),(9,SECOND),(13,SECOND)] {
            t.scan(n,&scene(&[path])).unwrap();
        }
        assert_eq!(t.detected,HashSet::from(["Second Game".to_owned()]));
        assert_eq!(report(&t).unwrap().entries.len(),2);
    }
    #[test]
    fn launcher_does_not_count_game_time_and_override_keeps_play_path(){
        let mut t=tracker();
        let launcher=r"C:\Launcher\launcher.exe";
        t.db.execute("INSERT INTO games VALUES('New World','launcher.exe',?)",[launcher]).unwrap();
        for (n,paths) in [(0,vec![launcher]),(4,vec![FIRST,launcher]),(8,vec![FIRST,launcher]),(12,vec![launcher,FIRST]),(16,vec![launcher])]{
            t.scan(n,&scene(&paths)).unwrap();
        }
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title=="New World").unwrap();
        assert_eq!(game.sessions,[(4,12)]);
        assert!(!game.live);
        assert_eq!(game.path.as_deref(),Some(launcher));
        assert_eq!(game.tracking_path.as_deref(),Some(FIRST));
        assert!(game.custom_tracking);
    }
    #[test]
    fn review_preserves_separate_sessions_and_excludes_pause(){
        let mut t=tracker();
        t.discovery_change("mode","","review").unwrap();
        for n in [10,14,18,22,26,30] {
            t.paused=n==18;
            t.scan(n,&scene(&[FIRST])).unwrap();
        }
        let mut t=Tracker::new(t.db).unwrap();
        assert_eq!(t.discovery.mode,"review");
        assert_eq!(report(&t).unwrap().entries[0].seconds,12);
        t.discovery_change("approve",&windows_path(FIRST),"My title").unwrap();
        assert_eq!(snapshot(&t).unwrap().into_iter().find(|g|g.title=="My title").unwrap().sessions,[(22,30),(10,14)]);
        assert!(t.discovery_change("approve",&windows_path(FIRST),"Again").is_err());
    }
    #[test]
    fn review_ignore_and_off_do_not_import(){
        let mut t=tracker();
        let unknown=r"C:\Games\A title\bin\xyz.exe";
        for n in [1,5] {t.scan(n,&scene(&[unknown])).unwrap();}
        assert_eq!(report(&t).unwrap().entries[0].state,"review");
        t.discovery_change("ignore",&windows_path(unknown),"").unwrap();
        for n in [9,13] {t.scan(n,&scene(&[unknown])).unwrap();}
        assert_eq!(report(&t).unwrap().entries[0].state,"ignored");
        t.discovery_change("mode","","off").unwrap();
        for n in [17,21] {t.scan(n,&scene(&[FIRST])).unwrap();}
        assert_eq!(snapshot(&t).unwrap().len(),6);
    }
    #[test]
    fn protected_game_can_be_bound_by_name_without_changing_launcher(){
        let mut t=tracker();
        set_override(&mut t,"Wuthering Waves","Client-Win64-Shipping.exe",None).unwrap();
        let mut index=Index::default();
        index.insert("Client-Win64-Shipping.exe",None);
        t.scan(10,&index).unwrap();
        assert!(t.detected.contains("Wuthering Waves"));
    }
    #[cfg(windows)]
    #[test]
    fn windows_scan_matches_the_real_executable_by_path(){
        let mut t=tracker();
        let path=std::env::current_exe().unwrap();
        let raw=path.to_str().unwrap().trim_start_matches(r"\\?\");
        set_override(&mut t,"Elden Ring",basename(raw),Some(raw)).unwrap();
        let mut scanner=Scanner::default();
        let mut system=System::new();
        for now in [10,14] {
            system.refresh_processes_specifics(
                ProcessesToUpdate::All,true,
                ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet),
            );
            let index=scanner.sample(&system,false);
            t.scan(now,&index).unwrap();
        }
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title=="Elden Ring").unwrap();
        assert_eq!(game.sessions,[(10,14)]);
    }
    #[test]
    fn two_clients_count_as_one_game(){
        let mut t=tracker();
        let path=r"D:\games\Genshin\alternate.exe";
        t.db.execute("INSERT INTO extra_games VALUES(?,'Genshin Impact','alternate.exe')",[path]).unwrap();
        for (now,paths) in [(1,vec![path]),(5,vec![path,r"D:\games\GenshinImpact.exe"]),(9,vec![path])]{
            t.scan(now,&scene(&paths)).unwrap();
        }
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title=="Genshin Impact").unwrap();
        assert_eq!(game.sessions,[(1,9)]);
        assert!(available(&t.db,"Other","alternate.exe",Some(path)).is_err());
    }
    #[test]
    fn regional_launcher_child_tracks_once(){
        let mut t=tracker();
        t.db.execute("UPDATE games SET exe='HoYoPlay.exe' WHERE title='Genshin Impact'",[]).unwrap();
        for n in [1,5,9] {t.scan(n,&scene(&[r"D:\Games\YuanShen.exe"])).unwrap();}
        assert_eq!(snapshot(&t).unwrap().into_iter().find(|g|g.title=="Genshin Impact").unwrap().sessions,[(1,9)]);
    }
    #[test]
    fn launcher_alias_stops_when_only_the_launcher_remains(){
        let mut t=tracker();
        t.db.execute("UPDATE games SET exe='HoYoPlay.exe' WHERE title='Genshin Impact'",[]).unwrap();
        let launcher=r"D:\HoYoPlay\HoYoPlay.exe";
        let real=r"D:\HoYoPlay\Genshin Impact game\GenshinImpact.exe";
        for (n,paths) in [(1,vec![launcher]),(5,vec![real,launcher]),(9,vec![real,launcher]),(13,vec![launcher])]{
            t.scan(n,&scene(&paths)).unwrap();
        }
        let game=snapshot(&t).unwrap().into_iter().find(|g|g.title=="Genshin Impact").unwrap();
        assert_eq!(game.sessions,[(5,9)]);
        assert!(!game.live);
        assert!(report(&t).unwrap().entries.is_empty());
    }
    #[test]
    fn exclude_helpers_and_protect_existing_games(){
        for p in [r"C:\Games\Test\launcher.exe",r"C:\Games\Test\helper.exe",r"C:\Games\Test\chrome.exe",
            r"C:\Games\Test\EasyAntiCheat.exe",r"\\server\games\Test\Test.exe",r"C:\Windows\Games\Test\Test.exe"] {
            assert!(inspect(p,true).is_none(),"{p}");
        }
        assert!(inspect(r"D:\NewStudio\Title-Win64-Shipping.exe",false).unwrap().strong);
        assert!(!inspect(r"D:\Portable\Alpha.exe",true).unwrap().strong);
        let mut t=tracker();
        t.db.execute("INSERT INTO preferences(title,archived) VALUES('Elden Ring',1)",[]).unwrap();
        for n in [10,14,18] { t.scan(n,&scene(&[r"D:\Games\Elden Ring\eldenring.exe"])).unwrap(); }
        assert!(t.detected.is_empty());
        assert!(report(&t).unwrap().entries.is_empty());
    }
}

// Only switch to a visible window belonging to the tracked executable.
// Never relaunch the program if Windows rejects foreground activation.
#[tauri::command]
pub async fn return_game(state:State<'_,Mutex<Tracker>>,title:String)->ResultStr<()>{
    let rule={
        let t=state.lock().map_err(err)?;
        if !t.detected.contains(&title){return Err("This game has stopped.".into())}
        rules(&t.db)?.into_iter().filter(|r|r.title==title && !r.app && !r.archived).collect::<Vec<_>>()
    };
    tauri::async_runtime::spawn_blocking(move||focus_game(rule)).await.map_err(err)?
}
#[cfg(not(windows))]
fn focus_game(_:Vec<Rule>)->ResultStr<()>{Err("Available on Windows".into())}

#[cfg(windows)]
fn focus_game(rules:Vec<Rule>)->ResultStr<()>{
    #[link(name="user32")]
    extern "system"{
        fn GetTopWindow(parent:isize)->isize;
        fn GetWindow(window:isize,cmd:u32)->isize;
        fn GetWindowThreadProcessId(window:isize,pid:*mut u32)->u32;
        fn IsWindowVisible(window:isize)->i32;
        fn IsIconic(window:isize)->i32;
        fn ShowWindowAsync(window:isize,cmd:i32)->i32;
        fn SetForegroundWindow(window:isize)->i32;
    }
    let mut sys=System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::All,true,ProcessRefreshKind::nothing().with_exe(UpdateKind::OnlyIfNotSet));
    let mut pids=HashSet::new();
    for (pid,p) in sys.processes(){
        let mut idx=Index::default();
        idx.insert(&p.name().to_string_lossy(),p.exe().and_then(Path::to_str));
        if rules.iter().any(|rule|rule.matched_client(&idx).is_some()){pids.insert(pid.as_u32());}
    }
    // SAFETY: use Windows-provided HWND values and a writable PID slot. Bound
    // enumeration in case the Z-order changes while we walk the windows.
    unsafe{
        let mut w=GetTopWindow(0);
        for _ in 0..4096{
            if w==0{break}
            let mut pid=0;
            GetWindowThreadProcessId(w,&mut pid);
            if pids.contains(&pid)&&IsWindowVisible(w)!=0{
                if IsIconic(w)!=0{ShowWindowAsync(w,9);}
                if SetForegroundWindow(w)!=0{return Ok(())}
            }
            w=GetWindow(w,2);
        }
    }
    Err("Windows could not switch to the game. Use Alt+Tab.".into())
}

#[tauri::command]
pub fn extra_paths(state:State<Mutex<Tracker>>,title:String,action:String,path:Option<String>)->ResultStr<Vec<String>>{
    let t=state.lock().map_err(err)?;
    match action.as_str(){
        "add"=>{
            let (exe,location)=library::program(path.as_deref().unwrap_or(""))?;
            let raw=location.ok_or("Choose a local game executable")?;
            if skip(&exe.to_ascii_lowercase(),&windows_path(&raw)){return Err("Choose the game client, not its launcher or a helper.".into())}
            available(&t.db,&title,&exe,Some(&raw))?;
            let list=rules(&t.db)?;
            let own=list.iter().filter(|r|r.title==title&&!r.app).collect::<Vec<_>>();
            if own.is_empty(){return Err("Game not found".into())}
            if own.iter().all(|r|r.archived){return Err("Resume tracking or set the main tracking process first.".into())}
            if own.iter().any(|r|r.owns(&exe,Some(&raw))){return Err("This file is already tracked.".into())}
            t.db.execute("INSERT INTO extra_games(path,title,exe) VALUES(?,?,?)",params![raw,title,exe]).map_err(err)?;
        }
        "remove"=>{t.db.execute("DELETE FROM extra_games WHERE title=? AND path=?",params![title,path]).map_err(err)?;}
        "list"=>{}
        _=>return Err("Invalid action".into())
    }
    let mut q=t.db.prepare("SELECT path FROM extra_games WHERE title=? ORDER BY path").map_err(err)?;
    let rows=q.query_map([title],|row|row.get(0)).map_err(err)?;
    rows.collect::<Result<Vec<String>,_>>().map_err(err)
}
