import React,{useState,useEffect,useRef} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight,Plus,Check,Clock3,GripVertical,Trash2,ArrowUpRight,X,Skull} from 'lucide-react'
import {invoke} from '@tauri-apps/api/core'
import {events,dateKey,localDay,shift,nextEvent,moveItem} from './planner'
import {activity,hours} from './ultimate'
import {Art} from './library'
import {hidden,setDisplay} from './display'
import './aurora.css'
const key='aurora.planner'
const read=()=>JSON.parse(localStorage.getItem(key)||'[]')
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const desktop=(action,enable=true)=>invoke('desktop',{action,enable})
const label=d=>localDay(d).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
function useClock(period=1000){
 const [now,set]=useState(Date.now)
 useEffect(()=>{const tick=()=>{if(!document.hidden)set(Date.now())}
 const interval=setInterval(tick,period)
 document.addEventListener('visibilitychange',tick)
 return ()=>{clearInterval(interval);document.removeEventListener('visibilitychange',tick)}},[period])
 return now
}
function remaining(ms){
 const n=Math.ceil(ms/1000)
 return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':')
}
export function Reminders({toast}){
 const notice=useRef(toast)
 notice.current=toast
 useEffect(()=>{
  function tick(){
   const now=Date.now(),today=dateKey(),items=read()
   const alerts=[]
   for(const day of [today,shift(today,1)])for(const e of events(items,day)){
    if(e.remind==='Off'||e.checked)continue
    const due=e.from-Number(e.remind)*60000
    if(now<due||now>=Math.min(e.until,due+300000))continue
    const id='alert:'+e.id
    if(localStorage.getItem(id)===String(due))continue
    localStorage.setItem(id,String(due))
    alerts.push(e.start+' · '+e.title)
   }
   if(alerts.length){
    localStorage.auroraReminder=alerts.join('  •  ')
    desktop('reminder').catch(()=>notice.current(alerts.join(' · ')))
   }
  }
  tick();const id=setInterval(tick,15000);return ()=>clearInterval(id)
 },[])
 return null
}
export function Reminder(){
 const [text,set]=useState(localStorage.auroraReminder)
 useEffect(()=>{const sync=()=>set(localStorage.auroraReminder);window.addEventListener('storage',sync);return ()=>window.removeEventListener('storage',sync)},[])
 useEffect(()=>{const id=setTimeout(()=>desktop('reminder',false),30000);return ()=>clearTimeout(id)},[text])
 return <section className="aurMini"><div className="aurLine"><b>✦　Schedule reminder</b><button aria-label="Dismiss" onClick={()=>desktop('reminder',false)}><X size={16}/></button></div><div style={{maxHeight:68,overflow:'auto'}}>{text}</div></section>
}
export function Upcoming({go}){
 const now=useClock(),e=nextEvent(read(),now)
 return <button className="nextAur" onClick={()=>go('Schedule')}><CalendarDays size={20}/><span><small>{!e?'YOUR SCHEDULE':now>=e.from?'IN PROGRESS':'UP NEXT'}</small><strong>{e?e.title:'Plan your first activity'}</strong></span>{e&&<span>{label(e.day)} · {e.start}<br/>{now<e.from?'Starts':'Ends'} in {remaining((now<e.from?e.from:e.until)-now)}</span>}<ArrowUpRight size={18}/></button>
}
function blank(date){
 return {date,id:crypto.randomUUID(),title:'',game:'',start:'20:00',end:'21:00',repeat:'Once',days:[localDay(date).getDay()],remind:'Off',notes:'',priority:'Normal',done:[],skip:[]}
}
export function Schedule({games,controls}){
 const [removing,confirmDelete]=useState(null); const [items,set]=useState(read),[day,pick]=useState(()=>dateKey()),[mode,view]=useState('Week'),[draft,edit]=useState(null),[error,msg]=useState(''),drag=useRef()
 const now=useClock(),date=localDay(day),today=dateKey()
 const monthStart=day.slice(0,8)+'01'
 const start=mode==='Month'?shift(monthStart,-localDay(monthStart).getDay()):shift(day,-date.getDay())
 const rows=events(items,day)
 useEffect(()=>{if(!draft){confirmDelete(null);msg("")}},[draft]); const existing=draft&&items.find(i=>i.id===draft.id)
 function save(next){
  try{localStorage.setItem(key,JSON.stringify(next));set(next);msg('');edit(null);return true}catch{msg('Could not save. Check available local storage.');return false}
 }
 function change(k,v){edit({...draft,[k]:v});msg('')}
 function submit(e){
  e.preventDefault()
  if(!draft.title.trim())return msg('Enter an activity.')
  if(draft.start===draft.end)return msg('Choose a different end time.')
  if(draft.repeat==='Weekdays'&&!draft.days.length)return msg('Choose at least one weekday.')
  const value={...draft,title:draft.title.trim()}
  if(save(existing?items.map(i=>i.id===value.id?value:i):[...items,value]))pick(value.date)
 }
 function step(n){
  if(mode==='Month'){const d=localDay(monthStart);d.setMonth(d.getMonth()+n);pick(dateKey(d))}
  else pick(shift(day,n*(mode==='Week'?7:1)))
 }
 const minutes=Math.round(rows.reduce((s,e)=>s+e.until-e.from,0)/60000)
 return <div className="aurPlan flow">
 <section className="panel flow">
 <div className="aurLine"><div><small>PLANNER　/　LOCAL TIME</small><h2>{date.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2></div>
 <button aria-label="Previous period" onClick={()=>step(-1)}><ChevronLeft size={16}/></button><button onClick={()=>pick(today)}>Today</button><button aria-label="Next period" onClick={()=>step(1)}><ChevronRight size={16}/></button>
 {['Checklist','Week','Month'].map(m=><button key={m} aria-pressed={mode===m} onClick={()=>view(m)}>{m}</button>)}
 <button className="primary" onClick={()=>edit(blank(day))}><Plus size={16}/> Add activity</button></div>
 {mode!=='Checklist'?<div className="aurDays">{Array.from({length:mode==='Month'?42:7},(_,n)=>{
 const d=shift(start,n),entries=events(items,d)
 return <button key={d} aria-label={d} aria-pressed={day===d} data-current={today===d} onClick={()=>pick(d)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(drag.current){const {id,day:source}=drag.current;save(moveItem(items,id,source,d,crypto.randomUUID()));pick(d);drag.current=null}}}>
 <small>{days[n%7]}</small><b>{Number(d.slice(-2))}</b><span>{entries.length?entries.filter(x=>x.checked).length+'/'+entries.length:'·'}</span></button>
 })}</div>:<input aria-label="Checklist date" type="date" value={day} onChange={e=>e.target.value&&pick(e.target.value)}/>}
 <div className="aurLine"><b>{label(day)} · {rows.filter(x=>x.checked).length}/{rows.length} done</b><span>{minutes} min planned</span><Clock3 size={15}/>{new Date(now).toLocaleTimeString()}</div>
 {day===today&&<progress aria-label="Current time" max={86400} value={Math.floor(now/1000)-new Date(day+'T00:00')/1000}/>}
 </section>
 {!rows.length&&<section className="panel aurEmpty"><CalendarDays/><h2>Nothing planned for {label(day)}</h2><p>Choose a game or plan something outside your library.</p><button onClick={()=>edit(blank(day))}>Plan this day</button></section>}
 {rows.map(e=>{
 const game=games.find(g=>g.title===e.game)
 const actual=game?activity([game],e.from/1000,Math.min(e.until,now)/1000):0
 return <section className="panel aurLine aurTask" key={e.id} data-priority={e.priority} data-done={e.checked} draggable onDragStart={ev=>{drag.current=e;ev.dataTransfer.setData('text/plain',e.id)}} onDragEnd={()=>drag.current=null}>
 <GripVertical size={15}/><button aria-label={'Complete '+e.title} aria-pressed={e.checked} onClick={()=>save(items.map(i=>i.id===e.id?{...i,done:e.checked?i.done.filter(d=>d!==day):[...i.done,day]}:i))}>{e.checked?<Check size={16}/>:'○'}</button>
 {game&&<Art game={game}/>}<div className="aurDesc"><b>{e.title}</b><small>{e.start} – {e.end}{e.end<e.start?' +1 day':''} · {e.repeat} · {e.priority}{e.game?' · '+e.game:''}</small>
 {e.notes&&<p>{e.notes}</p>}{game&&!hidden()&&<small>{Math.floor(actual/60)} / {Math.round((e.until-e.from)/60000)} min tracked in this slot</small>}</div>
 <strong>{e.checked?'Done':e.until<=now?'Overdue':e.from>now?'In '+remaining(e.from-now):remaining(e.until-now)+' left'}</strong>
 {game&&!game.live&&<button onClick={()=>controls.launch(game)}>Play</button>}
 <button onClick={()=>edit(items.find(i=>i.id===e.id))}>Edit</button></section>
 })}
 {rows.length>0&&<small>Drag an activity onto another date to move just that occurrence. Reminders need GameTime open or in the tray.</small>}
 {error&&!draft&&<p role="alert">{error}</p>}
 {draft&&<aside><form className="details flow aurEdit" onSubmit={submit}><div className="aurLine"><h2>{existing?'Edit activity':'New activity'}</h2><button aria-label="Cancel" type="button" onClick={()=>{edit(null);msg('')}}><X size={18}/></button></div>
 <label>Game<select aria-label="Game" value={draft.game} onChange={e=>edit({...draft,game:e.target.value,title:draft.title||e.target.value})}><option value="">Custom activity</option>{games.map(g=><option key={g.title}>{g.title}</option>)}</select></label>
 <label>Activity<input required maxLength={100} value={draft.title} placeholder="Daily quests, gym, study…" onChange={e=>change('title',e.target.value)}/></label>
 <div className="aurLine">{['date','start','end'].map(k=><label key={k}>{k}<input aria-label={k} type={k==='date'?'date':'time'} required value={draft[k]} onChange={e=>change(k,e.target.value)}/></label>)}</div>
 <div className="aurLine">{Object.entries({repeat:['Once','Daily','Weekly','Monthly','Weekdays'],priority:['Normal','High','Low'],remind:['Off','0','5','15','30','60']}).map(([k,options])=><label key={k}>{k}<select aria-label={k} value={draft[k]} onChange={e=>change(k,e.target.value)}>{options.map(v=><option key={v} value={v}>{k==='remind'&&v!=='Off'?v==='0'?'At start':v+' min before':v}</option>)}</select></label>)}</div>
 {draft.repeat==='Weekdays'&&<div className="aurLine">{days.map((d,i)=><button type="button" key={d} aria-pressed={draft.days.includes(i)} onClick={()=>change('days',draft.days.includes(i)?draft.days.filter(n=>n!==i):[...draft.days,i])}>{d}</button>)}</div>}
 <label>Notes<input value={draft.notes} maxLength={500} onChange={e=>change('notes',e.target.value)}/></label>
 {existing&&existing.repeat!=='Once'&&<small>Editing changes the series. Skip just this date to keep other occurrences.</small>}
 {error&&<p role="alert">{error}</p>}
 <div className="aurLine">{existing&&<button type="button" onClick={()=>{if(removing===draft.id)save(items.filter(i=>i.id!==draft.id));else confirmDelete(draft.id)}}><Trash2 size={15}/> {removing===draft.id?"Confirm delete series":"Delete"}</button>}
 {existing&&existing.repeat!=='Once'&&<button type="button" onClick={()=>save(items.map(i=>i.id===existing.id?{...i,skip:[...i.skip,day]}:i))}>Skip this date</button>}
 <button className="primary">Save activity</button></div></form></aside>}
 </div>
}
export function Mini(){
 const [games,set]=useState([]),[status,msg]=useState(''),[seen,stamp]=useState(Date.now)
 const now=useClock()
 setDisplay(JSON.parse(localStorage.preferences||'{}'))
 useEffect(()=>{
  let disposed=false,loading=false
  async function refresh(){
   if(document.hidden||loading)return
   loading=true
   try{
    const data=await invoke('dashboard')
    if(!disposed){set((data.games||data).filter(g=>!g.app&&!g.archived).sort((a,b)=>Number(b.live)-Number(a.live)||(b.sessions[0]?.[1]||0)-(a.sessions[0]?.[1]||0)));stamp(Date.now())}
   }catch(e){msg(String(e))}finally{loading=false}
  }
  refresh()
  const id=setInterval(refresh,5000)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{disposed=true;clearInterval(id);document.removeEventListener('visibilitychange',refresh)}
 },[])
 const e=nextEvent(read(),now),game=games.find(g=>g.live)||games.find(g=>g.title===e?.game)||games[0]
 const played=hidden()?'•••':hours(activity(games,new Date(dateKey()+'T00:00')/1000,now/1000))
 const timer=game?.active_seconds
 return <section className="aurMini"><div className="aurLine"><strong style={{flex:1,cursor:'move'}} onMouseDown={ev=>{if(!ev.button)desktop('moveMini')}}>✦　GAMETIME　/　MINI</strong><button onClick={()=>desktop('open')} aria-label="Open GameTime"><ArrowUpRight size={16}/></button><button aria-label="Hide Mini Mode" onClick={()=>desktop('mini',false)}><X size={16}/></button></div>
 {game&&<div className="aurLine"><Art game={{...game,cover:JSON.parse(localStorage.getItem('game:'+game.title)||'{}').cover}}/><div className="aurDesc"><b>{game.title}</b><small>{game.live?'Playing':'Ready'} · Today {played}</small>{timer!=null&&!hidden()&&<strong>{remaining(timer*1000+Math.min(5000,Math.max(0,now-seen)))}</strong>}</div></div>}
 {game&&<div className="aurLine"><button onClick={()=>invoke(game.live?'return_game':'launch',{title:game.title}).then(()=>msg('')).catch(e=>msg(String(e)))}>{game.live?'Return to game':'Play'}</button><span><Skull size={14}/> {game.deaths||0}</span>
 {game.live&&games.filter(g=>g.live).length===1&&<button onClick={()=>invoke('counter',{delta:0,pin:null}).then(([target])=>{if(target!==game.title)throw Error('Check overlay pin');return invoke('counter',{delta:1,pin:null})}).then(()=>msg('Death added')).catch(e=>msg(String(e)))}>+ Death</button>}</div>}
 <small>{status|| (e?e.title+' · '+label(e.day)+' '+e.start:'No upcoming activities')}</small></section>
}

