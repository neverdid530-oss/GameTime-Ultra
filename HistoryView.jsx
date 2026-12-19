import { displayTitle, savedTitle } from "./titles.js";
import React, { useState, useRef, useMemo } from "react";
import {
  ChartNoAxesColumn,
  Flame,
  CalendarDays,
  Gamepad2,
  List,
  ChevronDown,
  Timer,
  Trophy,
  Sparkles,
} from "lucide-react";
import { Timeline } from "./pages";
import { Art } from "./library";
import { playtime, formatDate, locale, number, hidden } from "./display";
import {
  bounds,
  columns,
  dayOf,
  iso,
  midnight,
  summarize,
} from "./history-model";
const palette = [
  "#7daaff",
  "#ff8dc2",
  "#68d9ba",
  "#f5c362",
  "#b792fc",
  "#ff9069",
  "#86d8ed",
  "#b5d781",
];
const short = (day, weekday = false) =>
  new Date(midnight(day) * 1000).toLocaleDateString(
    locale(),
    weekday ? { weekday: "short" } : { month: "short", day: "numeric" },
  );
const span = (b) =>
  short(b.start) + (b.start === b.end ? "" : " – " + short(b.end));
const days = (n) => n + " day" + (n === 1 ? "" : "s");
const dr = (n) => (n === 1 ? "1 session" : number(n) + " sessions");
function Record({ game, icon: Icon, label, value, description }) {
  return (
    <div className="hRecord line">
      {game ? (
        <Art game={game} />
      ) : (
        <span className="hIcon">
          <Icon size={19} />
        </span>
      )}
      <div>
        <small className="hLabel">{label}</small>
        <b>{value}</b>
        <small title={description}>{description}</small>
      </div>
    </div>
  );
}

