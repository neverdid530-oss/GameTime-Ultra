import { GameImage } from "./GameImage";
import { displayTitle, savedTitle } from "./titles.js";
import {nextEvent} from "./planner";
import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { fonts, hours } from "./ultimate.js";
import { Cat, Skull, Timer } from "lucide-react";
const styles = [
  "Minimal",
  "Neko Midnight",
  "Neko Cloud",
  "Glass",
  "Performance",
  "Game Card",
];
const fields = [
  "Title",
  "Session",
  "Total",
  "Deaths",
  "Clock",
  "CPU / RAM",
  "Mascot",
  "GPU",
  "FPS",
  "Schedule",
  "Today",
];
function preset(i) {
  return {
    style: i,
    artwork: i === 5,
    format: "Cover",
    imageSize: 74,
    font: i === 4 ? "Consolas" : "Nunito",
    size: 16,
    opacity: [78, 92, 96, 58, 94, 88][i],
    color: ["#ffdc81", "#ff98da", "#6936a1", "#aefaff", "#73f8cc", "#dbadff"][i],
    order: fields,
    widgets: [
      [1, 3],
      [0, 1, 3, 4, 6],
      [0, 1, 2, 3, 6],
      [0, 1, 3, 4],
      [0, 1, 3, 5, 7, 8],
      [0, 1, 3, 10],
    ][i].map((n) => fields[n]),
  };
}
function profile(title) {
  const p = (
    JSON.parse(
      localStorage.getItem("hud:" + title) ||
        localStorage.getItem("hud:") ||
        "null",
    ) || preset(5)
  );
  return {...p,order:[...new Set([...p.order,...fields])]};
}
function Card({ p, name, n, session, total, today, live, drag }) {
  const [meter, set] = useState(null);
  const card = React.useRef(null);
  const native = !!drag;
  React.useLayoutEffect(() => {
    if (!native) return;
    const node = card.current;
    let last = "";
    const fit = () => {
      const box = node.getBoundingClientRect();
      const width = Math.ceil(box.width), height = Math.ceil(box.height);
      const key = width + "x" + height;
      if (!width || !height || key === last) return;
      last = key;
      invoke("fit_overlay", {width,height}).catch(() => { last = ""; });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(node, {box:"border-box"});
    fit();
    return () => observer.disconnect();
  }, [native]);
  const stats = p.widgets.some((x) => ["GPU", "FPS", "CPU / RAM"].includes(x));
  useEffect(() => {
    if (!stats) return;
    const sample = () => {
      if (!document.hidden)
        invoke("usage")
          .then(set)
          .catch(() => set(null));
    };
    sample();
    const id = setInterval(sample, 2000);
    return () => clearInterval(id);
  }, [stats]);
  const task=p.widgets.includes("Schedule")?nextEvent(JSON.parse(localStorage.getItem("aurora.planner")||"[]"),Date.now()):null
  const values = {
    Schedule: task ? task.start+" · "+task.title : "Nothing scheduled",
    Title: savedTitle(name) || "Waiting for game",
    Session: (
      <>
        <Timer size={16} />
        {hours(session)} {session % 60}s
      </>
    ),
    Today: "Today · " + hours(today),
    Total: "Σ " + hours(total),
    Deaths: (
      <>
        <Skull size={16} />
        {n}
      </>
    ),
    Clock: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    "CPU / RAM": meter
      ? "CPU " +
        Math.round(meter[0]) +
        "%　RAM " +
        (meter[1] / 2 ** 30).toFixed(1) +
        " GB"
      : "Sampling…",
    GPU: meter?.[2] == null ? "GPU —" : "GPU " + meter[2] + "%",
    FPS: meter?.[3] == null ? "FPS —" : Math.round(meter[3]) + " FPS",
    Mascot: <Cat size={23} />,
  };
  // Separate full-width labels so their width isn't added to the timer's width.
  const rows = [];
  for (const key of p.order.filter(k => p.widgets.includes(k))) {
    const solo = key === "Title" || key === "Today" || key === "Schedule";
    if (solo || !rows.length || rows.at(-1).solo) rows.push({solo,keys:[]});
    rows.at(-1).keys.push(key);
  }
  return (
    <div ref={card} data-floating={native}
      className={"uHud h" + p.style + (p.artwork ? " withImage" : "")}
      style={{
        fontFamily: p.font + ", sans-serif",
        fontSize: p.size,
        "--tint": p.color,
        "--alpha": p.opacity + "%",
      }}
      onMouseDown={(e) => {
        if (e.button===0) drag?.();
      }}
    >
      {p.artwork && <GameImage key={name} name={name} format={p.format||"Cover"} size={p.imageSize||74}/>}
      <div className="hudValues" data-live={live}>
        {rows.map(({keys}) => (
          <div className="hudLine" key={keys[0]}>
            {keys.map(k => <span key={k} title={k}>{values[k]}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}
export function Studio({ overlay, hud, games = [], input, applying, updateInput, inputError, ...data }) {
  const [title, choose] = useState(""),
    [p, set] = useState(() => profile("")),
    [message, msg] = useState("");
  const [native, sync] = useState(() => profile(data.name));
  useEffect(() => {
    if (!overlay) return;
    const refresh = () => sync(profile(data.name));
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [overlay, data.name]);
  if (overlay) return <Card {...data} p={native} drag={() => hud("drag")} />;
  const sample = games.find(g=>g.title===title) || games.find(g=>g.title===data.name) || games[0];
  const preview = sample && sample.title!==data.name ? {
    name:sample.title, n:sample.deaths||0, session:sample.active_seconds||0,
    total:sample.elapsed, live:sample.live,
    today:sample.sessions.reduce((sum,[a,b])=>sum+Math.max(0,b-Math.max(a,new Date().setHours(0,0,0,0)/1000)),0)
  } : data;
  function patch(entry) {
    set({ ...p, ...entry });
    msg("");
  }
  function save() {
    try {
      const {lock,pass,...style}=p;
      localStorage.setItem("hud:" + title, JSON.stringify(style));
      msg("Saved · " + (savedTitle(title) || "Default"));
    } catch {
      msg("Storage full");
    }
  }
  return (
    <section className="panel flow studioPanel">
      <div className="line wrap">
        <h2>Overlay Studio</h2>
        <div className="spacer" />
        <select
          aria-label="Overlay profile"
          value={title}
          onChange={(e) => {
            choose(e.target.value);
            set(profile(e.target.value));
            msg("");
          }}
        >
          <option value="">Default profile</option>
          {games.map((g) => (
            <option key={g.title} value={g.title}>{displayTitle(g)}</option>
          ))}
        </select>
      </div>
      <div className="hudScene">
        <Card {...preview} p={p} />
      </div>
      <div className="line wrap">
        {styles.map((label, i) => (
          <button
            key={label}
            aria-pressed={i === p.style}
            onClick={() => patch(preset(i))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="line wrap">
        <label><input type="checkbox" checked={!!p.artwork} onChange={e=>patch({artwork:e.target.checked})}/> Game image</label>
        {p.artwork && <>
          <select aria-label="Game image format" value={p.format||"Cover"} onChange={e=>patch({format:e.target.value})}>
            <option>Cover</option><option>Icon</option>
          </select>
          <label>Image width · {p.imageSize||74}px <input type="range" min="36" max="84" value={p.imageSize||74} onChange={e=>patch({imageSize:+e.target.value})}/></label>
          <small>Uses library artwork, then the executable icon when available.</small>
        </>}
      </div>
      <div className="line wrap">
        {p.order.map((k, i) => (
          <label
            key={k}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const key = e.dataTransfer.getData("text/plain");
              if (!fields.includes(key)) return;
              const order = p.order.filter((x) => x !== key);
              order.splice(i, 0, key);
              patch({ order });
            }}
          >
            <input
              type="checkbox"
              checked={p.widgets.includes(k)}
              onChange={(e) =>
                patch({
                  widgets: e.target.checked
                    ? [...p.widgets, k]
                    : p.widgets.filter((x) => x !== k),
                })
              }
            />
            {k}
          </label>
        ))}
      </div>
      {(p.widgets.includes("FPS") || p.widgets.includes("GPU")) && (
        <div className="flow">
          <small>
            GPU reads the first NVIDIA adapter. FPS needs a live single-game
            PresentMon CSV. A dash means no fresh data.
          </small>
          <div className="line wrap">
            {[false, true].map((clear) => (
              <button
                key={String(clear)}
                onClick={() =>
                  invoke("capture", { clear })
                    .then((on) =>
                      msg(
                        on
                          ? "PresentMon file linked for this run"
                          : "No capture linked",
                      ),
                    )
                    .catch((e) => msg(String(e)))
                }
              >
                {clear ? "Disconnect CSV" : "Link PresentMon CSV"}
              </button>
            ))}
          </div>
        </div>
      )}
      <small>
        Drag widget labels to reorder them. Save profile applies your layout and appearance.
      </small>
      <div className="line wrap">
        <select
          value={p.font}
          aria-label="Overlay font"
          onChange={(e) => patch({ font: e.target.value })}
        >
          {fonts.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <input
          type="color"
          aria-label="Overlay accent"
          value={p.color}
          onChange={(e) => patch({ color: e.target.value })}
        />
        {["size", "opacity"].map((k) => (
          <label key={k}>
            {k} · {p[k]}{" "}
            <input
              type="range"
              min={k === "size" ? 12 : 20}
              max={k === "size" ? 22 : 100}
              value={p[k]}
              onChange={(e) => patch({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="line wrap">
        <button className="primary" disabled={!p.widgets.length} onClick={save}>
          Save profile
        </button>
        {message}
      </div>
      <h3>Overlay controls</h3>
      <div className="line wrap">
        {Object.entries({ lock: "Lock position", pass: "Click through" }).map(
          ([k, label]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={input[k]}
                disabled={applying}
                onChange={(e) => updateInput({ ...input, [k]: e.target.checked })}
              />
              {label}
            </label>
          ),
        )}
      </div>
      <small role="status">
        {applying ? "Applying controls…" : input.pass ? "Clicks go to the game underneath." :
          input.lock ? "Position locked. Enable Click through to pass clicks to the game." :
          "Drag the overlay to move it."} Changes apply immediately to all profiles.
      </small>
      {inputError && <p role="alert">{inputError}</p>}
    </section>
  );
}
