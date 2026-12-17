use super::*;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

impl Tracker {
    fn target(&self) -> ResultStr<String> {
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
) -> ResultStr<(String, i64, String, bool)> {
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
    Ok((title, n, t.warning.clone(), live))
}
#[tauri::command]
pub fn keys(app: tauri::AppHandle, pair: String) -> ResultStr<()> {
    let shortcuts = app.global_shortcut();
    let (a, b) = match pair.as_str() {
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
#[tauri::command]
pub fn hud(app: tauri::AppHandle, action: String) -> ResultStr<bool> {
    let w = app.get_webview_window("overlay").ok_or("Overlay closed")?;
    match action.as_str() {
        "show" => w.show().map_err(err)?,
        "hide" => w.hide().map_err(err)?,
        "drag" => w.start_dragging().map_err(err)?,
        _ => (),
    }
    w.is_visible().map_err(err)
}
#[tauri::command]
pub async fn artwork(title: String, key: String) -> ResultStr<(String, Vec<String>)> {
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
    let url=format!("https://www.steamgriddb.com/api/v2/grids/game/{id}?dimensions=600x900&types=static&nsfw=false&humor=false").parse().map_err(err)?;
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
        .take(8)
        .map(String::from)
        .collect();
    if urls.is_empty() {
        return Err("No portrait artwork found".into());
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
