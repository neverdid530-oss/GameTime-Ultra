use super::*;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

impl Tracker {
    pub(crate) fn target(&self) -> ResultStr<String> {
        if let Some(t) = &self.pin {
            return Ok(t.clone());
        }
        let mut target = None;
        for title in &self.detected {
            let excluded:bool=self.db.query_row("SELECT EXISTS(SELECT 1 FROM preferences WHERE title=? AND (app=1 OR archived=1))",[title],|r|r.get(0)).map_err(err)?;
            if !excluded {
                if target.is_some() {
                    return Err("More than one game is running. Pin a game in Overlay.".into());
                }
                target = Some(title.clone());
            }
        }
        if let Some(title) = target {
            return Ok(title);
        }
        Err("Select a game or run exactly one game".into())
    }
    pub(crate) fn change(&self, delta: i32) -> ResultStr<()> {
        let title = self.target()?;
        self.db.execute("INSERT INTO deaths VALUES(?1,max(0,?2)) ON CONFLICT(title) DO UPDATE SET n=max(0,n+?2)",params![title,delta.clamp(-1,1)]).map_err(err)?;
        Ok(())
    }
}
#[tauri::command]
pub fn counter(
    state: State<Mutex<Tracker>>,
    pin: Option<String>,
    delta: i32,
) -> ResultStr<(String, i64, String, bool, i64, i64, i64)> {
    let mut t = state.lock().map_err(err)?;
    if let Some(v) = pin {
        t.warning.clear();
        t.pin = (!v.is_empty()).then_some(v)
    }
    if delta != 0 {
        t.change(delta)?
    }
    let title = t.target().unwrap_or_default();
    let n =
        t.db.query_row(
            "SELECT coalesce((SELECT n FROM deaths WHERE title=?),0)",
            [&title],
            |r| r.get(0),
        )
        .map_err(err)?;
    let live = t.detected.contains(&title);
    let (session,total,today):(i64,i64,i64)=t.db.query_row(
        "SELECT coalesce(max(CASE WHEN id=? THEN stop-start END),0),coalesce(sum(stop-start),0),
         coalesce(sum(max(0,stop-max(start,unixepoch('now','localtime','start of day','utc')))),0)
         FROM sessions WHERE title=?",
        params![t.live.get(&title).copied(),&title],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).map_err(err)?;
    Ok((title, n, t.warning.clone(), live,session,total,today))
}
#[tauri::command]
pub fn keys(app: tauri::AppHandle, pair: String) -> ResultStr<()> {
    let shortcuts = app.global_shortcut();
    let (a,b)=match pair.as_str() {
        custom if custom.starts_with("custom:") => {
            let (add,undo)=custom[7..].split_once('|').ok_or("Choose two shortcuts")?;
            if add==undo || [add,undo].iter().any(|key|key.len()>50 || !key.contains('+') || !key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'+')){
                return Err("Choose distinct modified shortcuts".into());
            }
            (add,undo)
        }
        "alt" => ("Alt+Shift+F9", "Alt+Shift+F10"),
        "off" => {
            shortcuts.unregister_all().map_err(err)?;
            return Ok(());
        }
        _ => ("Control+Shift+F9", "Control+Shift+F10"),
    };
    shortcuts.unregister_all().map_err(err)?;
    for (key, delta) in [(a, 1), (b, -1)] {
        if let Err(e) = shortcuts.on_shortcut(key, move |app, _, event| {
            if event.state == ShortcutState::Pressed {
                let state = app.state::<Mutex<Tracker>>();
                let mut t = state.lock().unwrap();
                t.warning = t.change(delta).err().unwrap_or_default();
            }
        }) {
            let _ = shortcuts.unregister_all();
            return Err(format!("Shortcut unavailable. Choose another preset. {e}"));
        }
    }
    Ok(())
}
use std::sync::atomic::{AtomicU8, Ordering};
const LOCKED:u8=1;
const PASS_THROUGH:u8=2;
static INPUT:AtomicU8=AtomicU8::new(0);

fn input_flags(lock:bool, pass:bool)->u8 {
    (if lock {LOCKED} else {0}) | (if pass {PASS_THROUGH} else {0})
}

fn draggable(flags:u8)->bool {flags & (LOCKED|PASS_THROUGH)==0}

