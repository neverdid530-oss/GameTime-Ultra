import {readInput, applyInput} from "./overlay-input";
import { displayTitle, savedTitle } from "./titles.js";
import { Studio } from "./Studio";
import { About } from "./Ultimate.jsx";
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
  const [[name, n, warning, live, session = 0, total = 0, today = 0], set] = useState([
      "",
      0,
    ]),
    [pair, preset] = useState(localStorage.pair || "ctrl"),
    [pin, select] = useState(""),
    [visible, show] = useState(false),
    [error, fail] = useState("");
  const [input, setInput] = useState(()=>readInput(localStorage));
  const [applying, setApplying] = useState(!overlay);
  const [inputError, setInputError] = useState("");
  async function updateInput(next, restore=false) {
    setApplying(true);
    setInputError("");
    try {
      const result = await applyInput(localStorage, invoke, next, restore);
      setInput(result);
      if (result.unsaved) setInputError("Applied for this session only. Settings storage is full.");
    } catch(e) {
      setInputError("Could not apply overlay controls. " + String(e));
    } finally { setApplying(false); }
  }
  useEffect(()=>{
    if (!overlay) updateInput(input,true);
  },[overlay]);
  const [automatic, auto] = useState(localStorage.autoHud === "true");
  useEffect(() => {
    if (!overlay)
      invoke("hud", { action: automatic ? "auto" : "manual" }).catch((e) =>
        fail(String(e)),
      );
  }, [automatic]);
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
  const studio = (
    <Studio {...{ overlay, hud, games, name, n, session, total, today, live, input, applying, updateInput, inputError }} />
  );
  if (overlay) return studio;
  if (!showControls) return null;
  return (
    <div className="flow">
      {studio}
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
              Auto · {pin ? "running game" : savedTitle(name) || "waiting"}
            </option>
            {games.map((g) => (
              <option key={g.title} value={g.title}>{displayTitle(g)}</option>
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
        <p>Choose a preset or record two shortcuts with Ctrl or Alt.</p>
        <select
          title="Global hotkeys · F9 adds, F10 subtracts"
          value={pair}
          onChange={(e) => preset(e.target.value)}
        >
          <option value="ctrl">Ctrl + Shift + F9 / F10</option>
          <option value="alt">Alt + Shift + F9 / F10</option>
          {pair.startsWith("custom:") && <option value={pair}>Custom</option>}
          <option value="off">Hotkeys off</option>
        </select>
        <div className="line wrap">
          {pair !== "off" &&
            [0, 1].map((i) => {
              const keys = pair.startsWith("custom:")
                ? pair.slice(7).split("|")
                : ["F9", "F10"].map(
                    (k) => (pair === "alt" ? "Alt" : "Control") + "+Shift+" + k,
                  );
              return (
                <label key={i}>
                  {i ? "Undo" : "Add"}{" "}
                  <input
                    readOnly
                    value={keys[i]}
                    onKeyDown={(e) => {
                      if (
                        !(e.ctrlKey || e.altKey) ||
                        !/^([a-z0-9]|F([1-9]|1[0-2]))$/i.test(e.key)
                      )
                        return;
                      e.preventDefault();
                      keys[i] = [
                        e.ctrlKey && "Control",
                        e.altKey && "Alt",
                        e.shiftKey && "Shift",
                        e.key.toUpperCase(),
                      ]
                        .filter(Boolean)
                        .join("+");
                      if (keys[0] !== keys[1])
                        preset("custom:" + keys.join("|"));
                    }}
                  />
                </label>
              );
            })}
        </div>
      </div>
      <div className="panel">
        <h2>Always-on-top overlay</h2>
        <label>
          <input
            type="checkbox"
            checked={automatic}
            onChange={(e) => {
              localStorage.autoHud = String(e.target.checked);
              auto(e.target.checked);
            }}
          />{" "}
          Follow the active game automatically
        </label>
        <p>
          Turn off both Lock position and Click through to drag the overlay. Use windowed or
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
export function Details({ game, close, controls }) {
  const [tab, choose] = useState(game.app ? "Artwork" : "General"),
    [collection, setCollection] = useState(game.collection || ""),
    [info, setInfo] = useState(game.info),
    [goal, hours] = useState(game.goal || ""),
    [done, finish] = useState(!!game.done),
    [cover, pick] = useState(game.cover || ""),
    [msg, notify] = useState("");
  return (
    <aside>
      <form
        className="details ultimateDetails flow"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            localStorage.setItem(
              "game:" + game.title,
              JSON.stringify({
                ...JSON.parse(
                  localStorage.getItem("game:" + game.title) || "{}",
                ),
                info,
                collection: collection.trim(),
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
        <div className="cinema">
          {game.banner ? (
            <img src={game.banner} alt="" />
          ) : (
            <Art game={{ ...game, cover }} />
          )}
          <article>
            <small>✦ GAME DETAILS</small>
            <h1>{displayTitle(game)}</h1>
            <button type="button" onClick={close}>
              Close
            </button>
          </article>
        </div>
        <div className="line wrap">
          {(game.app
            ? ["Artwork", "Files"]
            : [
                "General",
                "How long to beat",
                "Screenshots",
                "Files",
                "Counters",
                "Artwork",
              ]
          ).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tab === k}
              onClick={() => choose(k)}
            >
              {k}
            </button>
          ))}
        </div>
        {tab === "General" && (
          <label>
            Custom shelf{" "}
            <input
              placeholder="e.g. Weekend games"
              value={collection}
              maxLength={56}
              onChange={(e) => setCollection(e.target.value)}
            />
          </label>
        )}
        <About
          {...{
            game,
            controls,

            info,
            setInfo,
            tab,
          }}
        />
        {tab === "Artwork" && (
          <>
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
                            await resizePhoto(
                              f,
                              coverWidth(),
                              coverWidth() * 1.5,
                            ),
                          );
                        } catch {
                          notify("Choose a valid image");
                        }
                    }}
                  />
                </label>
              </div>
            </div>
            <button type="button" onClick={() => controls.grid(game)}>
              Browse SteamGridDB
            </button>
            {cover && (
              <button type="button" onClick={() => pick("")}>
                Remove cover
              </button>
            )}
          </>
        )}
        {tab === "How long to beat" && goal > 0 && !hidden() && (
          <progress
            style={{ width: "100%" }}
            value={game.elapsed}
            max={goal * 3600}
          />
        )}
        {tab === "How long to beat" && (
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
            <h2>{displayTitle(g)}</h2>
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