function Strip({ all, first, today, selection, choose }) {
  const start = Math.min(first, today - 29),
    data = columns(all.days, start, today, 100);
  const peak = Math.max(1, ...data.map((d) => d.seconds));
  const [temp, preview] = useState(null);
  const anchor = useRef(null);
  function index(e) {
    const box = e.currentTarget.getBoundingClientRect();
    return Math.max(
      0,
      Math.min(
        data.length - 1,
        Math.floor(((e.clientX - box.left) / box.width) * data.length),
      ),
    );
  }
  function interval(e) {
    const i = index(e),
      j = anchor.current;
    return [data[Math.min(i, j)].start, data[Math.max(i, j)].end];
  }
  const [lo, hi] = temp || selection;
  return (
    <div className="hStrip">
      <div className="line wrap">
        <small>Full history · drag to select dates</small>
        <div className="spacer" />
        <b>
          {short(lo)} – {short(hi)} · {days(hi - lo + 1)}
        </b>
      </div>
      <div
        className="hStripBars"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          anchor.current = index(e);
          preview(interval(e));
        }}
        onPointerMove={(e) => {
          if (anchor.current !== null) preview(interval(e));
        }}
        onPointerCancel={() => {
          preview(null);
          anchor.current = null;
        }}
        onPointerUp={(e) => {
          if (anchor.current !== null) {
            choose(interval(e));
            preview(null);
            anchor.current = null;
          }
        }}
      >
        {data.map((d) => (
          <div
            key={d.start}
            className={d.end >= lo && d.start <= hi ? "inRange" : ""}
            title={span(d) + " · " + playtime(d.seconds)}
          >
            <i
              style={{
                height:
                  (d.seconds ? Math.max(5, (d.seconds * 100) / peak) : 0) + "%",
              }}
            />
          </div>
        ))}
      </div>
      <div className="hTicks">
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <small key={n}>
            {short(Math.round(start + (today - start) * n))}
          </small>
        ))}
      </div>
    </div>
  );
}
function Bars({ data, start, end }) {
  const [hover, show] = useState(null),
    [highlight, focus] = useState("");
  const bs = columns(data.days, start, end, 30);
  const max = Math.max(1, ...bs.map((b) => b.seconds));
  const unit = max >= 3600 ? 3600 : max >= 180 ? 60 : 1;
  const ceiling = Math.max(4, Math.ceil(max / (4 * unit)) * 4) * unit;
  const current = bs[hover];
  const step = Math.max(1, Math.ceil(bs.length / 7));
  const order = new Map(data.rank.map(({ game }, i) => [game.title, i]));
  const color = new Map(
    data.rank.map(({ game }, i) => [game.title, palette[i % palette.length]]),
  );
  return (
    <details className="panel hChart" open>
      <summary className="line">
        <div>
          <h2>Playtime over time</h2>
          <small>
            {current
              ? span(current) + " · " + playtime(current.seconds)
              : playtime(data.total) +
                " logged · " +
                (bs[0]?.start === bs[0]?.end
                  ? "Daily"
                  : "Grouped by " + days(bs[0].end - bs[0].start + 1))}
          </small>
        </div>
        <div className="spacer" />
        <ChevronDown size={16} />
      </summary>
      <div className="hPlot">
        <div className="hAxis">
          {[4, 3, 2, 1, 0].map((n) => (
            <small key={n}>
              {hidden()
                ? "—"
                : number((n * ceiling) / (4 * unit)) +
                  (unit === 3600 ? "h" : unit === 60 ? "m" : "s")}
            </small>
          ))}
        </div>
        <div className="hBars" onMouseLeave={() => show(null)}>
          {bs.map((b, i) => (
            <div
              className="hColumn"
              key={b.start}
              onMouseEnter={() => show(i)}
              title={[
                span(b),
                ...[...b.titles].map(([t, n]) => savedTitle(t) + " · " + playtime(n)),
              ].join("\n")}
            >
              {[...b.titles]
                .sort((a, b) => order.get(a[0]) - order.get(b[0]))
                .map(([title, n]) => (
                  <i
                    key={title}
                    style={{
                      height: (100 * n) / ceiling + "%",
                      background: color.get(title),
                      opacity: highlight && title !== highlight ? 0.2 : 1,
                    }}
                  />
                ))}
              {i % step === 0 && (
                <small className={(i / step) % 2 ? "sparse" : ""}>
                  {bs.length <= 7 && b.end === b.start
                    ? short(b.start, true)
                    : short(b.start)}
                </small>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="hLegend line wrap">
        {data.rank.map(({ game, time }) => (
          <button
            key={game.title}
            aria-pressed={highlight === game.title}
            onClick={() => focus(highlight === game.title ? "" : game.title)}
          >
            <i style={{ background: color.get(game.title) }} />
            <Art game={game} />
            <span>{displayTitle(game)}</span>
            <b>{playtime(time)}</b>
          </button>
        ))}
      </div>
    </details>
  );
}

export function HistoryView({ library, now, initial = "" }) {
  const [title, setTitle] = useState(initial);
  const [tab, pick] = useState("Trends"),
    [range, choose] = useState("All time"),
    [apps, include] = useState(false);
  const today = dayOf(now);
  const [custom, setCustom] = useState([today - 6, today]);
  const [dates, setDates] = useState(false);
  const games = useMemo(
    () =>
      library.filter((g) => (apps || !g.app) && (!title || title === g.title)),
    [library, apps, title],
  );
  const all = useMemo(
    () => summarize(games, 0, today, now),
    [games, today, now],
  );
  const first = all.first != null ? dayOf(all.first) : today;
  const [start, end] = bounds(range, today, first, custom);
  const data = useMemo(
    () => (range === "All time" ? all : summarize(games, start, end, now)),
    [range, all, games, start, end, now],
  );
  const { rank, longest, busiest, best, bestEnd, log, total, roll, current } =
    data;
  const top = rank[0],
    recent = log[0]?.game;
  const topBusy = busiest
    ? [...busiest.titles.entries()].sort((a, b) => b[1] - a[1])[0][0]
    : null;
  const tabs = [
    ["Sessions", List, log.length],
    ["Trends", ChartNoAxesColumn],
    ["Games", Gamepad2, rank.length],
  ];
  function setDatesRange(pair) {
    setCustom(pair);
    choose("Pick dates");
  }
  function adjust(side, val) {
    if (!val) return;
    const d = Math.min(
      today,
      Math.max(0, Date.parse(val + "T00:00:00Z") / 86400000),
    );
    if (Number.isFinite(d))
      setDatesRange(
        side ? [Math.min(d, custom[0]), d] : [d, Math.max(d, custom[1])],
      );
  }
  return (
    <div className="historyView">
      <div className="line hNote wrap">
        <select
          aria-label="History title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        >
          <option value="">All titles</option>
          {library
            .filter((g) => apps || !g.app)
            .map((g) => (
              <option key={g.title} value={g.title}>{displayTitle(g)}</option>
            ))}
        </select>
        <div className="spacer" />
        <label className="line">
          <input
            type="checkbox"
            checked={apps}
            onChange={(e) => {
              include(e.target.checked);
              setTitle("");
            }}
          />
          Include apps
        </label>
      </div>
      <section className="panel hHero">
        {top && (
          <div className="hBackdrop">
            <Art game={top.game} />
          </div>
        )}
        <div className="hOverview">
          <div className="hNumbers">
            <span className="line hLabel">
              <ChartNoAxesColumn size={16} />
              {range === "Pick dates"
                ? short(start) + " – " + short(end)
                : range}
            </span>
            <h2>
              {playtime(total)} <span>{apps ? "tracked" : "played"}</span>
            </h2>
            <div className="hFacts">
              <span>
                <b>{dr(log.length)}</b>
              </span>
              <span>
                Average <b>{log.length ? playtime(total / log.length) : "—"}</b>
              </span>
              <span>
                {end === today ? "Current streak" : "Ending streak"}{" "}
                <b>{days(current)}</b>
              </span>
              <span>
                First session{" "}
                <b>{data.first != null ? formatDate(data.first) : "—"}</b>
              </span>
            </div>
          </div>
          <div className="hRecords">
            <Record
              icon={Timer}
              game={longest?.game}
              label="Longest session"
              value={longest ? playtime(longest.seconds) : "—"}
              description={
                longest
                  ? displayTitle(longest.game) + " · " + short(dayOf(longest.begin))
                  : "No sessions"
              }
            />
            <Record
              icon={Flame}
              label="Best streak"
              value={days(best)}
              description={
                best
                  ? short(bestEnd - best + 1) + " – " + short(bestEnd)
                  : "No active days"
              }
            />
            <Record
              icon={Trophy}
              game={top?.game}
              label="Most played"
              value={top ? playtime(top.time) : "—"}
              description={
                top
                  ? displayTitle(top.game) +
                    " · " +
                    Math.round((100 * top.time) / total) +
                    "%"
                  : "No sessions"
              }
            />
            <Record
              icon={CalendarDays}
              game={rank.find((g) => g.game.title === topBusy)?.game}
              label="Busiest day"
              value={busiest ? playtime(busiest.seconds) : "—"}
              description={
                busiest
                  ? short(busiest.day) +
                    " · " +
                    busiest.titles.size +
                    " title" +
                    (busiest.titles.size === 1 ? "" : "s")
                  : "No sessions"
              }
            />
            <Record
              icon={Sparkles}
              game={recent}
              label="On a roll"
              value={dr(roll)}
              description={recent && displayTitle(recent) || "No sessions"}
            />
          </div>
        </div>
        <div className="line hRanges wrap">
          {[
            "All time",
            "This month",
            "1 year",
            "90 days",
            "30 days",
            "7 days",
            "Today",
          ].map((k) => (
            <button
              key={k}
              aria-pressed={k === range}
              onClick={() => {
                choose(k);
                setDates(false);
              }}
            >
              {k}
            </button>
          ))}
          <button
            aria-pressed={range === "Pick dates"}
            aria-expanded={dates}
            onClick={() => {
              if (range !== "Pick dates") setCustom([start, end]);
              setDates(!dates);
            }}
          >
            <CalendarDays />
            Pick dates
          </button>
        </div>
        {dates && (
          <div className="line hDates wrap">
            {["From", "To"].map((t, i) => (
              <label key={t}>
                {t}
                <input
                  type="date"
                  aria-label={t}
                  value={iso(custom[i])}
                  min="1970-01-01"
                  max={iso(today)}
                  onChange={(e) => adjust(i, e.target.value)}
                />
              </label>
            ))}
            <button
              className="primary"
              onClick={() => {
                setDatesRange(custom);
                setDates(false);
              }}
            >
              Apply dates
            </button>
          </div>
        )}
        <Strip
          all={all}
          first={first}
          today={today}
          selection={[start, end]}
          choose={(p) => {
            setDatesRange(p);
            setDates(false);
          }}
        />
      </section>
      <div className="awardTabs line">
        {tabs.map(([label, Icon, count]) => (
          <button
            key={label}
            aria-pressed={tab === label}
            onClick={() => pick(label)}
          >
            <Icon />
            {apps && label === "Games" ? "Titles" : label}
            {count != null && <small>{count}</small>}
          </button>
        ))}
      </div>
      {!log.length ? (
        <div className="empty panel">
          <CalendarDays />
          <h2>No sessions in this range</h2>
          <small>Try another date range or include apps.</small>
        </div>
      ) : tab === "Sessions" ? (
        <Timeline games={games} from={data.from} to={data.to} />
      ) : tab === "Trends" ? (
        <Bars
          key={start + "-" + end + "-" + apps}
          data={data}
          start={start}
          end={end}
        />
      ) : (
        <section className="panel historyRank">
          {rank.map(({ game, count, time }, i) => (
            <div key={game.title}>
              <span>{i + 1}</span>
              <Art game={game} />
              <div className="name">
                <strong>{displayTitle(game)}</strong>
                <small>{dr(count)}</small>
              </div>
              <div className="bar">
                <div
                  style={{
                    width: (100 * time) / rank[0].time + "%",
                    background: palette[i % palette.length],
                  }}
                />
              </div>
              <b>{playtime(time)}</b>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