#[tauri::command]
pub fn overlay_input(app:tauri::AppHandle,lock:bool,pass:bool,position:Option<[i32;2]>)->ResultStr<[i32;2]> {
    let w=app.get_webview_window("overlay").ok_or("Overlay closed")?;
    if let (true,Some([x,y]))=(lock,position) {
        // Do not restore to an unplugged monitor.
        let visible=w.available_monitors().map_err(err)?.iter().any(|m|{
            let p=m.position();
            let s=m.size();
            x>=p.x && y>=p.y && x as i64+32<=p.x as i64+s.width as i64 &&
                y as i64+32<=p.y as i64+s.height as i64
        });
        if visible {w.set_position(tauri::PhysicalPosition::new(x,y)).map_err(err)?;}
    }
    let p=w.outer_position().map_err(err)?;
    w.set_ignore_cursor_events(pass).map_err(err)?;
    INPUT.store(input_flags(lock,pass),Ordering::SeqCst);
    Ok([p.x,p.y])
}

pub fn show_overlay(w:&tauri::WebviewWindow)->tauri::Result<()> {
    w.show()?;
    w.set_ignore_cursor_events(INPUT.load(Ordering::SeqCst)&PASS_THROUGH!=0)
}

#[test]
fn overlay_modes_block_drag_independently() {
    for (lock,pass) in [(false,false),(true,false),(false,true),(true,true)] {
        let flags=input_flags(lock,pass);
        assert_eq!(draggable(flags),!lock && !pass);
        assert_eq!(flags & PASS_THROUGH != 0,pass);
    }
}

#[tauri::command]
pub fn fit_overlay(app: tauri::AppHandle, width: u32, height: u32) -> ResultStr<()> {
    let w = app.get_webview_window("overlay").ok_or("Overlay closed")?;
    let size = tauri::LogicalSize::new(width.clamp(1,480) as f64, height.clamp(1,600) as f64);
    w.set_size(size).map_err(err)
}

#[tauri::command]
pub fn hud(app: tauri::AppHandle, action: String) -> ResultStr<bool> {
    let w = app.get_webview_window("overlay").ok_or("Overlay closed")?;
    match action.as_str() {
        "auto"|"manual" => {AUTO.store(action=="auto",std::sync::atomic::Ordering::Relaxed);},
        "show" => show_overlay(&w).map_err(err)?,
        "hide" => w.hide().map_err(err)?,
        "drag" if draggable(INPUT.load(Ordering::SeqCst)) => w.start_dragging().map_err(err)?,
        _ => (),
    }
    w.is_visible().map_err(err)
}
#[tauri::command]
pub async fn artwork(title: String, key: String, page: Option<u32>, kind: Option<String>) -> ResultStr<(String, Vec<String>)> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(err)?;
    let mut url =
        reqwest::Url::parse("https://www.steamgriddb.com/api/v2/search/autocomplete").unwrap();
    url.path_segments_mut().unwrap().push(title.trim());
    async fn get(
        c: &reqwest::Client,
        url: reqwest::Url,
        key: &str,
    ) -> ResultStr<serde_json::Value> {
        let response = c
            .get(url)
            .bearer_auth(key.trim())
            .send()
            .await
            .map_err(err)?;
        if !response.status().is_success() {
            return Err(format!(
                "SteamGridDB returned {}. Check your key and try again.",
                response.status()
            ));
        }
        let data = response.json::<serde_json::Value>().await.map_err(err)?;
        if data["success"] != true {
            return Err("SteamGridDB request rejected".into());
        }
        Ok(data)
    }
    let found = get(&client, url, &key).await?;
    let game = &found["data"][0];
    let id = game["id"]
        .as_u64()
        .ok_or("No matching game. Try another title.")?;
    let endpoint=match kind.as_deref(){Some("banner")=>"heroes",Some("logo")=>"logos",Some("icon")=>"icons",_=>"grids"};
    let dimensions=if endpoint=="grids" && kind.as_deref()!=Some("allGrids") {"dimensions=600x900&"} else {""};
    let page=page.unwrap_or(0);
    let url=format!("https://www.steamgriddb.com/api/v2/{endpoint}/game/{id}?{dimensions}page={page}&types=static&nsfw=false&humor=false").parse().map_err(err)?;
    let grids = get(&client, url, &key).await?;
    let urls: Vec<_> = grids["data"]
        .as_array()
        .ok_or("No grids")?
        .iter()
        .filter_map(|g| g["url"].as_str())
        .filter(|s| {
            s.starts_with("https://cdn2.steamgriddb.com/")
                || s.starts_with("https://cdn.steamgriddb.com/")
        })
        .take(100)
        .map(String::from)
        .collect();
    if urls.is_empty() {
        return Err("No more artwork found".into());
    }
    Ok((game["name"].as_str().unwrap_or(&title).to_owned(), urls))
}
#[tauri::command]
pub fn lookup(title: String) -> ResultStr<()> {
    let mut url = reqwest::Url::parse("https://howlongtobeat.com/").unwrap();
    url.query_pairs_mut().append_pair("q", &title);
    std::process::Command::new("explorer.exe")
        .arg(url.as_str())
        .spawn()
        .map_err(err)?;
    Ok(())
}

