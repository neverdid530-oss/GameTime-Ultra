import React, { useState } from "react";
import {
  Trophy,
  LockKeyhole,
  Medal,
  CalendarDays,
  Gamepad2,
  Timer,
  ChevronDown,
  ChevronUp,
  Star,
} from "lucide-react";
import { achievements, milestoneSummary } from "./milestones";
import { formatDate, hidden, number, locale } from "./display";
const icons = {
  lifetime: Trophy,
  game: Star,
  monthly: CalendarDays,
  games: Gamepad2,
  sessions: Timer,
  streak: CalendarDays,
};
const caption = (l) =>
  l.kind === "streak"
    ? l.goal + " consecutive days"
    : l.kind === "game"
      ? l.title + " · " + number(l.goal) + l.unit
      : l.kind === "sessions"
        ? number(l.goal) + (l.goal === 1 ? " session" : " sessions")
        : l.kind === "games"
          ? number(l.goal) + (l.goal === 1 ? " game played" : " games played")
          : number(l.goal) +
            "h " +
            (l.kind === "monthly" ? "this month" : "in total");
function BadgeRow({ row: r, month }) {
  const Icon = icons[r.kind],
    first = r.levels.findIndex((l) => l.at === null);
  return (
    <div className="badgeLine panel">
      <div className="line">
        <span className="medalIcon">
          <Icon />
        </span>
        <div className="name">
          <strong title={r.title}>{r.title}</strong>
          <small>
            {r.kind === "monthly" ? month + " · " : ""}
            {hidden() && r.unit
              ? "•••"
              : number(Math.floor(r.value * 10) / 10) + r.unit}{" "}
            {r.kind === "sessions"
              ? "sessions"
              : r.kind === "games"
                ? "titles"
                : "played"}
          </small>
        </div>
      </div>
      <div className="badgeTrail">
        {r.levels.map((l, i) => (
          <div
            key={l.goal}
            className={
              l.at !== null ? "earned" : i === first ? "nextBadge" : ""
            }
            title={l.at !== null ? "Earned " + formatDate(l.at) : caption(l)}
          >
            <span>
              <Icon size={16} />
            </span>
            {number(l.goal)}
            {r.unit}
            {first === i && !(hidden() && r.unit) && (
              <small>
                {number(Math.ceil(l.left * 10) / 10)}
                {r.unit} left
              </small>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
export function Achievements({ games, settings, change }) {
  const [tab, choose] = useState("Milestones"),
    [query, search] = useState("");
  const { milestones, ladders } = achievements(games);
  const tabs = [
    ["Milestones", milestones, Medal],
    ["Game ladders", ladders, Gamepad2],
  ];
  const rows = tab === "Milestones" ? milestones : ladders;
  const { earned, next, total } = milestoneSummary(rows);
  const ratio = total ? Math.round((earned.length * 100) / total) : 0;
  const month = new Date().toLocaleString(locale(), {
    month: "long",
    year: "numeric",
  });
  return (
    <div className="awards">
      <div className="line subheading">
        <span>Your local gaming milestones and per-game goals.</span>
        <div className="spacer" />
        <button onClick={() => change("banner", !settings.banner)}>
          {settings.banner ? <ChevronUp /> : <ChevronDown />}
          {settings.banner ? "Hide" : "Show"} banner
        </button>
      </div>
      {settings.banner && (
        <div className="awardHero panel">
          <div className="line score">
            <div className="ring" style={{ "--pct": ratio + "%" }}>
              <b>{ratio}%</b>
            </div>
            <div>
              <small>{tab}</small>
              <h2>
                {earned.length} <span>/ {total}</span>
              </h2>
              <div className="line">
                <Trophy size={15} /> Unlocked
              </div>
            </div>
          </div>
          <div>
            <small>Next up</small>
            {next.slice(0, 3).map((l) => (
              <div key={l.kind + l.title} className="nextItem">
                <div className="line">
                  <LockKeyhole size={13} />
                  <strong>{caption(l)}</strong>
                </div>
                <div className="bar">
                  <div style={{ width: l.ratio * 100 + "%" }} />
                </div>
              </div>
            ))}
            {!next.length && (
              <p>
                {rows.length
                  ? "All levels unlocked."
                  : "Add a game to get started."}
              </p>
            )}
          </div>
          <div>
            <small>Latest</small>
            {earned.slice(0, 3).map((l) => (
              <div
                key={JSON.stringify([l.title, l.goal])}
                className="line recentAward"
              >
                <span>
                  <Medal size={16} />
                </span>
                <div className="name">
                  <strong>{caption(l)}</strong>
                  <small>{formatDate(l.at)}</small>
                </div>
              </div>
            ))}
            {!earned.length && <p>Your first unlock will appear here.</p>}
          </div>
        </div>
      )}
      <div className="line awardTabs">
        {tabs.map(([label, data, I]) => {
          const s = milestoneSummary(data);
          return (
            <button
              key={label}
              aria-pressed={tab === label}
              onClick={() => choose(label)}
            >
              <I />
              {label}
              <small>
                {s.earned.length}/{s.total}
              </small>
            </button>
          );
        })}
        <div className="spacer" />
        {tab === "Game ladders" && (
          <input
            type="search"
            placeholder="Find a game"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
      </div>
      {rows
        .filter(
          (r) =>
            tab === "Milestones" ||
            r.title.toLowerCase().includes(query.toLowerCase()),
        )
        .map((r) => (
          <BadgeRow key={r.title} row={r} month={month} />
        ))}
      <p>
        Recorded game sessions count toward awards, including archived games.
        Monthly quests restart on the first day of each local month.
      </p>
    </div>
  );
}
