import React, {useEffect, useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {Art} from "./library";

// Cache the icon while mounted. Never poll the process or the disk on timer ticks.
function ExecutableIcon({name}) {
  const [src,set]=useState("");
  useEffect(()=>{
    if(!name)return;
    let active=true;
    invoke("game_icon",{title:name}).then(bytes=>{
      if(!active || bytes?.length!==4096)return;
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=32;
      canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(bytes),32,32),0,0);
      set(canvas.toDataURL());
    }).catch(()=>{});
    return ()=>{active=false};
  },[name]);
  return src?<img src={src} alt=""/>:<Art game={{title:name||"GT"}}/>;
}

export function GameImage({name,format,size}) {
  const [bad,fail]=useState([]);
  const key="game:"+name;
  const [meta,read]=useState(()=>JSON.parse(localStorage.getItem(key)||"{}"));
  useEffect(()=>{
    function reload(event){
      if(event.key===key || event.key===null){
        read(JSON.parse(localStorage.getItem(key)||"{}"));
        fail([]);
      }
    }
    window.addEventListener("storage",reload);
    return ()=>window.removeEventListener("storage",reload);
  },[key]);
  const images=format==="Icon"?[meta.icon,meta.cover]:[meta.cover,meta.icon];
  const src=images.find(url=>url&&!bad.includes(url));
  return <div className="gameImage" style={{width:size,height:format==="Icon"?size:Math.round(size*1.37)}} aria-hidden="true">
    {src?<img draggable={false} src={src} alt="" onError={()=>fail(old=>[...old,src])}/>:<ExecutableIcon name={name}/>}
  </div>
}
