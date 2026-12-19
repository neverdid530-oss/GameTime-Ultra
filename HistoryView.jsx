import React, { useState } from "react";
import { ChevronDown, CalendarDays, Gamepad2, List } from "lucide-react";
import { displayTitle } from "./titles.js";
import { Art } from "./library";
import { playtime, clock, formatDate, number } from "./display";
import { dayOf, midnight, iso, bounds, summarize, journalDays } from "./history-model";
import "./journal.css";

const periods = ["All time","Today","7 days","30 days","90 days","This month","1 year","Pick dates"];

function Day({group,today}) {
  const [open,toggle]=useState(true);
  const [limit,more]=useState(30);
  const {day,seconds,rows}=group;
  const date=formatDate(midnight(day));
  const relative=day===today?"Today":day===today-1?"Yesterday":"";
  return <section className="journalDay">
    <button className="journalDate" aria-expanded={open} onClick={()=>toggle(!open)}>
      <ChevronDown size={16}/>
      <strong>{relative || date}</strong>
      {relative && <small>{date}</small>}
      <b>{playtime(seconds)}</b>
    </button>
    {open && <>
      {rows.slice(0,limit).map(({game,begin,end,live},i)=>
        <div className="journalEntry" key={game.title+":"+begin+":"+i}>
          <Art game={game}/>
          <strong>{displayTitle(game)}</strong>
          <span>{clock(begin)} – {live ? <b className="journalLive">● Live</b> : clock(end)}</span>
          <b>{playtime(end-begin)}</b>
        </div>)}
      {rows.length>limit && <button onClick={()=>more(limit+30)}>More sessions</button>}
    </>}
  </section>;
}

function Journal({data,today,byGame}) {
  const [limit,more]=useState(byGame?30:7);
  const groups=byGame?data.rank:journalDays(data.log,today);
  return <>
    {groups.slice(0,limit).map(row=>byGame?
      <div className="journalEntry" key={row.game.title}>
        <Art game={row.game}/>
        <strong>{displayTitle(row.game)}</strong>
        <span>{number(row.count)} {row.count===1?"session":"sessions"}</span>
        <b>{playtime(row.time)}</b>
      </div>
      : <Day key={row.day} group={row} today={today}/>)}
    {groups.length>limit && <button onClick={()=>more(limit+(byGame?30:7))}>
      {byGame?"Show more titles":"Show earlier days"}
    </button>}
  </>;
}

export function HistoryView({library,now,initial=""}) {
  const [title,setTitle]=useState(initial);
  const [range,choose]=useState("All time");
  const [apps,include]=useState(()=>library.some(g=>g.app && g.title===initial));
  const [byGame,switchView]=useState(false);
  const today=dayOf(now);
  const [custom,setCustom]=useState([today-6,today]);
  const titles=library.filter(g=>apps || !g.app);
  const [start,end]=bounds(range,today,0,custom);
  const data=summarize(titles.filter(g=>!title || g.title===title), start,end,now);
  const count=data.log.length;
  const metrics=[
    ["Playtime",playtime(data.total)],
    ["Sessions",number(count)],
    ["Average session",count?playtime(Math.round(data.total/count)):"—"],
    ["Longest session",data.longest?playtime(data.longest.seconds):"—"],
    ["Active days",number(data.days.size)]
  ];
  function adjust(i,val) {
    const d=Date.parse(val+"T00:00:00Z")/86400000;
    if (Number.isInteger(d) && d>=0 && d<=today)
      setCustom(i?[Math.min(custom[0],d),d]:[d,Math.max(custom[1],d)]);
  }
  return <div className="journal">
    <div className="journalFilters">
      <select aria-label="History title" value={title} onChange={e=>setTitle(e.target.value)}>
        <option value="">All titles</option>
        {titles.map(g=><option key={g.title} value={g.title}>{displayTitle(g)}</option>)}
      </select>
      <select aria-label="Date range" value={range} onChange={e=>choose(e.target.value)}>
        {periods.map(p=><option key={p}>{p}</option>)}
      </select>
      {range==="Pick dates" && ["From","To"].map((label,i)=>
        <label key={label}>{label}<input type="date" min="1970-01-01" max={iso(today)}
          value={iso(custom[i])} onChange={e=>adjust(i,e.target.value)}/></label>)}
      <label><input type="checkbox" checked={apps} onChange={e=>{
        include(e.target.checked);
        if (!e.target.checked && library.some(g=>g.title===title && g.app)) setTitle("");
      }}/>Include apps</label>
    </div>
    <div className="journalSheet">
      <dl>{metrics.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="awardTabs line">
        <button aria-pressed={!byGame} onClick={()=>switchView(false)}><List/>Sessions</button>
        <button aria-pressed={byGame} onClick={()=>switchView(true)}><Gamepad2/>{apps?"Titles":"Games"}</button>
      </div>
      {count ? <Journal key={JSON.stringify([title,start,end,apps,byGame])} data={data} today={today} byGame={byGame}/>
        : <div className="empty"><CalendarDays/><h2>No sessions in this range</h2><small>Choose another title or date range.</small></div>}
    </div>
  </div>;
}
