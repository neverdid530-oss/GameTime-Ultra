import { displayTitle } from "./titles.js";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Gamepad2, CircleCheck, Layers, Clock3, Pencil,
  Sparkles,
  BookOpen,
  History,
  Medal,
  Settings2,
  ShieldCheck,
  Trophy,
  Star,
  ChevronRight,
  Download,
  X,
  Maximize2,
} from "lucide-react";
import {
  identity,
  genres,
  genreOf,
  stateOf,
  states,
  memories,
  restoreStorage,
} from "./profile-model";
import { achievements, milestoneSummary } from "./milestones";
import { Art } from "./library";
import { formatDate, playtime, hidden } from "./display";

import { period } from "./companion-model";
import { summarize } from "./history-model";

const tabs = [
  ["Profile", Sparkles],
  ["Collection", BookOpen],
  ["Memories", History],
  ["Desktop", Settings2],
  ["Backups", ShieldCheck],
];
const desktop = (action, enable = true) =>
  invoke("desktop", { action, enable });
const storage = () =>
  JSON.stringify(
    Object.fromEntries(
      Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]),
    ),
  );
const vault = (action, id = "") =>
  invoke("vault", {
    action,
    id,
    settings: ["auto", "save"].includes(action) ? storage() : "",
  });
export function useDesktop(s, toast) {
  useEffect(() => {
    desktop("tray", !!s.tray).catch((e) => toast(String(e)));
  }, [s.tray]);
  useEffect(() => {
    if (s.backups === false) return;
    const backup = () =>
      vault("auto").catch((e) => toast("Backup failed. " + e));
    const start = setTimeout(backup, 1800),
      timer = setInterval(backup, 3600000);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [s.backups]);
  useEffect(() => {
    let full = false,
      last = 0;
    const toggle = () => {
      full = !full;
      desktop("full", full).catch((e) => toast(String(e)));
    };
    function key(e) {
      if (e.key === "F11" && !e.repeat) {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape" && full) toggle();
    }
    function pad() {
      if (!s.pad || document.hidden || Date.now() - last < 240) return;
      const p = Array.from(navigator.getGamepads?.() || []).find(Boolean);
      if (!p) return;
      const down = (n) => p.buttons[n]?.pressed;
      const dx =
        down(15) || p.axes[0] > 0.55
          ? 1
          : down(14) || p.axes[0] < -0.55
            ? -1
            : 0;
      const dy =
        down(13) || p.axes[1] > 0.55
          ? 1
          : down(12) || p.axes[1] < -0.55
            ? -1
            : 0;
      if (!dx && !dy && !down(0) && !down(1) && !down(9)) return;
      last = Date.now();
      if (down(9)) return toggle();
      if (down(1))
        return document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape" }),
        );
      const el = document.activeElement;
      if (down(0)) return el?.click();
      const root = document.querySelector("aside") || document;
      const list = [
        ...root.querySelectorAll(
          "button:enabled,select:enabled,input:enabled,[tabindex='0']",
        ),
      ].filter((x) => x.offsetWidth);
      const center = (x) => {
        let r = x.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      };
      let best = list[0],
        distance = Infinity;
      if (list.includes(el)) {
        const [a, b] = center(el);
        for (const x of list) {
          const [u, v] = center(x),
            f = (u - a) * dx + (v - b) * dy,
            cross = Math.abs((u - a) * dy - (v - b) * dx);
          if (f > 5 && f + cross * 3 < distance) {
            distance = f + cross * 3;
            best = x;
          }
        }
      }
      best?.focus();
      best?.scrollIntoView({ block: "nearest" });
    }
    const id = s.pad ? setInterval(pad, 90) : null;
    window.addEventListener("keydown", key);
    window.addEventListener("gt-full", toggle);
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", key);
      window.removeEventListener("gt-full", toggle);
      if (full) desktop("full", false).catch(() => {});
    };
  }, [s.pad]);
}
function Kitty({ color = "#ff9dd3",accessory="Star" }) {
  return (
    <svg viewBox="0 0 140 122" aria-hidden="true" className="kitty">
      <path
        fill={color}
        stroke="#381f51"
        strokeWidth="4"
        strokeLinejoin="round"
        d="M19 56 18 10Q20 4 49 28Q70 22 90 28Q119 3 121 10L121 56C149 135 -8 135 19 56Z"
      />
      <path
        fill="#fff6ff"
        d="M25 65C25 34 57 43 70 52C84 42 115 34 115 65C124 117 16 117 25 65"
      />
      <g fill="#412552" className="blink">
        <ellipse cx="49" cy="69" rx="5" ry="8" />
        <ellipse cx="91" cy="69" rx="5" ry="8" />
      </g>
      <path
        d="M60 80Q66 87 70 78Q74 87 80 80"
        fill="none"
        stroke="#412552"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path fill="#ff8fb6" d="M26 26L27 43L41 34ZM114 26L113 43L99 34Z" />
      <ellipse cx="36" cy="80" rx="8" ry="4" fill="#ffb7cd" />
      <ellipse cx="104" cy="80" rx="8" ry="4" fill="#ffb7cd" />
      {accessory==="Bow"?<path fill="#ec5088" d="M45 7L70 16L95 7V31L70 22L45 31Z"/>:accessory==="Moon"?<path fill="#fff2ba" d="M72 4 A14 14 0 1 0 84 24 Q64 25 72 4"/>:accessory==="None"?null:<path
        fill="#fff0ac"
        stroke="#cf8159"
        strokeWidth="1.5"
        d="M70 10L75 21L87 23L78 31L81 43L70 37L59 43L62 31L53 23L65 21Z"
      />
    } </svg>
  );
}
export function Pet() {
  const [playing,setPlaying]=useState(localStorage.auroraGame||"")
  const [heart,pet]=useState(false)
  useEffect(()=>{
   const sync=()=>setPlaying(localStorage.auroraGame||"")
   window.addEventListener("storage",sync)
   return ()=>window.removeEventListener("storage",sync)
  },[])
  useEffect(()=>{if(playing)pet(true)},[playing])
  useEffect(()=>{if(!heart)return;const id=setTimeout(()=>pet(false),2300);return ()=>clearTimeout(id)},[heart])
  const [s, set] = useState(() => JSON.parse(localStorage.preferences || "{}"));
  useEffect(() => {
    const sync = () => set(JSON.parse(localStorage.preferences || "{}"));
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <div className="floatingCat" data-still={!s.motion||s.motionMode==="Minimal"||(s.eco&&!!playing)} data-react={heart} title={playing||"Pet me"}>
      <button title="Hide" onClick={() => desktop("pet", false)}>
        <X size={14} />
      </button>
      <div
        onMouseDown={(e) => {
          if (e.button === 0) {pet(true);desktop("drag");}
        }}
      >
        <Kitty color={s.catColor} accessory={s.accessory} />
      </div>
      <button onClick={() => desktop("open")}>{heart?"♥ ":playing?"🎮 ":""}{s.catName || "Mochi"}</button>
    </div>
  );
}
function Switch({ s, change, k, label, initial = false }) {
  return (
    <label className="vSwitch">
      <input
        type="checkbox"
        checked={s[k] ?? initial}
        onChange={(e) => change(k, e.target.checked)}
      />
      {label}
    </label>
  );
}
function Backup({ s, change, paused, controls }) {
  const [ids, set] = useState([]),
    [chosen, pick] = useState(""),
    [busy, work] = useState(false);
  useEffect(() => {
    vault("list")
      .then((r) => set(r || []))
      .catch((e) => controls.toast(String(e)));
  }, []);
  async function run(action, id = "") {
    work(true);
    try {
      if (action === "restore") {
        const data = JSON.parse((await vault("read", id))[0]);
        if (
          !data ||
          Array.isArray(data) ||
          typeof data !== "object" ||
          Object.values(data).some((x) => typeof x !== "string")
        )
          throw Error("Invalid settings backup");
        await vault("save", id);
        const undo = restoreStorage(localStorage, data);
        try {
          await vault("restore", id);
        } catch (e) {
          undo();
          throw e;
        }
        location.reload();
        return;
      }
      const result = await vault(action, id);
      if (action === "export") {
        if (result.length) controls.toast("Backup folder exported.");
        return;
      }
      set(result);
      controls.toast("Backup saved.");
    } catch (e) {
      controls.toast(String(e));
    } finally {
      work(false);
    }
  }
  return (
    <section className="panel">
      <div className="line wrap">
        <h2>Local backups</h2>
        <div className="spacer" />
        <button className="primary" disabled={busy} onClick={() => run("save")}>
          Back up now
        </button>
      </div>
      <Switch
        s={s}
        change={change}
        k="backups"
        initial
        label="Back up daily while GameTime is open"
      />
      <p>
        Includes history, game paths, purchases, profile and appearance. Keep
        exported folders private. The latest ten backups are kept on this PC.
      </p>
      {!ids.length && <p>No snapshots yet.</p>}
      {ids.map((id) => (
        <div className="cpRow" key={id}>
          <b>{new Date(Number(id)).toLocaleString()}</b>
          <div className="spacer" />
          <button disabled={busy} onClick={() => run("export", id)}>
            <Download />
            Export
          </button>
          <button disabled={busy} onClick={() => pick(id)}>
            Restore
          </button>
          {chosen === id && (
            <div className="line wrap">
              <p>
                {paused
                  ? "Restore replaces your current data. A recovery copy will be saved first."
                  : "Pause tracking in the sidebar before restoring."}
              </p>
              <button
                disabled={!paused || busy}
                onClick={() => run("restore", id)}
              >
                Confirm restore
              </button>
              <button onClick={() => pick("")}>Cancel</button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
function Desktop({ s, change, controls }) {
  const [sample, set] = useState(null);
  const attempt = async (f) => {
    try {
      await f();
    } catch (e) {
      controls.toast(String(e));
    }
  };
  return (
    <div className="vCols">
      <section className="panel">
        <h2>Windows & performance</h2>
        <Switch {...{ s, change }} k="tray" label="Close to system tray" />
        <p>Click the tray icon to reopen. Right-click it to quit.</p>
        <Switch
          {...{ s, change }}
          k="eco"
          initial
          label="Reduce dashboard refreshes while playing"
        />
        <Switch {...{ s, change }} k="pad" label="Controller navigation" />
        <p>
          Use the D-pad to move, A to select, B to dismiss and Start or F11 for
          fullscreen. Text fields still need a keyboard.
        </p>
        <div className="line wrap">
          <button
            className="secondary"
            onClick={() => window.dispatchEvent(new Event("gt-full"))}
          >
            <Maximize2 />
            Fullscreen
          </button>
          <button
            className="secondary"
            onClick={() =>
              attempt(async () => set(await invoke("diagnostics")))
            }
          >
            Measure usage
          </button>
        </div>
        {sample && (
          <p>
            {sample[1].toFixed(2)}% CPU · {(sample[0] / 1048576).toFixed(1)} MiB
            RAM
          </p>
        )}
        <small>
          Native tracker process only. WebView processes are separate.
        </small>
      </section>
      <section className="panel catCard">
        <Kitty color={s.catColor} accessory={s.accessory} />
        <h2>Desktop companion</h2>
        <label>Accessory <select value={s.accessory||"Star"} onChange={e=>change("accessory",e.target.value)}>{["Star","Bow","Moon","None"].map(k=><option key={k}>{k}</option>)}</select></label>
        <p>Drag the cat to move it. Select its name to reopen GameTime.</p>
        <div className="line wrap">
          <input
            aria-label="Cat name"
            maxLength={14}
            value={s.catName ?? "Mochi"}
            onChange={(e) => change("catName", e.target.value)}
          />
          <input
            aria-label="Cat color"
            type="color"
            value={s.catColor || "#ff9dd3"}
            onChange={(e) => change("catColor", e.target.value)}
          />
        </div>
        <div className="line wrap">
          <button
            className="primary"
            onClick={() => attempt(() => desktop("pet"))}
          >
            Show companion
          </button>
          <button onClick={() => attempt(() => desktop("pet", false))}>
            Hide
          </button>
        </div>
      </section>
    </div>
  );
}
function Passport({ games, controls, refresh }) {
  const [search, query] = useState(""),
    [filter, pick] = useState(""),
    [chosen, select] = useState(""),
    [limit, more] = useState(30);
  const all = games.filter(
    (g) =>
      (!filter || stateOf(g) === filter) &&
      (g.title+" "+displayTitle(g)).toLowerCase().includes(search.toLowerCase()),
  );
  const g = games.find((g) => g.title === chosen);

  function save(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)),
      key = "game:" + g.title;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...JSON.parse(localStorage.getItem(key) || "{}"),
          ...v,
          goal: Number(v.goal),
          done: v.shelf === "Completed",
        }),
      );
      refresh();
      select("");
      controls.toast("Collection updated.");
    } catch (e) {
      controls.toast(String(e));
    }
  }
  if (g)
    return (
      <form className="panel passport" onSubmit={save}>
        <button type="button" onClick={() => select("")}>
          ← All games
        </button>
        <div className="line wrap">
          <Art game={g} />
          <div>
            <h2>{displayTitle(g)}</h2>
            <p>
              {playtime(g.elapsed)} · {g.sessions.length} sessions · {g.deaths}{" "}
              deaths
            </p>
          </div>
        </div>
        <div className="cpForm">
          <label>
            Status
            <select name="shelf" defaultValue={stateOf(g)}>
              {states.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Genre
            <select name="genre" defaultValue={genreOf(g)}>
              {["Unassigned", ...genres].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Rating
            <select name="rating" defaultValue={g.rating || ""}>
              <option value="">Unrated</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Target hours
            <input
              type="number"
              min="0"
              max="100000"
              step="0.1"
              name="goal"
              defaultValue={g.goal || 0}
            />
          </label>
        </div>
        <label>
          Personal notes
          <textarea name="journal" maxLength={800} defaultValue={g.journal} />
        </label>
        <button className="primary">Save entry</button>
      </form>
    );
  return (
    <>
      <div className="line wrap">
        <input
          type="search"
          placeholder="Search passport"
          value={search}
          onChange={(e) => query(e.target.value)}
        />
        <select
          aria-label="Completion status"
          value={filter}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All statuses</option>
          {states.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <small>{all.length} games including archived titles</small>
      </div>
      <div className="vCols">
        {all.slice(0, limit).map((x) => (
          <button
            className="panel vGame"
            key={x.title}
            onClick={() => select(x.title)}
          >
            <Art game={x} />
            <div>
              <small>
                {stateOf(x)} {x.archived ? " · Archived" : ""}
              </small>
              <h3>{displayTitle(x)}</h3>
              <p>
                {genreOf(x)} · {playtime(x.elapsed)}
              </p>
              <progress
                max="1"
                value={
                  x.done
                    ? 1
                    : x.goal
                      ? Math.min(1, x.elapsed / 3600 / x.goal)
                      : 0
                }
              />
              <small>
                {x.rating ? "★ " + x.rating + "/5 · " : ""}
                {x.done
                  ? "Completed"
                  : x.goal
                    ? x.goal + "h goal"
                    : "No target"}
              </small>
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
      {limit < all.length && (
        <button onClick={() => more(limit + 30)}>Show more</button>
      )}
    </>
  );
}
function Memories({ games, now }) {
  const [year, pick] = useState(""),
    [limit, more] = useState(24);
  const records = memories(games, now);
  const years = [
    ...new Set(
      records.map((r) => String(new Date(r.time * 1000).getFullYear())),
    ),
  ];
  const visible = records.filter(
    (r) => !year || String(new Date(r.time * 1000).getFullYear()) === year,
  );
  return (
    <section className="panel">
      <div className="line wrap">
        <h2>Gaming timeline</h2>
        <div className="spacer" />
        <select
          aria-label="Timeline year"
          value={year}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">All years</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      {!visible.length && <p>Your first recorded session will appear here.</p>}
      {visible.slice(0, limit).map(({ g, time, kind, seconds }, i) => (
        <div className="cpRow" key={i}>
          <Art game={g} />
          <div>
            <small>{kind}</small>
            <h3>{displayTitle(g)}</h3>
          </div>
          <div className="spacer" />
          {seconds && <b>{playtime(seconds)}</b>}
          <small>{formatDate(time)}</small>
        </div>
      ))}
      {limit < visible.length && (
        <button onClick={() => more(limit + 24)}>Show more</button>
      )}
    </section>
  );
}
function Profile({ games, s, now, change, go, pick }) {
  const [edit, toggle] = useState(false);
  const model = identity(games);
  const { earned, total } = milestoneSummary(achievements(games).milestones);
  const date = new Date(now * 1000);
  const [a, b] = period(date.getFullYear(), date.getMonth() + 1);
  const data = summarize(games, a, b, now);
  const top = data.rank[0]?.game;
  return (
    <>
      <section className="panel vHero">

        <div className="vEmblem">
          <Kitty color={s.catColor} />

        </div>
        <div className="vName">
          <small>
            {model.rank} · {model.style}
          </small>
          {edit ? (
            <input
              aria-label="Player name"
              maxLength={28}
              value={s.player ?? "Player One"}
              onChange={(e) => change("player", e.target.value)}
            />
          ) : (
            <h2>{s.player || "Player One"}</h2>
          )}
          <b className="levelLabel">LV {model.level}</b>
          <progress value={model.xp % 500} max={500} />
          <div className="line wrap">
            <b>{model.xp.toLocaleString()} XP</b>
            <div className="spacer" />
            <span>
              {500 - (model.xp % 500)} to level {model.level + 1}
            </span>
          </div>
        </div>
        <button onClick={() => toggle(!edit)}>
          <Pencil size={16}/> {edit ? "Done" : "Edit profile"}
        </button>
      </section>
      {edit && (
        <section className="panel">
          <h3>Dashboard widgets</h3>
          {["Stats", "DNA", "Awards", "Monthly"].map((k) => (
            <Switch
              key={k}
              s={s}
              change={change}
              k={"widget" + k}
              initial
              label={k}
            />
          ))}
          <p>
            Earn 10 XP per hour, 50 per game played and 100 per completion.
            Every 500 XP adds a level.
          </p>
        </section>
      )}
      {s.widgetStats !== false && (
        <div className="cpMetrics">
          {[
            ["Games played", model.played, Gamepad2],
            ["Completed", model.finished, CircleCheck],
            ["Sessions", model.sessions, Layers],
            ["Average session", playtime(model.average), Clock3],
           ].map(([t, v, Icon]) => (
            <div key={t}>
              <Icon size={32} strokeWidth={1.5}/>
              <small>{t}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="vCols">
        {s.widgetDNA !== false && (
          <section className="panel">
            <h2>
              <Sparkles /> Gaming DNA
            </h2>
            <p>{model.style} · based on your session start times</p>
            {model.genres.slice(0, 5).map(([genre, n]) => (
              <div className="dna" key={genre}>
                <div className="line">
                  <b>{genre}</b>
                  <div className="spacer" />
                  {playtime(n * 3600)}
                </div>
                <progress max={model.genres[0][1]} value={n} />
              </div>
            ))}
            <button onClick={() => pick("Collection")}>
              Edit genres in Collection <ChevronRight />
            </button>
          </section>
        )}
        {s.widgetAwards !== false && (
          <section className="panel">
            <h2>
              <Trophy /> Trophy case
            </h2>
            <p>
              {earned.length} of {total} milestones unlocked
            </p>
            {earned.slice(0, 4).map((l, i) => (
              <div key={i} className="cpRow">
                <Medal />
                <b>{l.title}</b>
                <div className="spacer" />
                {l.goal}
                {l.unit}
              </div>
            ))}
            <button onClick={() => go("Achievements")}>
              View achievements <ChevronRight />
            </button>
          </section>
        )}
      </div>
      {s.widgetMonthly !== false && (
        <section className="panel cpRow">
          {top && <Art game={top} />}
          <div>
            <small>This month · {data.days.size} active days</small>
            <h3>{top && displayTitle(top) || "Start a game to see your highlights"}</h3>
          </div>
          <div className="spacer" />
          <b>{playtime(data.total)}</b>
          <button onClick={() => go("Wrapped")}>
            Open Wrapped <ChevronRight />
          </button>
        </section>
      )}
    </>
  );
}
export function PlayerHub(props) {
  const [tab, pick] = useState("Profile");
  const View = {
    Profile,
    Collection: Passport,
    Memories,
    Desktop,
    Backups: Backup,
  }[tab];
  return (
    <div className="companion vHub" data-tab={tab}>
      <div className="line wrap vTabs">
        {tabs.map(([t, I]) => (
          <button key={t} aria-pressed={t === tab} onClick={() => pick(t)}>
            <I size={16} />
            {t}
          </button>
        ))}
      </div>
      <View {...props} pick={pick} />
    </div>
  );
}
export function useCoverTone(game, enabled) {
  const [tone, set] = useState(null);
  const url = game?.cover;
  useEffect(() => {
    if (!enabled || !url || !url.startsWith("data:image/")) return;
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 16;
        const c = canvas.getContext("2d");
        c.drawImage(img, 0, 0, 16, 16);
        const px = c.getImageData(0, 0, 16, 16).data;
        let sum = [0, 0, 0],
          n = 0;
        for (let i = 0; i < px.length; i += 4) {
          const rgb = px.subarray(i, i + 3),
            w = Math.max(...rgb) - Math.min(...rgb);
          if (px[i + 3] < 150 || w < 20) continue;
          sum = sum.map((v, j) => v + rgb[j] * w);
          n += w;
        }
        if (n)
          set({
            url,
            color:
              "#" +
              sum
                .map((v) =>
                  Math.round((v / n) * 0.65 + 89)
                    .toString(16)
                    .padStart(2, "0"),
                )
                .join(""),
          });
      } catch {}
    };
    img.src = url;
    return () => {
      img.onload = null;
    };
  }, [enabled, url]);
  return enabled && tone?.url === url ? tone?.color : null;
}
