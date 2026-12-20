import { timerLabel, displayTitle, savedTitle } from "./titles.js";
import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { breakdown, activity, hours, fonts } from "./ultimate.js";
import { hidden } from "./display";
import { Art } from "./library";
import { last } from "./stats";
import "./ultimate.css";

const image = id => /^https:\/\/(shared|cdn)\.(fastly|akamai|cloudflare)\.steamstatic\.com\//.test(id) ? id : "";
const art = (g) =>
  g.banner || image(g.info?.screenshots?.[0]?.image_id) || g.cover;
export function Hero({ games, controls, opacity = 55 }) {
  const [failed, setFailed] = useState(null);
  const g = games.reduce(
    (a, b) =>
      !a ||
      Number(b.live) > Number(a.live) ||
      (b.live === a.live && last(b) > last(a))
        ? b
        : a,
    null,
  );
  if (!g) return null;
  const source = art(g);
  return (
    <section className="cinema libraryBanner">
      <div className="bannerLayer" aria-hidden="true" style={{ opacity: opacity / 100 }}>
        {source && failed !== source
          ? <img src={source} alt="" onError={() => setFailed(source)} />
          : <Art game={{ ...g, cover: failed === g.cover ? null : g.cover }} />}
      </div>
      <article>
        <small>
          ✧　
          {g.live ? "NOW PLAYING" : last(g) ? "LAST PLAYED" : "IN YOUR LIBRARY"}
        </small>
        <h1>
          {g.logo && !g.alias ? (
            <img
              style={{ maxHeight: 42, maxWidth: "100%" }}
              src={g.logo}
              alt={g.title}
            />
          ) : (
            displayTitle(g)
          )}
        </h1>
        <b>{g.info?.genres?.map((x) => x.name).join(" · ")}</b>
        <p>
          {g.info?.summary ||
            (!hidden()
              ? hours(g.elapsed) +
                " played · " +
                g.sessions.length +
                " sessions"
              : "")}
        </p>
        <div className="line wrap">
          <button
            className="primary"
            disabled={controls.launching[g.title]}
            onClick={() =>
              g.live
                ? invoke("return_game", { title: g.title }).catch((e) =>
                    controls.toast(String(e)),
                  )
                : controls.launch(g)
            }
          >
            {g.live
              ? "Return to game"
              : g.path
                ? "▷ Continue playing"
                : "Set launch file"}
          </button>
          <button onClick={() => controls.modal({ type: "edit", game: g })}>
            ⓘ More info
          </button>
          <button
            aria-label="Game options"
            onClick={() => controls.modal({ type: "options", game: g })}
          >
            •••
          </button>
        </div>
      </article>
    </section>
  );
}
export function Wellbeing({ games, now }) {
  const [days, set] = useState(1),
    [filter, choose] = useState("All");
  const [goal, limit] = useState(Number(localStorage.goalMinutes) || 0);
  const [colors,paint]=useState(()=>JSON.parse(localStorage.chartColors||"{}"))
  if (hidden()) return null;
  const date = new Date(now * 1000);
  function start(offset, h = 0) {
    return (
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() + offset,
        h,
      ).getTime() / 1000
    );
  }
  const list = games.filter(
    (g) => filter === "All" || Boolean(g.app) === (filter === "Apps"),
  );
  const total = activity(list, start(1 - days), now),
    before = activity(list, start(1 - 2 * days), start(1 - days));
  const edges=Array.from({length:days===1?25:days+1},(_,i)=>Math.min(now,days===1?start(0,i):start(i-days+1)))
  const {buckets,rank}=breakdown(list,edges)
  const bars=buckets.map(b=>[...b.values()].reduce((a,b)=>a+b,0))
  const palette=["#b693ff","#46d3ef","#ff79b8","#ffba62","#54dfaf","#7195ff"]
  const defaults=new Map(games.map(g=>g.title).sort().map((t,i)=>[t,palette[i%palette.length]]))
  const color=title=>Object.hasOwn(colors,title)?colors[title]:defaults.get(title)
  let at=0
  const gradient=rows=>rows.map(([title,n])=>color(title)+" "+at+"% "+(at+=100*n/total)+"%").join(",")
  const max = Math.max(...bars, 1);
  return (
    <section className="panel flow">
      <div className="line wrap">
        <h2>Digital wellbeing</h2>
        <div className="spacer" />
        {[1, 7, 30].map((n) => (
          <button key={n} aria-pressed={days === n} onClick={() => set(n)}>
            {n === 1 ? "Today" : n + " days"}
          </button>
        ))}
        <select
          aria-label="Activity category"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          {["All", "Games", "Apps"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="line wrap">
        <div
          className="dial"
          style={{
            background:total?"conic-gradient("+gradient(rank)+")":"var(--line)",
          }}
        >
          <b>{hours(total)}</b>
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <b>
            {total >= before ? "↑" : "↓"} {hours(Math.abs(total - before))} vs
            previous period
          </b>
          <div className="timeBars">
            {bars.map((n, i) => (
              <i
                key={i}
                title={
                  (days === 1
                    ? i + ":00"
                    : new Date(
                        start(i - days + 1) * 1000,
                      ).toLocaleDateString()) +
                  " · " +
                  hours(n)
                }
                style={{ height: (n / max) * 100 + "%",display:"flex",flexDirection:"column-reverse",overflow:"hidden",background:"var(--line)" }}
              >{[...buckets[i]].map(([t,v])=><span key={t} title={savedTitle(t)+" · "+hours(v)} style={{background:color(t),height:100*v/n+"%"}}/>)}</i>
            ))}
          </div>
          <small>
            {days === 1
              ? "Midnight to midnight · hourly"
              : "Oldest to newest · daily"}
          </small>
        </div>
      </div>
      <div className="colorList">{rank.map(([title,n])=>(
          <div className="line" key={title}>
            <input type="color" aria-label={"Color for "+title} value={color(title)} onChange={e=>{const next={...colors,[title]:e.target.value};paint(next);localStorage.chartColors=JSON.stringify(next)}}/>
            {savedTitle(title)}
            <div className="spacer" />
            {hours(n)}
          </div>
        ))}</div>
      {days === 1 && (
        <div className="line wrap">
          <label>
            Daily goal{" "}
            <select
              value={goal}
              onChange={(e) => {
                localStorage.goalMinutes = e.target.value;
                limit(+e.target.value);
              }}
            >
              {[0, 30, 60, 90, 120, 180, 240, 300, 360].map((m) => (
                <option key={m} value={m}>
                  {m ? m + " minutes" : "Off"}
                </option>
              ))}
            </select>
          </label>
          {goal > 0 && (
            <>
              <progress value={total} max={goal * 60} />
              {total >= goal * 60
                ? "Goal reached · take a break"
                : Math.ceil(goal - total / 60) + " min remaining"}
            </>
          )}
        </div>
      )}
      <small>
        Tracked running time includes background use. Shared time is split evenly. Select a color to change it.
      </small>
    </section>
  );
}
export function About({ game: g, controls, info, setInfo, tab }) {
  const [extra,paths]=useState([])
  const [problem,warn]=useState("")
  async function manage(action,path=null){
    try{
      if(action==="add"){path=await invoke("browse");if(!path)return}
      const list=await invoke("extra_paths",{title:g.title,action,path})
      paths(list||[]);warn("")
    }catch(err){warn(String(err))}
  }
  useEffect(()=>{if(tab==="Files"&&!g.app)manage("list")},[tab,g.title])
  const [results, set] = useState([]),
    [status, msg] = useState(""),
    [zoom, view] = useState(""),
    [term, query] = useState(g.title);
  async function search() {
    msg("Searching…");
    try {
      const rows = await invoke("metadata", { title: term });
      set(rows);
      msg(
        rows.length
          ? "Select the correct edition, then save changes."
          : "No matches",
      );
    } catch (e) {
      msg(String(e));
    }
  }
  const shots = (info?.screenshots || []).filter(s=>image(s.image_id));
  const action = (label, fn) => (
    <button type="button" onClick={fn}>
      {label}
    </button>
  );
  const dates = g.sessions.map((x) => x[0]).sort((a, b) => b - a);
  const date = (n) => (n ? new Date(n * 1000).toLocaleDateString() : "—");
  const companies = (role) =>
    info?.involved_companies?.filter((c) => c[role]).map((c) => c.company);
  return (
    <>
      {tab === "General" && (
        <>
          <div className="line wrap">
            <input
              aria-label="Steam game"
              value={term}
              onChange={(e) => query(e.target.value)}
            />
            {action("Search Steam", search)}
            {action("Wikipedia", () =>
              invoke("reference", { title: g.title, appId: null }).catch((e) =>
                msg(String(e)),
              ),
            )}
          </div>
          {status && <p>{status}</p>}
          <div className="line wrap">
            {results.map((r) => (
              <React.Fragment key={r.id}>
                {action(r.name + " · " + "Steam #" + r.id, () => {
                  invoke("steam_details",{appId:r.id}).then(data=>{setInfo(data);msg("Save changes to keep this match.")}).catch(e=>msg(String(e)));
                  set([]);
                  msg("Loading details…");
                })}
              </React.Fragment>
            ))}
          </div>
          {info && (
            <div className="panel flow">
              <b>
                Released {info.release || date(info.first_release_date)}
              </b>
              <p>{info.summary}</p>
              {Object.entries({
                Genres: info.genres,
                Modes: info.game_modes,
                Platforms: info.platforms,
                Developer: companies("developer"),
                Publisher: companies("publisher"),
              }).map(([k, v]) => (
                <div key={k}>
                  <b>{k}　</b>
                  {v?.map((x) => x?.name).join(" · ") || "—"}
                </div>
              ))}
            </div>
          )}
          <div className="panel flow">
            <h3>Your summary</h3>
            <div className="line wrap">
              {!hidden() && hours(g.elapsed) + " played · "}
              {dates.length} sessions · First {date(dates.at(-1))} · Last{" "}
              {date(dates[0])}
            </div>
            {action("Show history", () => {
              controls.history(g.title);
            })}
          </div>
        </>
      )}
      {["General", "Screenshots"].includes(tab) && (
        <>
          <h3>Screenshots · {shots.length}</h3>
          {!shots.length && (
            <p>
              Match a title on the General tab to see available screenshots.
            </p>
          )}
          <div className="shots">
            {shots.slice(0, tab === "General" ? 4 : shots.length).map((s) => (
              <button
                key={s.image_id}
                type="button"
                onClick={() => view(image(s.image_id))}
              >
                <img
                  loading="lazy"
                  src={image(s.image_id)}
                  alt="Game screenshot"
                />
              </button>
            ))}
          </div>
        </>
      )}
      {zoom && (
        <button type="button" className="shotZoom" onClick={() => view("")}>
          <img src={zoom} alt="Close screenshot" />
        </button>
      )}
      {tab === "Files" && (
        <>
          <p>Launch · {g.path || "No path linked"}</p>
          <p className="filePath" role="status">Timer · {timerLabel(g, controls.paused)}</p>
          {!g.app&&<section className="panel flow"><h3>Alternative game executables</h3>
          <p>Choose the actual game clients started by your launcher. Multiple clients count as one session. The launch file stays the same.</p>
          {extra.map(p=><div className="line wrap" key={p}>{p}{action("Remove",()=>manage("remove",p))}</div>)}
          {action("Add tracking executable",()=>manage("add"))}
          {problem&&<p role="alert">{problem}</p>}</section>}
          {action("Manage executable", () =>
            controls.modal({ type: "options", game: g }),
          )}
        </>
      )}
      {tab === "Counters" && (
        <>
          <h2>{g.deaths || 0} deaths</h2>
          {action("Open Overlay Studio", () => {
            controls.modal(null);
            controls.go("Overlay");
          })}
        </>
      )}
    </>
  );
}
