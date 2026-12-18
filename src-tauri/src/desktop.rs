use super::*;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{menu::{Menu, MenuItem}, tray::{TrayIconBuilder,TrayIconEvent,MouseButton,MouseButtonState}};

static STAY: AtomicBool = AtomicBool::new(false);
static READY: AtomicBool = AtomicBool::new(false);
pub fn stays() -> bool { READY.load(Ordering::Relaxed) && STAY.load(Ordering::Relaxed) }
fn show(app:&tauri::AppHandle) {
    if let Some(w)=app.get_webview_window("main") {
        let _=w.show(); let _=w.unminimize(); let _=w.set_focus();
    }
}
pub fn install(app:&tauri::App) -> tauri::Result<()> {
    let open=MenuItem::with_id(app,"open","Open GameTime",true,None::<&str>)?;
    let quit=MenuItem::with_id(app,"quit","Quit and stop tracking",true,None::<&str>)?;
    let menu=Menu::with_items(app,&[&open,&quit])?;
    let Some(icon)=app.default_window_icon() else { return Ok(()) };
    TrayIconBuilder::new().icon(icon.clone()).tooltip("GameTime Ultra")
        .menu(&menu).show_menu_on_left_click(false)
        .on_menu_event(|app,e| match e.id().as_ref() {
            "open"=>show(app),"quit"=>app.exit(0),_=>()
        })
        .on_tray_icon_event(|tray,event|{
            if let TrayIconEvent::Click{button:MouseButton::Left,button_state:MouseButtonState::Up,..}=event{
                show(tray.app_handle());
            }
        }).build(app)?;
    READY.store(true,Ordering::Relaxed);
    Ok(())
}
#[tauri::command]
pub async fn desktop(app:tauri::AppHandle,action:String,enable:bool)->ResultStr<bool>{
    match action.as_str(){
        "tray"=>{
            STAY.store(enable,Ordering::Relaxed);
            if enable&&!stays(){return Err("Tray unavailable. Closing will exit.".into())}
        }
        "full"=>app.get_webview_window("main").ok_or("Missing main window")?.set_fullscreen(enable).map_err(err)?,
        "open"=>show(&app),
        "mini"|"reminder"|"moveMini"=>{
            let alert=action=="reminder";
            let label=if alert {"reminder"}else{"mini"};
            if let Some(w)=app.get_webview_window(label){
                if action=="moveMini"{w.start_dragging().map_err(err)?}
                else if enable{w.show().map_err(err)?}else{w.hide().map_err(err)?}
            }else if enable{
                tauri::WebviewWindowBuilder::new(&app,label,tauri::WebviewUrl::App("index.html".into()))
                    .title(if alert{"Schedule reminder"}else{"GameTime Mini"})
                    .inner_size(350.,if alert {145.}else{260.}).decorations(false)
                    .transparent(true).always_on_top(true).focused(!alert).resizable(false)
                    .skip_taskbar(true).shadow(false).build().map_err(err)?;
            }
        }
        "pet"|"drag"=>{
            if let Some(w)=app.get_webview_window("pet"){
                if action=="drag"{w.start_dragging().map_err(err)?}
                else if enable {w.show().map_err(err)?} else {w.hide().map_err(err)?}
            }else if enable{
                tauri::WebviewWindowBuilder::new(&app,"pet",tauri::WebviewUrl::App("index.html".into()))
                  .title("GameTime companion").inner_size(164.,160.).decorations(false).transparent(true)
                  .always_on_top(true).resizable(false).skip_taskbar(true).shadow(false).build().map_err(err)?;
            }
        }
        _=>return Err("Unknown desktop option".into())
    }
    Ok(stays())
}

// Out-of-context foreground events wake the sampler. A timeout still catches process exits.
#[cfg(windows)]
pub fn listen(){
    use std::sync::OnceLock;
    static WORKER:OnceLock<std::thread::Thread>=OnceLock::new();
    if WORKER.set(std::thread::current()).is_err(){return}
    type Callback=extern "system" fn(isize,u32,isize,i32,i32,u32,u32);
    #[link(name="user32")]
    extern "system" {
        fn SetWinEventHook(min:u32,max:u32,module:isize,callback:Callback,pid:u32,thread:u32,flags:u32)->isize;
        fn GetMessageW(msg:*mut usize,window:isize,min:u32,max:u32)->i32;
        fn UnhookWinEvent(hook:isize)->i32;
    }
    extern "system" fn changed(_:isize,_:u32,_:isize,_:i32,_:i32,_:u32,_:u32){
        if let Some(worker)=WORKER.get(){worker.unpark()}
    }
    std::thread::spawn(||unsafe{
        // EVENT_SYSTEM_FOREGROUND, WINEVENT_OUTOFCONTEXT. Callback never reads window content.
        let hook=SetWinEventHook(3,3,0,changed,0,0,0);
        if hook==0{return}
        // MSG on Windows x64 is 48 bytes. This aligned buffer also fits 32-bit MSG.
        let mut msg=[0usize;16];
        while GetMessageW(msg.as_mut_ptr(),0,0,0)>0 {}
        UnhookWinEvent(hook);
    });
}
#[cfg(not(windows))]
pub fn listen(){}

#[tauri::command]
pub async fn diagnostics()->ResultStr<(u64,f32,usize)>{
    let mut sys=System::new();
    let pid=sysinfo::get_current_pid().map_err(err)?;
    let refresh=ProcessRefreshKind::nothing().with_cpu().with_memory();
    sys.refresh_cpu_usage();
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[pid]),true,refresh);
    std::thread::sleep(Duration::from_millis(550));
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[pid]),true,refresh);
    let p=sys.process(pid).ok_or("Process unavailable")?;
    Ok((p.memory(),p.cpu_usage()/sys.cpus().len().max(1) as f32,sys.cpus().len()))
}