export function Weekly({games,now}){
 if(hidden())return null
 const start=new Date(shift(dateKey(),-6)+'T00:00')/1000
 const before=new Date(shift(dateKey(),-13)+'T00:00')/1000
 const total=activity(games,start,now),previous=activity(games,before,start)
 const buckets=Array(24).fill(0)
 for(const game of games)for(const [a,b] of game.sessions){
  for(let t=Math.max(a,start);t<Math.min(b,now);){
   const d=new Date(t*1000),hour=d.getHours()
   d.setHours(hour+1,0,0,0)
   const next=Math.min(b,now,Math.max(t+1,+d/1000))
   buckets[hour]+=next-t
   t=next
  }
 }
 const peak=buckets.indexOf(Math.max(...buckets))
 const returning=games.filter(g=>activity([g],before,start)>0&&!activity([g],start,now))
 return <section className="panel flow"><h2>Last seven days · games</h2><div className="aurLine">
 <b>{hours(total)} played</b><span>{hours(Math.abs(total-previous))} {total>=previous?'more':'less'} than the previous seven days</span>
 {total>0&&<strong>Busiest hour · {peak}:00 – {(peak+1)%24}:00</strong>}</div>
 {returning.length>0&&<small>Played last week only · {returning.slice(0,4).map(g=>g.title).join(' · ')}</small>}</section>
}

export function Recent({games,controls}){
 const recent=games.filter(g=>g.sessions.length).sort((a,b)=>b.sessions[0][1]-a.sessions[0][1]).slice(0,10)
 if(!recent.length)return null
 return <div className="aurRecent">{recent.map(g=><button key={g.title} onClick={()=>controls.modal({type:'edit',game:g})}><Art game={g}/><span>{g.title}</span></button>)}</div>
}
