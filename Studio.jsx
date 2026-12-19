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
];
function preset(i) {
  return {
    style: i,
    font: i === 4 ? "Consolas" : "Nunito",
    size: 16,
    opacity: [78, 92, 96, 58, 94][i],
    color: ["#ffdc81", "#ff98da", "#6936a1", "#aefaff", "#73f8cc"][i],
    order: fields,
    widgets: [
      [1, 3],
      [0, 1, 3, 4, 6],
      [0, 1, 2, 3, 6],
      [0, 1, 3, 4],
      [0, 1, 3, 5, 7, 8],
    ][i].map((n) => fields[n]),
  };
}
function profile(title) {
  const p = (
    JSON.parse(
      localStorage.getItem("hud:" + title) ||
        localStorage.getItem("hud:") ||
        "null",
    ) || preset(1)
  );
  return {...p,order:[...new Set([...p.order,...fields])]};
}
function Card({ p, name, n, session, total, drag }) {
  const [meter, set] = useState(null);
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
  return (
    <div
      className={"uHud h" + p.style}
      style={{
        fontFamily: p.font + ", sans-serif",
        fontSize: p.size,
        "--tint": p.color,
        "--alpha": p.opacity + "%",
      }}
      onMouseDown={(e) => {
        if (!e.button && !p.lock) drag?.();
      }}
    >
      {p.order
        .filter((k) => p.widgets.includes(k))
        .map((k) => (
          <span key={k} title={k}>
            {values[k]}
          </span>
        ))}
    </div>
  );
}
export function Studio({ overlay, hud, games = [], ...data }) {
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
  useEffect(() => {
    if (overlay) hud(native.pass ? "pass" : "interactive");
  }, [overlay, native.pass]);
  if (overlay) return <Card {...data} p={native} drag={() => hud("drag")} />;
  function patch(entry) {
    set({ ...p, ...entry });
    msg("");
  }
  function save() {
    try {
      localStorage.setItem("hud:" + title, JSON.stringify(p));
      msg("Saved · " + (title || "Default"));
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
        <Card {...data} name={title || data.name} p={p} />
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
        Drag widget labels to reorder. Drag the visible overlay to reposition
        it.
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
        {Object.entries({ lock: "Lock position", pass: "Click through" }).map(
          ([k, label]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!p[k]}
                onChange={(e) => patch({ [k]: e.target.checked })}
              />
              {label}
            </label>
          ),
        )}
        <button className="primary" disabled={!p.widgets.length} onClick={save}>
          Save profile
        </button>
        {message}
      </div>
    </section>
  );
}
