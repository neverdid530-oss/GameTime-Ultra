use super::*;
use std::path::Path;
use std::fs;
const TABLES:[&str;8]=["games","preferences","deaths","sessions","tracking_override","discovery_settings","found_games","review_time"];
fn names(dir:&Path)->ResultStr<Vec<String>>{
    let mut ids=Vec::new();
    for e in fs::read_dir(dir).map_err(err)?.flatten(){
        let s=e.file_name().to_string_lossy().into_owned();
        if s.len()==13 && s.bytes().all(|b|b.is_ascii_digit()) && e.path().join("settings.json").is_file(){ids.push(s)}
    }
    ids.sort_unstable_by(|a,b|b.cmp(a));
    Ok(ids)
}
fn save(t:&Tracker,dir:&Path,settings:&str,protect:&str)->ResultStr<()>{
    let id=SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_millis().to_string();
    let folder=dir.join(id);
    fs::create_dir(&folder).map_err(err)?;
    t.db.execute("VACUUM INTO ?1",[folder.join("playtime.sqlite3").to_str().ok_or("Invalid path")?]).map_err(err)?;
    fs::write(folder.join("settings.tmp"),settings).map_err(err)?;
    fs::rename(folder.join("settings.tmp"),folder.join("settings.json")).map_err(err)?;
    for old in names(dir)?.iter().skip(10){
        if old==protect{continue}
        let p=dir.join(old);
        for name in ["settings.json","playtime.sqlite3"]{let _=fs::remove_file(p.join(name));}
        let _=fs::remove_dir(p);
    }
    Ok(())
}
fn restore(t:&mut Tracker,file:&Path)->ResultStr<()>{
    if !file.is_file(){return Err("Backup file missing".into())}
    t.db.execute("ATTACH DATABASE ? AS saved",[file.to_str().ok_or("Invalid path")?]).map_err(err)?;
    let result=(||->ResultStr<()>{
        let tx=t.db.transaction().map_err(err)?;
        for name in ["tracking_reset","extra_games","timer_source"] {
            tx.execute(&format!("DELETE FROM main.{name}"),[]).map_err(err)?;
        }
        for name in TABLES.iter().rev(){tx.execute(&format!("DELETE FROM main.{name}"),[]).map_err(err)?;}
        for name in TABLES{tx.execute(&format!("INSERT INTO main.{name} SELECT * FROM saved.{name}"),[]).map_err(err)?;}
        for name in ["tracking_reset","extra_games","timer_source"] {
            let exists:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM saved.sqlite_master WHERE type='table' AND name=?)",[name],|r|r.get(0)).map_err(err)?;
            if exists {tx.execute(&format!("INSERT INTO main.{name} SELECT * FROM saved.{name}"),[]).map_err(err)?;}
        }
        tx.commit().map_err(err)
    })();
    t.db.execute("DETACH DATABASE saved",[]).map_err(err)?;
    result?;
    t.live.clear();t.detected.clear();t.pin=None;t.last=0;
    t.discovery=detection::Discovery::init(&t.db)?;
    Ok(())
}
#[tauri::command]
pub async fn vault(app:tauri::AppHandle,action:String,id:String,settings:String)->ResultStr<Vec<String>>{
    let dir=app.path().app_data_dir().map_err(err)?.join("backups");
    fs::create_dir_all(&dir).map_err(err)?;
    let ids=names(&dir)?;
    if action=="list"{return Ok(ids)}
    if action=="export"{
        if !ids.contains(&id){return Err("Select a backup".into())}
        if let Some(folder)=rfd::AsyncFileDialog::new().pick_folder().await{
            let dest=folder.path().join(format!("GameTime-{id}"));
            fs::create_dir(&dest).map_err(err)?;
            for f in ["settings.json","playtime.sqlite3"]{fs::copy(dir.join(&id).join(f),dest.join(f)).map_err(err)?;}
            return Ok(vec!["Exported".into()])
        }
        return Ok(vec![])
    }
    let state=app.state::<Mutex<Tracker>>();
    let mut t=state.lock().map_err(err)?;
    match action.as_str(){
        "save"=>save(&t,&dir,&settings,&id)?,
        "auto"=>{
            let now=SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_millis();
            let last=ids.first().and_then(|v|v.parse::<u128>().ok()).unwrap_or(0);
            if now.saturating_sub(last)>=86_400_000 {save(&t,&dir,&settings,&id)?}
        }
        "read" if ids.contains(&id)=>return Ok(vec![fs::read_to_string(dir.join(id).join("settings.json")).map_err(err)?]),
        "restore" if ids.contains(&id)=>{
            if !t.paused{return Err("Pause tracking before restoring.".into())}
            restore(&mut t,&dir.join(id).join("playtime.sqlite3"))?;
        }
        _=>return Err("Unknown backup".into())
    }
    names(&dir)
}
#[test]
fn roundtrip(){
    let dir=std::env::temp_dir().join(format!("gtu-test-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
    fs::create_dir(&dir).unwrap();
    let mut t=Tracker::new(Connection::open_in_memory().unwrap()).unwrap();
    t.db.execute("INSERT INTO sessions(title,start,stop) VALUES('Elden Ring',12,75)",[]).unwrap();
    save(&t,&dir,"{}","").unwrap();
    t.db.execute("DELETE FROM sessions",[]).unwrap();
    restore(&mut t,&dir.join(&names(&dir).unwrap()[0]).join("playtime.sqlite3")).unwrap();
    assert_eq!(snapshot(&t).unwrap().iter().find(|g|g.title=="Elden Ring").unwrap().sessions,[(12,75)]);
    fs::remove_dir_all(dir).unwrap();
}
