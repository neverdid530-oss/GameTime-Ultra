import { Counter, Details, Appearance, Picker, enrich } from "./extras";
import { getCurrentWindow } from "@tauri-apps/api/window";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import {
  AudioLines,
  Plus,
  Search,
  Clock3,
  Gamepad2,
  Layers,
  FolderOpen,
  X,
  Activity,
} from "lucide-react";
import { ranges, start, stats } from "./stats";
import "./style.css";
const colors = [
  "#77efd1",
  "#af9aff",
  "#ffb074",
  "#8acaff",
  "#ffa2b7",
  "#eada83",
];
function duration(t) {
  return t < 60
    ? t + "s"
    : t < 3600
      ? Math.floor(t / 60) + "m " + (t % 60) + "s"
      : Math.floor(t / 3600) + "h " + Math.floor((t % 3600) / 60) + "m";
}
function App() {
  const [details, inspect] = useState(null),
    [api, setApi] = useState(""),
    [picker, suggest] = useState(false),
    [background, setBg] = useState(localStorage.background || "");
  const [games, setGames] = useState([]),
    [range, choose] = useState(1),
    [query, search] = useState(""),
    [title, edit] = useState(null),
    [error, fail] = useState(""),
    [scan, status] = useState("Connecting"),
    [accent, pick] = useState(localStorage.accent || colors[0]);
  async function load() {
    try {
      setGames(await invoke("dashboard"));
      status("Tracking enabled");
    } catch (e) {
      status("Tracking unavailable · " + String(e));
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, []);
  async function add(e) {
    e.preventDefault();
    try {
      await invoke("add_game", { title });
      edit(null);
      await load();
    } catch (e) {
      fail(String(e));
    }
  }
  const list = stats(games.map(enrich), start(range), Date.now() / 1000);
  const total = list.reduce((a, b) => a + b.time, 0),
    count = list.reduce((a, b) => a + b.count, 0);
  const rows = list.filter((g) =>
    (g.title + " " + g.exe).toLowerCase().includes(query.toLowerCase()),
  );
  function open(t) {
    fail("");
    edit(t);
  }
  return (
    <main
      style={{
        "--accent": accent,
        background: background
          ? "linear-gradient(#090e19a8,#090e19de), url(" +
            background +
            ") center / cover fixed"
          : undefined,
      }}
    >
      <header>
        <AudioLines size={30} />
        <strong>
          GameTime <em>Ultra</em>
        </strong>
        <small>v1.3</small>
        <div className="spacer" />
        <span className="status">{scan}</span>
        {colors.slice(0, 3).map((c) => (
          <button
            className="dot"
            key={c}
            aria-label={"Accent " + c}
            aria-pressed={accent === c}
            style={{ background: c }}
            onClick={() => {
              localStorage.accent = c;
              pick(c);
            }}
          />
        ))}
        <Appearance {...{ accent, pick, background, setBg }} />
      </header>
      <section>
        <div className="line">
          <h1>Playtime</h1>
          <div className="spacer" />
          <button className="choice" onClick={() => suggest(true)}>
            What to play
          </button>
          <button className="primary" onClick={() => open("")}>
            <Plus size={18} /> Add game
          </button>
        </div>
        <nav>
          {ranges.map((r, i) => (
            <button
              key={r}
              aria-pressed={i === range}
              onClick={() => choose(i)}
            >
              {r}
            </button>
          ))}
        </nav>
        <article>
          {[
            [Clock3, "Total playtime", duration(total)],
            [Gamepad2, "Games played", list.filter((g) => g.time > 0).length],
            [Layers, "Sessions", count],
          ].map(([Icon, label, value]) => (
            <div key={label}>
              <span>
                <Icon size={17} />
                {label}
              </span>
              <b>{value}</b>
            </div>
          ))}
        </article>
        <Counter games={games} />
        <div className="line">
          <h2>Game library</h2>
          <small>{games.length}</small>
          <div className="spacer" />
          <label>
            <Search size={16} />
            <input
              type="search"
              placeholder="Search games"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <div className="table">
          <div className="row head">
            <span>Game</span>
            <span>HLTB · all time</span>
            <span>Sessions</span>
            <span>Playtime</span>
            <span />
          </div>
          {rows.map((g) => {
            const color =
              colors[games.findIndex((x) => x.title === g.title) % 6];
            return (
              <div className="row" key={g.title}>
                <button
                  className="line game"
                  title="Artwork and story estimate"
                  onClick={() => inspect(g)}
                >
                  {g.cover ? (
                    <img src={g.cover} alt="" />
                  ) : (
                    <i style={{ color }}>
                      {g.title
                        .split(/\s+/)
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </i>
                  )}
                  <div className="name">
                    <strong>{g.title}</strong>
                    <sub>{g.exe}</sub>
                  </div>
                  {g.live && (
                    <em title="Running">
                      <Activity size={18} />
                    </em>
                  )}
                </button>
                <button className="progress" onClick={() => inspect(g)}>
                  <span>
                    {g.done
                      ? "Finished"
                      : g.goal
                        ? (g.elapsed / 3600).toFixed(1) + " / " + g.goal + " h"
                        : "+ Set hours"}
                  </span>
                  <div className="bar">
                    <div
                      style={{
                        background: color,
                        width:
                          (g.done
                            ? 100
                            : g.goal
                              ? Math.min(100, g.elapsed / 36 / g.goal)
                              : 0) + "%",
                      }}
                    />
                  </div>
                </button>
                <span>{g.count}</span>
                <strong>{duration(g.time)}</strong>
                <button
                  title={"Change executable for " + g.title}
                  onClick={() => open(g.title)}
                >
                  <FolderOpen size={17} />
                </button>
              </div>
            );
          })}
          {!rows.length && <p>{query ? "No matching games." : scan}</p>}
        </div>
        <p>
          Select a game to change its cover or story estimate. F9 adds a death
          and F10 undoes one with the selected modifiers.
        </p>
      </section>
      {title !== null && (
        <aside>
          <form onSubmit={add}>
            <div className="line">
              <h2>Track an executable</h2>
              <div className="spacer" />
              <button type="button" onClick={() => edit(null)}>
                <X />
              </button>
            </div>
            <p>
              Enter a new title or reuse an existing title to replace its
              executable and keep its history.
            </p>
            <input
              autoFocus
              required
              maxLength={80}
              placeholder="Game title"
              value={title}
              onChange={(e) => edit(e.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              <FolderOpen size={18} /> Choose .exe
            </button>
          </form>
        </aside>
      )}
      {details && (
        <Details
          game={details}
          api={api}
          setApi={setApi}
          close={() => inspect(null)}
        />
      )}
      {picker && <Picker games={list} close={() => suggest(false)} />}
    </main>
  );
}
const overlay = getCurrentWindow().label === "overlay";
if (overlay) document.body.style.background = "transparent";
createRoot(document.getElementById("root")).render(
  overlay ? <Counter overlay /> : <App />,
);
