import React, { useState } from "react";
import {
  Clock3,
  Timer,
  Skull,
  Layers,
  ArrowRight,
  History,
  ArchiveRestore,
  Check,
  Palette,
  Image,
  CalendarDays,
} from "lucide-react";
import { duration, history, weekBuckets, filterLibrary } from "./stats";
import { Art, GameCard, Progress } from "./library";
export function Timeline({ games, from, to, compact = false }) {
  const [limit, more] = useState(50),
    [name, filter] = useState("");
  const data = history(
    games.filter((g) => !name || name === g.title),
    from,
    to,
  );
  const clock = (t) =>
    new Date(t * 1000).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  const day = (t) =>
    new Date(t * 1000).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return (
    <div className="panel timeline">
      <div className="line">
        <History size={18} />
        <h2>{compact ? "Recent sessions" : "Session log"}</h2>
        <div className="spacer" />
        {!compact && (
          <select
            value={name}
            aria-label="Filter sessions"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">All titles</option>
            {games.map((g) => (
              <option key={g.title}>{g.title}</option>
            ))}
          </select>
        )}
      </div>
      {data.slice(0, compact ? 4 : limit).map(({ game: g, begin, end }, i) => (
        <div key={i} className="session line">
          <Art game={g} />
          <div className="name">
            <strong>{g.title}</strong>
            <small>{day(begin)}</small>
          </div>
          <div className="spacer" />
          <small>
            {clock(begin)} – {day(begin) !== day(end) && day(end) + " "}
            {clock(end)}
          </small>
          <b>{duration(end - begin)}</b>
        </div>
      ))}
      {!data.length && (
        <p>
          Sessions will appear here after the first tracking interval. Try a
          longer time range to see older sessions.
        </p>
      )}
      {!compact && data.length > limit && (
        <button className="secondary" onClick={() => more(limit + 50)}>
          Show more
        </button>
      )}
    </div>
  );
}
export function Insights({ games, from, to, controls, overview = false, go }) {
  const data = history(games, from, to),
    week = weekBuckets(data);
  const total = games.reduce((s, g) => s + g.time, 0),
    max = Math.max(1, ...week);
  const active = games.filter((g) => g.time > 0);
  const recent = filterLibrary(games, "", "All", "Last played").slice(0, 3);
  const metrics = overview
    ? [
        [Clock3, "Playtime", duration(total)],
        [Layers, "Sessions", data.length],
        [
          Timer,
          "Average session",
          data.length ? duration(total / data.length) : "—",
        ],
      ]
    : [
        [
          Timer,
          "Longest session",
          data.length
            ? duration(data.reduce((s, x) => Math.max(s, x.end - x.begin), 0))
            : "—",
        ],
        [
          CalendarDays,
          "Top weekday",
          total
            ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][
                week.indexOf(max)
              ]
            : "—",
        ],
        [Skull, "Deaths · all time", games.reduce((s, g) => s + g.deaths, 0)],
      ];
  return (
    <div className="flow">
      <div className="metrics">
        {metrics.map(([I, title, value]) => (
          <div className="panel" key={title}>
            <span className="line">
              <I size={18} />
              {title}
            </span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      {overview && recent.length > 0 && (
        <>
          <div className="line">
            <h2>{recent[0].elapsed ? "Jump back in" : "From your library"}</h2>
            <div className="spacer" />
            <button onClick={() => go("Games")}>
              All games <ArrowRight size={15} />
            </button>
          </div>
          <div className="grid recent">
            {recent.map((g) => (
              <GameCard game={g} key={g.title} controls={controls} />
            ))}
          </div>
        </>
      )}
      {overview ? (
        <Timeline games={games} from={from} to={to} compact />
      ) : (
        <>
          <div className="panel">
            <h2>Playtime by weekday</h2>
            <div className="chart">
              {week.map((v, i) => (
                <div key={i}>
                  <small>{duration(v)}</small>
                  <div
                    style={{
                      height: Math.max(3, (v / max) * 125),
                      opacity: v === max ? 1 : v ? 0.64 : 0.15,
                    }}
                  />
                  <span>
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="panel">
            <h2>Share of playtime</h2>
            {active.map((g) => (
              <div className="share line" key={g.title}>
                <Art game={g} />
                <strong>{g.title}</strong>
                <div className="bar">
                  <div style={{ width: (100 * g.time) / total + "%" }} />
                </div>
                <small>{Math.round((g.time / total) * 100)}%</small>
                <b>{duration(g.time)}</b>
              </div>
            ))}
            {!active.length && <p>No time recorded in this range.</p>}
          </div>
          <div className="panel">
            <h2>Story targets · all time</h2>
            {games
              .filter((g) => g.goal || g.done)
              .map((g) => (
                <div className="share line" key={g.title}>
                  <Art game={g} />
                  <strong>{g.title}</strong>
                  <div className="spacer" />
                  <Progress game={g} />
                </div>
              ))}
            <p>Edit story hours by selecting a game poster.</p>
          </div>
        </>
      )}
    </div>
  );
}
export async function resizePhoto(file, w, h) {
  const img = await createImageBitmap(file);
  try {
    const scale = Math.min(1, w / img.width, h / img.height),
      canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.83);
  } finally {
    img.close();
  }
}
export function Appearance({
  accent,
  pick,
  background,
  setBg,
  settings,
  change,
}) {
  const [error, fail] = useState("");
  function save(value) {
    try {
      localStorage.background = value;
      setBg(value);
      fail("");
    } catch {
      fail("Storage full. Choose a smaller image.");
    }
  }
  function color(c) {
    localStorage.accent = c;
    pick(c);
  }
  return (
    <div className="flow">
      <div className="panel">
        <h2>Accent color</h2>
        <p>Choose a preset or pick a custom color.</p>
        <div className="line swatches">
          {[
            "#ff429e",
            "#b48cff",
            "#668eff",
            "#51e1cb",
            "#f5c463",
            "#ff7858",
          ].map((c) => (
            <button
              key={c}
              aria-label={"Use " + c}
              style={{ background: c }}
              onClick={() => color(c)}
            >
              {c === accent && <Check />}
            </button>
          ))}
          <label className="secondary">
            <Palette size={16} />
            {accent}
            <input
              aria-label="Custom color"
              type="color"
              value={accent}
              onChange={(e) => color(e.target.value)}
            />
          </label>
        </div>
      </div>
      <div className="panel">
        <h2>Wallpaper</h2>
        <p>
          Set a JPG, PNG or WebP image. Your selection stays on this device.
        </p>
        <div className="line">
          <label className="primary upload">
            <Image size={16} />
            Choose image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files[0];
                if (!f) return;
                try {
                  save(await resizePhoto(f, 1920, 1080));
                } catch {
                  fail("Cannot open that image.");
                }
              }}
            />
          </label>
          {background && (
            <button className="secondary" onClick={() => save("")}>
              Restore default
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        <label className="line dim">
          Dimming
          <input
            type="range"
            min="10"
            max="95"
            value={settings.dim}
            onChange={(e) => change("dim", Number(e.target.value))}
          />
          {settings.dim}%
        </label>
      </div>
      <div className="panel line">
        <h2>Poster size</h2>
        <div className="spacer" />
        {["Compact", "Standard", "Large"].map((v) => (
          <button
            key={v}
            aria-pressed={settings.size === v}
            onClick={() => change("size", v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Settings({ settings, change, archived, controls }) {
  return (
    <div className="flow">
      <div className="panel">
        <div className="line">
          <h2>Startup page</h2>
          <div className="spacer" />
          <select
            value={settings.home}
            aria-label="Startup page"
            onChange={(e) => change("home", e.target.value)}
          >
            {[
              "Overview",
              "Games",
              "Apps",
              "Processes",
              "History",
              "Insights",
              "SteamGridDB",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <p>Your library view, sorting and date range are remembered.</p>
      </div>
      <div className="panel">
        <h2>Archived titles</h2>
        <p>
          {archived.length
            ? "Archived items are excluded from tracking. Restoring a title brings its history back."
            : "Use a title’s ••• menu to archive it without losing its history."}
        </p>
        {archived.map((g) => (
          <div className="line session" key={g.title}>
            <Art game={g} />
            <strong>{g.title}</strong>
            <div className="spacer" />
            <button
              className="secondary"
              onClick={() => controls.pref(g, "archived", false)}
            >
              <ArchiveRestore size={15} />
              Restore
            </button>
          </div>
        ))}
      </div>
      <div className="panel">
        <h2>GameTime Ultra · 1.5.0</h2>
        <p>
          Keep one window open or minimized. Running processes are sampled every
          five seconds, including idle time. Pause tracking to stop recording.
          Apps have a separate library and are excluded from gameplay totals.
        </p>
        <p>
          Session and death records are stored in SQLite. Copy the database
          while GameTime is closed to back it up.
        </p>
        <code>%APPDATA%\\app.gametime.ultra\\playtime.sqlite3</code>
      </div>
    </div>
  );
}
