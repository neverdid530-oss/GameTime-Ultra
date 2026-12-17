import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Skull,
  X,
  Minus,
  Plus,
  PanelsTopLeft,
  Dices,
  Palette,
  ExternalLink,
} from "lucide-react";
import { recommend } from "./stats";
const defaults = {
  "Elden Ring": 58.2,
  "Cyberpunk 2077": 24.7,
  "Red Dead Redemption 2": 50.2,
};
export function enrich(g) {
  const meta = JSON.parse(localStorage.getItem("game:" + g.title) || "{}");
  return {
    ...g,
    goal: Object.hasOwn(defaults, g.title) ? defaults[g.title] : 0,
    ...meta,
    elapsed: g.sessions.reduce((s, [a, b]) => s + b - a, 0),
  };
}
export function Counter({ games, overlay = false }) {
  const [[name, n, warning, live], set] = useState(["", 0]),
    [pair, preset] = useState(localStorage.pair || "ctrl"),
    [pin, select] = useState(""),
    [visible, show] = useState(false),
    [error, fail] = useState("");
  const update = (delta = 0, pin = null) =>
    invoke("counter", { delta, pin })
      .then(set)
      .catch((e) => fail(String(e)));
  const hud = (action) =>
    invoke("hud", { action })
      .then(show)
      .catch((e) => fail(String(e)));
  useEffect(() => {
    if (!overlay) {
      fail("");
      localStorage.pair = pair;
      invoke("keys", { pair }).catch((e) => fail(String(e)));
    }
  }, [pair]);
  useEffect(() => {
    update();
    const sync = () => {
      if (overlay) preset(localStorage.pair || "ctrl");
    };
    window.addEventListener("storage", sync);
    const id = setInterval(() => {
      update();
      if (!overlay) hud("status");
    }, 750);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", sync);
    };
  }, []);
  if (overlay)
    return (
      <div
        className="hud"
        onMouseDown={(e) => {
          if (e.button === 0) hud("drag");
        }}
      >
        <Skull />
        <div className="name">
          <strong>{name || "Waiting for game"}</strong>
          <sub>
            {live ? "LIVE" : "DEATHS"} ·{" "}
            {pair === "off"
              ? "Manual"
              : (pair === "alt" ? "Alt" : "Ctrl") + " + Shift + F9 / F10"}
          </sub>
        </div>
        <b>{n}</b>
        <button
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => hud("hide")}
        >
          <X size={16} />
        </button>
      </div>
    );
  return (
    <>
      <div className="counter line">
        <Skull size={20} />
        <strong>Deaths</strong>
        <select
          title="Counter target"
          value={pin}
          onChange={(e) => {
            select(e.target.value);
            update(0, e.target.value);
          }}
        >
          <option value="">
            Auto · {pin ? "running game" : name || "waiting"}
          </option>
          {games.map((g) => (
            <option key={g.title}>{g.title}</option>
          ))}
        </select>
        <button
          disabled={!name}
          aria-label="Undo death"
          onClick={() => update(-1)}
        >
          <Minus size={16} />
        </button>
        <strong>{n}</strong>
        <button
          disabled={!name}
          aria-label="Add death"
          onClick={() => update(1)}
        >
          <Plus size={16} />
        </button>
        <div className="spacer" />
        <select
          title="Global hotkeys · F9 adds, F10 subtracts"
          value={pair}
          onChange={(e) => preset(e.target.value)}
        >
          <option value="ctrl">Ctrl + Shift + F9 / F10</option>
          <option value="alt">Alt + Shift + F9 / F10</option>
          <option value="off">Hotkeys off</option>
        </select>
        <button onClick={() => hud(visible ? "hide" : "show")}>
          <PanelsTopLeft size={17} />
          {visible ? "Hide" : "Show"} overlay
        </button>
      </div>
      {(error || warning) && <p role="alert">{error || warning}</p>}
    </>
  );
}
export function Details({ game, close, api, setApi }) {
  const [term, query] = useState(game.title),
    [goal, hours] = useState(game.goal || ""),
    [done, finish] = useState(!!game.done),
    [cover, pick] = useState(game.cover || ""),
    [result, set] = useState([]),
    [busy, wait] = useState(false),
    [msg, notify] = useState("");
  async function search() {
    wait(true);
    notify("");
    try {
      set(await invoke("artwork", { title: term, key: api }));
    } catch (e) {
      notify(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <aside>
      <form
        className="details"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            localStorage.setItem(
              "game:" + game.title,
              JSON.stringify({ goal: Number(goal), cover, done }),
            );
            close();
          } catch (e) {
            notify(String(e));
          }
        }}
      >
        <div className="line">
          <h2>{game.title}</h2>
          <div className="spacer" />
          <button type="button" onClick={close}>
            <X />
          </button>
        </div>
        <div className="line">
          <h3>HowLongToBeat</h3>
          <button
            type="button"
            onClick={() =>
              invoke("lookup", { title: game.title }).catch((e) =>
                notify(String(e)),
              )
            }
          >
            Look up <ExternalLink size={14} />
          </button>
        </div>
        <div className="line">
          <input
            type="number"
            min="0"
            max="99999"
            step="0.1"
            placeholder="Story hours"
            value={goal}
            onChange={(e) => hours(e.target.value)}
          />{" "}
          hours{" "}
          <label>
            <input
              type="checkbox"
              checked={done}
              onChange={(e) => finish(e.target.checked)}
            />
            Finished
          </label>
        </div>
        <p>
          {(game.elapsed / 3600).toFixed(1)} h logged · Edit the estimate after
          lookup. This measures time, not story completion.
        </p>
        <h3>SteamGridDB covers</h3>
        <input
          type="password"
          autoComplete="off"
          value={api}
          placeholder="API key · kept in memory until exit"
          onChange={(e) => setApi(e.target.value)}
        />
        <div className="line">
          <input value={term} onChange={(e) => query(e.target.value)} />
          <button
            type="button"
            disabled={!api.trim() || !term.trim() || busy}
            onClick={search}
          >
            {busy ? "Searching…" : "Search"}
          </button>
        </div>
        {result[0] && <p>{result[0]} · Select a cover</p>}
        <div className="covers">
          {[...new Set([game.cover, ...(result[1] || [])])]
            .filter(Boolean)
            .map((url) => (
              <button
                type="button"
                key={url}
                aria-pressed={url === cover}
                onClick={() => pick(url)}
              >
                <img src={url} alt="Grid cover" />
              </button>
            ))}
        </div>
        {cover && (
          <button type="button" onClick={() => pick("")}>
            Remove cover
          </button>
        )}
        {msg && <p role="alert">{msg}</p>}
        <button className="primary">Save changes</button>
      </form>
    </aside>
  );
}
export function Picker({ games, close }) {
  const [minutes, budget] = useState(60),
    [index, next] = useState(0);
  const list = recommend(games, minutes),
    g = list[index % list.length];
  return (
    <aside>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          next(index + 1);
        }}
      >
        <div className="line">
          <h2>What to play</h2>
          <div className="spacer" />
          <button type="button" onClick={close}>
            <X />
          </button>
        </div>
        <nav>
          {[15, 30, 60, 120].map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={t === minutes}
              onClick={() => {
                budget(t);
                next(0);
              }}
            >
              {t}m
            </button>
          ))}
        </nav>
        {g ? (
          <div className="suggest">
            {g.cover && <img src={g.cover} />}
            <h2>{g.title}</h2>
            <p>{g.why}</p>
          </div>
        ) : (
          <p>No unfinished, inactive games available.</p>
        )}
        <button disabled={list.length < 2} className="primary">
          <Dices size={18} />
          Another pick
        </button>
      </form>
    </aside>
  );
}
export function Appearance({ accent, pick, background, setBg }) {
  const [open, toggle] = useState(false),
    [error, fail] = useState("");
  function save(value) {
    try {
      localStorage.background = value;
      setBg(value);
      fail("");
    } catch {
      fail("Storage full. Try a smaller image.");
    }
  }
  async function file(e) {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const img = await createImageBitmap(f),
        scale = Math.min(1, 1920 / img.width, 1080 / img.height),
        canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      save(canvas.toDataURL("image/jpeg", 0.8));
    } catch {
      fail("Choose a valid JPG, PNG or WebP.");
    }
  }
  return (
    <>
      <button onClick={() => toggle(true)}>
        <Palette size={18} /> Theme
      </button>
      {open && (
        <aside>
          <form onSubmit={(e) => e.preventDefault()}>
            <div className="line">
              <h2>Appearance</h2>
              <div className="spacer" />
              <button onClick={() => toggle(false)}>
                <X />
              </button>
            </div>
            <h3>Accent · {accent}</h3>
            <input
              type="color"
              value={accent}
              onChange={(e) => {
                localStorage.accent = e.target.value;
                pick(e.target.value);
              }}
            />
            <h3>Background image</h3>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={file}
            />
            {background && (
              <button onClick={() => save("")}>Clear background</button>
            )}
            <p>{error || "Changes save automatically on this device."}</p>
          </form>
        </aside>
      )}
    </>
  );
}
