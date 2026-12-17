// Optional performance sources. No injection or game-memory access.
use super::*;
use std::io::{Read, Seek, SeekFrom};
use std::path::PathBuf;

static CAPTURE: Mutex<Option<PathBuf>>=Mutex::new(None);

#[tauri::command]
pub async fn capture(clear:bool)->ResultStr<bool>{
    if clear { *CAPTURE.lock().map_err(err)?=None;return Ok(false) }
    let file=rfd::AsyncFileDialog::new().add_filter("PresentMon CSV",&["csv"]).pick_file().await;
    if let Some(file)=file {
        let path=file.path();
        if path.to_string_lossy().starts_with('\u{5c}') || !path.extension().is_some_and(|ext|ext.eq_ignore_ascii_case("csv")) || !path.is_file(){
            return Err("Choose a local PresentMon CSV".into());
        }
        *CAPTURE.lock().map_err(err)?=Some(path.to_owned());
    }
    Ok(CAPTURE.lock().map_err(err)?.is_some())
}

fn rate(header:&str,tail:&str)->Option<f64>{
    let field=|v:&str|v.trim().trim_matches('"').to_ascii_lowercase();
    let columns:Vec<_>=header.split(',').map(field).collect();
    let time=columns.iter().position(|v|matches!(v.as_str(),"msbetweenpresents"|"frametime"|"frametime(ms)"))?;
    let pid=columns.iter().position(|v|v=="processid")?;
    let chain=columns.iter().position(|v|v=="swapchainaddress");
    let mut source=None;
    let (mut count,mut ms)=(0,0.0);
    for row in tail.lines().rev().take(240){
        let cells:Vec<_>=row.split(',').collect();
        if cells.len()!=columns.len(){continue}
        let stream=(cells[pid],chain.map(|i|cells[i]));
        if source.is_some_and(|s|s!=stream){return None}
        source=Some(stream);
        if let Ok(dt)=cells[time].trim().parse::<f64>(){
            if dt>0. && dt.is_finite(){ms+=dt;count+=1;}
        }
        if count==90{break}
    }
    (count>=3).then(||1000.*count as f64/ms)
}
pub fn fps()->Option<f64>{
    let path=CAPTURE.lock().ok()?.clone()?;
    let mut file=std::fs::File::open(path).ok()?;
    let info=file.metadata().ok()?;
    if info.modified().ok()?.elapsed().ok()?.as_secs()>4{return None}
    let mut header=Vec::new();
    file.by_ref().take(8192).read_to_end(&mut header).ok()?;
    let start=info.len().saturating_sub(65536);
    file.seek(SeekFrom::Start(start)).ok()?;
    let mut buf=Vec::new();
    file.take(65536).read_to_end(&mut buf).ok()?;
    let data=std::str::from_utf8(&buf).ok()?;
    let (_,rows)=data.split_once('\n')?;
    let (complete,_)=rows.rsplit_once('\n')?;
    rate(std::str::from_utf8(&header).ok()?.lines().next()?,complete)
}
#[test]
fn present_rate_rejects_mixed_sources(){
    let header="Application,ProcessID,MsBetweenPresents";
    let sample="game,42,10\ngame,42,10\ngame,42,10";
    assert_eq!(rate(header,sample),Some(100.));
    assert_eq!(rate(header,&format!("{sample}\nother,7,10")),None);
}

#[cfg(not(windows))]
pub fn gpu()->Option<u32>{None}
#[cfg(windows)]
pub fn gpu()->Option<u32>{
    // NVIDIA's x64 NVML exports. Resolve only from the Windows system directory.
    #[repr(C)]
    struct Util { gpu:u32, memory:u32 }
    type ReadUtil=unsafe extern "C" fn(usize,*mut Util)->i32;
    static NV:std::sync::OnceLock<Option<(usize,ReadUtil)>>=std::sync::OnceLock::new();
    #[link(name="kernel32")]
    extern "system"{
        fn LoadLibraryExW(name:*const u16,file:usize,flags:u32)->usize;
        fn GetProcAddress(module:usize,name:*const u8)->*const ();
    }
    // SAFETY: the driver module is kept loaded for the process lifetime,
    // symbols are checked before conversion, and all output slots are writable.
    unsafe{
        let (device,read)=NV.get_or_init(||{
            let name:Vec<u16>="nvml.dll\0".encode_utf16().collect();
            let module=LoadLibraryExW(name.as_ptr(),0,0x800);
            if module==0{return None}
            let init=GetProcAddress(module,b"nvmlInit_v2\0".as_ptr());
            let get=GetProcAddress(module,b"nvmlDeviceGetHandleByIndex_v2\0".as_ptr());
            let read=GetProcAddress(module,b"nvmlDeviceGetUtilizationRates\0".as_ptr());
            if init.is_null()||get.is_null()||read.is_null(){return None}
            let init:unsafe extern "C" fn()->i32=std::mem::transmute(init);
            let get:unsafe extern "C" fn(u32,*mut usize)->i32=std::mem::transmute(get);
            let mut device=0;
            if init()!=0 || get(0,&mut device)!=0{return None}
            Some((device,std::mem::transmute::<*const (),ReadUtil>(read)))
        }).as_ref()?;
        let mut util=Util{gpu:0,memory:0};
        (read(*device,&mut util)==0).then_some(util.gpu)
    }
}
