import { displayTitle } from "./titles.js";
import React, { useState } from "react";
import {
  Clock3,
  Timer,
  Skull,
  Layers,
  ArrowRight,
  History,
  CalendarDays,
} from "lucide-react";
import { history, weekBuckets, filterLibrary } from "./stats";
import { clock, formatDate as day, playtime as duration } from "./display";
import { Art, GameCard, Progress } from "./library";
export function Timeline({ games, from, to, compact = false }) {
  const [limit, more] = useState(50),
    [name, filter] = useState("");
  const data = history(
    games.filter((g) => !name || name === g.title),
    from,
    to,
  );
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
              <option key={g.title} value={g.title}>{displayTitle(g)}</option>
            ))}
          </select>
        )}
      </div>
      {data.slice(0, compact ? 4 : limit).map(({ game: g, begin, end }, i) => (
        <div key={i} className="session line">
          <Art game={g} />
          <div className="name">
            <strong>{displayTitle(g)}</strong>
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
                <strong>{displayTitle(g)}</strong>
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
                  <strong>{displayTitle(g)}</strong>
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
