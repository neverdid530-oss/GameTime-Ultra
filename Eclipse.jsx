import React,{useEffect,useState} from "react"
import {invoke} from "@tauri-apps/api/core"
import {identity} from "./profile-model"
import {hidden} from "./display"
import {Gamepad2,Trophy,Skull,CheckCircle,ExternalLink} from "lucide-react"
import {achievements,milestoneSummary} from "./milestones"

export function Welcome({games,settings,go}){
 const model=identity(games)
 return <section className="welcome">
 <button onClick={()=>go("Player hub")}><small>LV {model.level}　/　{model.rank}</small><strong>Welcome back, {settings.player||"Player One"}</strong><progress value={model.xp%500} max="500"/></button>
 <div className="eStats">{[[Gamepad2,games.length,"Games","Games"],[CheckCircle,model.finished,"Completed","Games"],[Trophy,milestoneSummary(achievements(games).milestones).earned.length,"Achievements","Achievements"],[Skull,games.reduce((v,g)=>v+(g.deaths||0),0),"Deaths","Overlay"]].map(([Icon,value,name,page])=><button key={name} onClick={()=>go(page)}><Icon/><strong>{hidden()&&name==="Achievements"?"—":value}</strong>{name}</button>)}</div>
 </section>
}
const feeds=["Trending","Upcoming","New releases"]
const genres={Action:[19,1663,1773],RPG:[122,3942,4434],Strategy:[9,1676],Adventure:[21,1695],Simulation:[599,1643]}
export function Discover({games}){
 const [feed,set]=useState({}),[tab,pick]=useState(feeds[0]),[status,msg]=useState("Loading Steam picks…"),[genre,filter]=useState("All"),[retry,refresh]=useState(0),[detail,open]=useState(null)
 useEffect(()=>{
  let current=true
  invoke("discover_feed").then(data=>{
   if(!feeds.some(k=>data?.[k]?.length))throw Error("No feed")
   if(current){set(data);msg("");sessionStorage.steamPicks=JSON.stringify(data)}
  }).catch(()=>{if(current){set(JSON.parse(sessionStorage.steamPicks||"{}"));msg("Steam unavailable. Showing saved picks if available.")}})
  return ()=>{current=false}
 },[retry])
 const owned=new Set(games.map(g=>g.title.toLowerCase()))
 const top=identity(games).genres[0]?.[0]?.replace("Action RPG","RPG")
 const all=feeds.flatMap(k=>feed[k]||[])
 const candidates=tab==="For you"?[...new Map(all.map(g=>[g.id,g])).values()].filter(g=>!owned.has(g.name.toLowerCase())):feed[tab]||[]
 const items=candidates.filter(g=>genre==="All"||Array.isArray(g.tags)&&g.tags.some(id=>genres[genre].includes(+id))||g.genre?.includes(genre))
 const featured=items[0]
 const show=async g=>{
  open(g)
  try{const d=await invoke("steam_details",{appId:g.id});open(old=>old?.id===g.id?{...g,...d}:old)}catch{msg("Details unavailable. Open the Steam page for more information.")}
 }
 return <section className="flow"><div className="line wrap">{[...feeds,"For you"].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>{pick(k);open(null);filter(k==="For you"&&genres[top]?top:"All")}}>{k}</button>)}<div className="spacer"/><select aria-label="Genre" value={genre} onChange={e=>filter(e.target.value)}>{["All",...Object.keys(genres)].map(g=><option key={g}>{g}</option>)}</select><button onClick={()=>refresh(n=>n+1)}>Refresh</button></div>
 <small>Steam · Malaysia {tab==="For you"?" · Outside your library, filtered locally":""}</small>
 {status&&<p role="status">{status}</p>}
 {!detail&&featured&&<article className="spotlight" style={{backgroundImage:"linear-gradient(90deg,#09091cf7 10%,#0a0b1c99 46%,transparent),url("+ (featured.header_image||featured.large_capsule_image)+")"}}><small>{tab.toUpperCase()}　 /　STEAM</small><h2>{featured.name}</h2><button className="primary" onClick={()=>show(featured)}>More info</button></article>}
 {detail&&<article className="panel flow"><h2>{detail.name}</h2>{detail.summary}<small>{detail.genres?.map(g=>g.name).join(" · ")}</small><div className="line"><button className="primary" onClick={()=>invoke("reference",{title:detail.name,appId:detail.id}).catch(e=>msg(String(e)))}>Open Steam <ExternalLink size={16}/></button><button onClick={()=>open(null)}>Close</button></div></article>}
 {!items.length&&!status&&<p>No matching games in this feed. Try All or another tab.</p>}
 <div className="steamTiles">{items.map(g=><button key={g.id} onClick={()=>{show(g);document.querySelector(".workspace")?.scrollTo(0,0)}} aria-pressed={detail?.id===g.id}><img loading="lazy" src={g.header_image||g.large_capsule_image} alt=""/><b>{g.name}</b></button>)}</div></section>
}