#[tauri::command]
pub fn usage()->ResultStr<(f32,u64,Option<u32>,Option<f64>)>{
    static METER:std::sync::OnceLock<Mutex<sysinfo::System>>=std::sync::OnceLock::new();
    let mut meter=METER.get_or_init(||Mutex::new(sysinfo::System::new())).lock().map_err(err)?;
    meter.refresh_cpu_usage();
    meter.refresh_memory();
    Ok((meter.global_cpu_usage(), meter.used_memory(),performance::gpu(),performance::fps()))
}

#[tauri::command]
pub fn reference(title:String, app_id:Option<u32>)->ResultStr<()> {
    let url=if let Some(id)=app_id {format!("https://store.steampowered.com/app/{id}/")} else {
        let mut url=reqwest::Url::parse("https://en.wikipedia.org/wiki/Special:Search").map_err(err)?;
        url.query_pairs_mut().append_pair("search",&title);
        url.to_string()
    };
    std::process::Command::new("explorer.exe").arg(url).spawn().map_err(err)?;
    Ok(())
}

use serde_json::{Value as SteamValue,json as steam_json};
async fn steam(path:&str,params:&[(&str,&str)])->ResultStr<SteamValue>{
    reqwest::Client::builder().timeout(Duration::from_secs(15)).redirect(reqwest::redirect::Policy::none()).build().map_err(err)?
    .get(format!("https://store.steampowered.com/api/{path}")).query(params)
    .send().await.map_err(err)?.error_for_status().map_err(err)?.json().await.map_err(err)
}
#[tauri::command]
pub async fn metadata(title:String)->ResultStr<SteamValue>{
    if title.trim().is_empty(){return Err("Enter a title".into())}
    let data=steam("storesearch/",&[("term",title.trim()),("l","english"),("cc","MY")]).await?;
    Ok(data["items"].as_array().map(|v|steam_json!(v)).unwrap_or_else(||steam_json!([])))
}
#[tauri::command]
pub async fn discover_feed()->ResultStr<SteamValue>{
    let data=steam("featuredcategories/",&[("l","english"),("cc","MY")]).await?;
    Ok(steam_json!({"Trending":data["top_sellers"]["items"],"Upcoming":data["coming_soon"]["items"],"New releases":data["new_releases"]["items"]}))
}
#[tauri::command]
pub async fn steam_details(app_id:u32)->ResultStr<SteamValue>{
    let id=app_id.to_string();
    let data=steam("appdetails",&[("appids",&id),("l","english")]).await?;
    let d=&data[&id[..]]["data"];
    if !d.is_object(){return Err("Steam details unavailable".into())}
    let names=|field:&str|d[field].as_array().into_iter().flatten().filter_map(|v|v["description"].as_str()).map(|s|steam_json!({"name":s})).collect::<Vec<_>>();
    let modes=names("categories").into_iter().filter(|v|{
        let s=v["name"].as_str().unwrap_or("").to_lowercase();
        s.contains("player")||s.contains("co-op")||s.contains("pvp")||s.contains("mmo")
    }).collect::<Vec<_>>();
    let platforms=["windows","mac","linux"].into_iter().filter(|p|d["platforms"][*p]==true).map(|p|steam_json!({"name":p})).collect::<Vec<_>>();
    let shots=d["screenshots"].as_array().into_iter().flatten().filter_map(|v|v["path_full"].as_str()).map(|url|steam_json!({"image_id":url})).collect::<Vec<_>>();
    let mut companies=Vec::new();
    for (key,role) in [("developers","developer"),("publishers","publisher")] {
        for name in d[key].as_array().into_iter().flatten(){
            companies.push(steam_json!({(role):true,"company":{"name":name}}));
        }
    }
    Ok(steam_json!({"id":app_id,"name":d["name"],"summary":d["short_description"],"release":d["release_date"]["date"],"genres":names("genres"),"game_modes":modes,"platforms":platforms,"screenshots":shots,"involved_companies":companies}))
}

pub static AUTO:std::sync::atomic::AtomicBool=std::sync::atomic::AtomicBool::new(false);
