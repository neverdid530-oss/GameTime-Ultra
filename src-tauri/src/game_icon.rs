// Only read icons from local executables already linked to a library title.
use super::*;
#[tauri::command]
pub async fn game_icon(state: State<'_,Mutex<Tracker>>, title: String) -> ResultStr<Vec<u8>> {
    let path: Option<String> = {
        let t = state.lock().map_err(err)?;
        t.db.query_row("SELECT coalesce(o.path,g.path) FROM games g LEFT JOIN tracking_override o ON o.title=g.title WHERE g.title=?",
            [title], |r| r.get::<_,Option<String>>(0)).optional().map_err(err)?.flatten()
    };
    let Some(path)=path else {return Ok(vec![])};
    let bytes=path.as_bytes();
    if bytes.len()<4 || !bytes[0].is_ascii_alphabetic() || bytes[1]!=b':' ||
       !matches!(bytes[2],b'/'|b'\\') || !path.to_ascii_lowercase().ends_with(".exe") || path.contains('\0') {
        return Ok(vec![])
    }
    tauri::async_runtime::spawn_blocking(move || pixels(&path)).await.map_err(err)
}
#[cfg(not(windows))]
fn pixels(_: &str)->Vec<u8>{vec![]}

#[cfg(windows)]
fn pixels(path:&str)->Vec<u8>{
    use std::ptr::null_mut;
    #[link(name="shell32")]
    extern "system" {fn ExtractIconExW(path:*const u16,index:i32,large:*mut isize,small:*mut isize,count:u32)->u32;}
    #[link(name="user32")]
    extern "system" {
        fn DestroyIcon(icon:isize)->i32;
        fn DrawIconEx(dc:isize,x:i32,y:i32,icon:isize,w:i32,h:i32,step:u32,brush:isize,flags:u32)->i32;
    }
    #[link(name="gdi32")]
    extern "system" {
        fn CreateCompatibleDC(dc:isize)->isize;
        fn CreateDIBSection(dc:isize,info:*const u32,usage:u32,bits:*mut *mut u8,section:isize,offset:u32)->isize;
        fn SelectObject(dc:isize,item:isize)->isize;
        fn DeleteObject(item:isize)->i32;
        fn DeleteDC(dc:isize)->i32;
        fn GdiFlush()->i32;
    }
    let file:Vec<u16>=path.encode_utf16().chain(Some(0)).collect();
    let mut out=Vec::new();
    // Top-down 32-bit BI_RGB bitmap. Restore the original bitmap before freeing the DC.
    let mut info=[0u32;11];
    info[..4].copy_from_slice(&[40,32,(-32i32) as u32,(32<<16)|1]);
    unsafe {
        let mut icon=0;
        ExtractIconExW(file.as_ptr(),0,&mut icon,null_mut(),1);
        if icon==0{return out}
        let dc=CreateCompatibleDC(0);
        if dc!=0{
            let mut bits=null_mut();
            let bmp=CreateDIBSection(dc,info.as_ptr(),0,&mut bits,0,0);
            if bmp!=0 {
                let prev=SelectObject(dc,bmp);
                if prev!=0 && prev != -1 {
                    if !bits.is_null(){
                        bits.write_bytes(0,4096);
                        if DrawIconEx(dc,0,0,icon,32,32,0,0,3)!=0 && GdiFlush()!=0{
                            out=std::slice::from_raw_parts(bits,4096).to_vec();
                            let opaque=out.chunks_exact(4).all(|p|p[3]==0);
                            for p in out.chunks_exact_mut(4){p.swap(0,2);if opaque{p[3]=255}}
                        }
                    }
                    SelectObject(dc,prev);
                }
                DeleteObject(bmp);
            }
            DeleteDC(dc);
        }
        DestroyIcon(icon);
    }
    out
}
