import { hidden, coverWidth } from "./display";
import { Art } from "./library";
import { resizePhoto } from "./pages";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Skull,
  X,
  Minus,
  Plus,
  PanelsTopLeft,
  Dices,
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
export function Counter({ games, overlay = false, showControls }) {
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
      if (document.hidden || (!overlay && !showControls)) return;
      update();
      if (!overlay) hud("status");
    }, 750);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", sync);
    };
  }, [overlay, showControls]);
  useEffect(() => {
    if (!overlay && pin && !games.some((g) => g.title === pin)) {
      select("");
      update(0, "");
    }
  }, [games, pin, overlay]);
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
  if (!showControls) return null;
  return (
    <div className="flow">
      <div className="panel">
        <h2>Death counter</h2>
        <p>
          Auto selects a single running game. Pick a title to pin the counter
          for this session.
        </p>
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
        </div>
      </div>
      <div className="panel">
        <h2>Global hotkeys</h2>
        <p>
          Use the selected modifiers with F9 to add a death or F10 to undo one.
        </p>
        <select
          title="Global hotkeys · F9 adds, F10 subtracts"
          value={pair}
          onChange={(e) => preset(e.target.value)}
        >
          <option value="ctrl">Ctrl + Shift + F9 / F10</option>
          <option value="alt">Alt + Shift + F9 / F10</option>
          <option value="off">Hotkeys off</option>
        </select>
      </div>
      <div className="panel">
        <h2>Always-on-top overlay</h2>
        <p>
          Drag the translucent counter to position it. Use windowed or
          borderless mode for the best visibility.
        </p>
        <button
          className="primary"
          onClick={() => hud(visible ? "hide" : "show")}
        >
          <PanelsTopLeft size={17} />
          {visible ? "Hide" : "Show"} overlay
        </button>
      </div>
      {(error || warning) && <p role="alert">{error || warning}</p>}
    </div>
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
              JSON.stringify({
                ...JSON.parse(
                  localStorage.getItem("game:" + game.title) || "{}",
                ),
                goal: Number(goal),
                cover,
                done,
                shelf: done
                  ? "Completed"
                  : game.shelf === "Completed"
                    ? "Playing"
                    : game.shelf,
              }),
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
        <div className="line artEdit">
          <Art game={{ ...game, cover }} />
          <div>
            <h3>Cover image</h3>
            <label className="secondary upload">
              Choose local image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files[0];
                  if (f)
                    try {
                      pick(
                        await resizePhoto(f, coverWidth(), coverWidth() * 1.5),
                      );
                    } catch {
                      notify("Choose a valid image");
                    }
                }}
              />
            </label>
          </div>
        </div>
        {!game.app && (
          <>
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
              {hidden() ? "•••" : (game.elapsed / 3600).toFixed(1)} h logged ·{" "}
              {game.deaths || 0} deaths · Edit the estimate after lookup. This
              measures time, not story completion.
            </p>
          </>
        )}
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
            <Art game={g} />
            <h2>{g.title}</h2>
            <p>{hidden() ? "Suggested for this session" : g.why}</p>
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
