import { displayTitle, savedTitle } from "./titles.js";
import React, { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Play,
  Download,
  Flame,
  Timer,
  Clock3,
  Wallet,
  CalendarDays,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { dayOf, midnight, iso, summarize } from "./history-model";
import { formatDate, playtime, hidden } from "./display";
import {
  period,
  runningGame,
  sessionToday,
  sen,
  spending,
  intensity,
} from "./companion-model";
import { Art } from "./library";
const money = (n) =>
  "RM " +
  (n / 100).toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const months =
  "January February March April May June July August September October November December".split(
    " ",
  );
function Metrics({ values }) {
  return (
    <div className="cpMetrics">
      {values.map(([Icon, label, value]) => (
        <div key={label}>
          <small>
            <Icon size={15} />
            {label}
          </small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
function Clock({ game, paused, daily = false }) {
  const [tick, set] = useState(Date.now);
  useEffect(() => {
    if (game.live && !paused) {
      const t = setInterval(() => set(Date.now()), 1000);
      return () => clearInterval(t);
    }
  }, [game.live, paused]);
  if (!game.live) return daily ? "—" : playtime(game.elapsed);
  if (paused) return "Paused";
  if (playtime(0, game) === "•••") return "•••";
  const n = daily ? sessionToday(game, Math.floor(tick / 1000)) :
    game.active_seconds === 0
      ? 0
      : (game.active_seconds ?? 0) +
        Math.max(
          0,
          Math.min(
            7,
            Math.floor(tick / 1000) - (game.sessions[0]?.[1] ?? tick / 1000),
          ),
        );
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
function Playing({ games, now, controls, paused, go }) {
  const [selected, pick] = useState("");
  const byRecent = [...games]
    .filter((g) => !g.archived)
    .sort((a, b) => (b.sessions[0]?.[1] || 0) - (a.sessions[0]?.[1] || 0));
  const live = byRecent.filter((g) => g.live);
  const choices = live.length ? live : byRecent;
  const g =
    choices.find((g) => g.title === selected) ||
    runningGame(live) ||
    choices[0];
  if (!g)
    return (
      <button className="primary" onClick={() => go("Games")}>
        Open Games
      </button>
    );
  const today = dayOf(now),
    data = summarize([g], 0, today, now);
  const todayCount = data.log.filter((s) => s.end > midnight(today)).length;
  return (
    <>
      <section className="panel cpHero">
        <div className="cpBack">
          <Art game={g} />
        </div>
        <Art game={g} />
        <div>
          <small className="cpTag">
            {g.live
              ? paused
                ? "Tracking paused"
                : "●  Live session"
              : "Ready to play"}
          </small>
          <h2>{displayTitle(g)}</h2>
          <div className="cpClock">
            <Clock key={g.title} game={g} paused={paused} />
          </div>
          <p>
            {g.live ? "Continuous playtime" : "Lifetime playtime"} ·{" "}
            {todayCount} {todayCount === 1 ? "session" : "sessions"} today
          </p>
          <div className="line wrap">
            {!g.live && (
              <button
                className="primary"
                disabled={controls.launching[g.title]}
                onClick={() => controls.launch(g)}
              >
                <Play />
                {g.path ? "Play" : "Link executable"}
              </button>
            )}
            <button
              className="secondary"
              onClick={() => controls.modal({ type: "options", game: g })}
            >
              Manage game
            </button>
            {choices.length > 1 && (
              <select
                aria-label="Choose game"
                value={g.title}
                onChange={(e) => pick(e.target.value)}
              >
                {choices.map((x) => (
                  <option key={x.title} value={x.title}>{displayTitle(x)}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>
      <Metrics
        values={[
          [CalendarDays, "Today", playtime(data.days.get(today)?.seconds || 0)],
          [Timer, "All time", playtime(g.elapsed)],
          [Flame, "Play streak", data.current + (data.current === 1 ? " day" : " days")],
          [Clock3, "Current session", <Clock key={g.title} game={g} paused={paused} daily />],
        ]}
      />
      <section className="panel">
        <h2>Recent sessions</h2>
        {!data.log.length && <p>Launch the game to start recording.</p>}
        {data.log.slice(0, 5).map(({ begin, end }, i) => (
          <div key={i} className="cpRow">
            <span>{formatDate(begin)}</span>
            <b>{playtime(end - begin)}</b>
          </div>
        ))}
      </section>
    </>
  );
}
function Heat({ data, year, today }) {
  const [chosen, choose] = useState(null);
  const entry = data.days.get(chosen);
  return (
    <>
      <div className="line wrap">
        <p>Select a day to see which games you played.</p>
        <div className="spacer" />
        <small>Less</small>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={"sq l" + i} />
        ))}
        <small>More</small>
      </div>
      <div className="cpMonths">
        {months.map((name, m) => {
          const [a, b] = period(year, m + 1);
          const offset = (new Date(midnight(a) * 1000).getDay() + 6) % 7;
          return (
            <section className="panel" key={m}>
              <h3>{name}</h3>
              <div className="cpDays">
                {Array.from("MTWTFSS", (v, i) => (
                  <small key={i}>{v}</small>
                ))}
                {Array.from({ length: b - a + 1 }, (_, i) => {
                  const d = a + i,
                    t = data.days.get(d)?.seconds || 0,
                    label = formatDate(midnight(d)) + " · " + playtime(t);
                  return (
                    <button
                      key={d}
                      title={label}
                      aria-label={label}
                      aria-pressed={chosen === d}
                      disabled={d > today}
                      style={i ? {} : { gridColumnStart: offset + 1 }}
                      className={"sq l" + intensity(t)}
                      onClick={() => choose(chosen === d ? null : d)}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              {chosen >= a && chosen <= b && (
                <div className="cpDay">
                  <b>{formatDate(midnight(chosen))}</b>
                  {entry ? (
                    [...entry.titles].map(([t, n]) => (
                      <div className="cpRow" key={t}>
                        {savedTitle(t)}
                        <b>{playtime(n)}</b>
                      </div>
                    ))
                  ) : (
                    <p>No sessions</p>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
const recapColors = ["#ba85fa","#5ccafa","#fa92c8","#f7be63","#46c998"];
const quantity = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
function Wrapped({ data, label, controls }) {
  const canvas = useRef(null);
  const [saving, set] = useState(false);
  const rows = data.rank.slice(0, 5);
  const masked = hidden();
  const [slide, show] = useState(-1);
  const [preview, togglePreview] = useState(false);
  const [focus, select] = useState(-1);
  const active = slide >= 0 ? slide : focus;
  const selected = rows[active];
  const percent = time => 100 * time / (data.total || 1);
  let offset = 0;
  const arcs = rows.map(({time}, i) => {
    const start = offset;
    offset += percent(time);
    return <circle key={i} cx="60" cy="60" r="51" pathLength="100"
      stroke={recapColors[i]} strokeWidth={selected && active !== i ? 6 : 12}
      strokeDasharray={percent(time) + " 100"} strokeDashoffset={-start} />;
  });
  useEffect(() => {
    show(-1); select(-1); togglePreview(false);
  }, [label]);
  useEffect(() => {
    if (slide < 0) return;
    const timer = setTimeout(
      () => show(slide >= rows.length - 1 ? -1 : slide + 1),
      3500,
    );
    return () => clearTimeout(timer);
  }, [slide, rows.length]);
  useEffect(() => {
    const c = canvas.current.getContext("2d");
    const grad = c.createLinearGradient(0, 0, 1200, 800);
    grad.addColorStop(0, "#191633");
    grad.addColorStop(0.65, "#42236e");
    grad.addColorStop(1, "#7f356b");
    c.fillStyle = grad;
    c.fillRect(0, 0, 1200, 800);
    for (let i = 0; i < 80; i++) {
      c.fillStyle = "#ffffff55";
      c.beginPath();
      c.arc((i * 131) % 1200, (i * i * 27) % 800, i % 3, 0, 7);
      c.fill();
    }
    function write(str, x, y, size, color = "#fff", width = 1060) {
      c.fillStyle = color;
      c.font = "bold " + size + "px Nunito, Segoe UI, sans-serif";
      c.fillText(str, x, y, width);
    }
    write("GAMETIME   /   WRAPPED", 65, 78, 24, "#ffa4d2");
    write(label, 810, 78, 30, "#fff", 320);
    write(playtime(data.total) + " played", 60, 190, 86);
    write(
      [quantity(data.days.size, "active day"), quantity(data.log.length, "session"),
        quantity(data.best, "day") + " best streak"].join("     /     "),
      65,
      253,
      30,
      "#eadbff",
    );
    rows.forEach(({ game, time }, i) => {
      const y = 350 + i * 82;
      write("0" + (i + 1), 65, y, 30, "#fea0d3");
      c.fillStyle = recapColors[i]
      c.beginPath();c.arc(157,y-11,23,0,2*Math.PI);c.fill()
      write(displayTitle(game).slice(0,1),146,y-2,24,"#170e29",23)
      write(displayTitle(game), 200, y, 33, "#fff", 650);
      write(playtime(time), 913, y, 30, "#fff", 210);
      c.fillStyle = "#ffffff22";
      c.fillRect(136, y + 18, 740, 8);
      c.fillStyle = recapColors[i];
      c.fillRect(136, y + 18, (740 * time) / rows[0].time, 8);
    });
    write(
      "✦   " + quantity(data.rank.length,"game") + " in rotation",
      65,
      761,
      24,
      "#ffd0eb",
    );
  }, [data, label, masked]);
  async function save() {
    set(true);
    try {
      const blob = await new Promise((r) => canvas.current.toBlob(r));
      const png = Array.from(new Uint8Array(await blob.arrayBuffer()));
      if (await invoke("save_recap", { png }))
        controls.toast("Recap saved as PNG.");
    } catch (e) {
      controls.toast(String(e));
    } finally {
      set(false);
    }
  }
  return (
    <section className="panel cpRecap">
      <div className="line wrap">
        <h2>{label} highlights</h2>
        {!!rows.length && (
          <button onClick={() => show(slide < 0 ? 0 : -1)}>
            {slide < 0 ? "Play recap" : "Stop recap"}
          </button>
        )}
        <div className="spacer" />
        <button
          className="primary"
          disabled={!rows.length || saving}
          onClick={save}
        >
          <Download />
          Save PNG
        </button>
      </div>
      {!rows.length ? <p>No sessions in this period.</p> : (
        <div className="wrapLayout">
          <div className="wrapSummary">
            <div className="wrapRing">
              <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
                <circle cx="60" cy="60" r="51" stroke="var(--line)" strokeWidth="12"/>
                {arcs}
              </svg>
              <strong>{selected ? Math.round(percent(selected.time)) + "%" : data.rank.length}</strong>
              <small>{selected ? "of playtime" : data.rank.length === 1 ? "game" : "games"}</small>
            </div>
            <div>
              <small className="cpTag">{selected ? "Rank #" + (active+1) : "Most played"}</small>
              <h2>{displayTitle((selected || rows[0]).game)}</h2>
              <span>{playtime((selected || rows[0]).time)} · {quantity((selected || rows[0]).count,"session")}</span>
              <p>{quantity(data.log.length,"session")} overall · {playtime(data.total / data.log.length)} average</p>
            </div>
          </div>
          <div className="wrapList">
            {rows.map(({game,time,count},i) => (
              <button key={game.title} aria-pressed={active === i}
                style={{"--rankColor":recapColors[i]}}
                onClick={() => {show(-1); select(active === i ? -1 : i)}}>
                <strong>0{i+1}</strong><Art game={game}/>
                <span className="wrapName"><b>{displayTitle(game)}</b>
                  <span><i style={{width:percent(time)+"%"}}/></span>
                </span>
                <span>{playtime(time)}<small>{quantity(count,"session")}</small></span>
              </button>
            ))}
            {data.rank.length > 5 && <small>Other games · {playtime(data.total - rows.reduce((sum,r)=>sum+r.time,0))}</small>}
          </div>
        </div>
      )}
      {!!rows.length && <button aria-expanded={preview} onClick={()=>togglePreview(!preview)}>
        {preview ? "Hide preview" : "Preview PNG"}
      </button>}
      <canvas
        style={{display: preview && rows.length ? "block" : "none"}}
        ref={canvas}
        width="1200"
        height="800"
        aria-label={label + " playtime recap"}
      />
    </section>
  );
}
function readLedger() {
  return JSON.parse(localStorage.getItem("purchases.v1") || "[]");
}
function Spending({ games, now, controls }) {
  const [records, update] = useState(readLedger),
    [filter, select] = useState(""),
    [month, when] = useState(""),
    [removing, remove] = useState(null),
    [editing, edit] = useState(null);
  const today = iso(dayOf(now));
  const { rows, total } = spending(records, filter, month);
  const titles = [
    ...new Set([...games.map((g) => g.title), ...records.map((r) => r.title)]),
  ].sort();
  const options = titles.map((t) => <option key={t}>{t}</option>);
  const scoped = games.filter((g) => !filter || g.title === filter);
  const [a, b] = month
    ? period(...month.split("-").map(Number))
    : [0, dayOf(now)];
  const start = midnight(a),
    end = Math.min(now, midnight(b + 1));
  const time = scoped.reduce(
    (total, g) =>
      total +
      g.sessions.reduce(
        (n, [lo, hi]) =>
          n + Math.max(0, Math.min(hi, end) - Math.max(lo, start)),
        0,
      ),
    0,
  );
  function commit(next) {
    try {
      localStorage.setItem("purchases.v1", JSON.stringify(next));
      update(next);
      remove(null);
      edit(null);
    } catch {
      controls.toast("Unable to save. Check available storage.");
    }
  }
  function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const amount = sen(form.amount);
    if (!amount)
      return controls.toast(
        "Enter a positive RM amount with up to two decimal places.",
      );
    const item = { ...form, amount, id: editing.id || crypto.randomUUID() };
    commit([item, ...records.filter((r) => r.id !== item.id)]);
    if (filter && filter !== item.title) select(item.title);
    if (month && !item.date.startsWith(month)) when(item.date.slice(0, 7));
  }
  return (
    <>
      <div className="line wrap">
        <select
          aria-label="Filter game"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All games</option>
          {options}
        </select>
        <input
          type="month"
          aria-label="Filter month"
          value={month}
          max={today.slice(0, 7)}
          onChange={(e) => when(e.target.value)}
        />
        {month && <button onClick={() => when("")}>All time</button>}
        <div className="spacer" />
        <button
          className="primary"
          disabled={!titles.length}
          onClick={() =>
            edit({
              title: filter || runningGame(games)?.title || titles[0],
              date: today,
            })
          }
        >
          <Plus />
          Add purchase
        </button>
      </div>
      <Metrics
        values={[
          [Wallet, "Total spent", money(total)],
          [CalendarDays, "Purchases", rows.length],
          [
            Timer,
            "Cost per hour",
            time && !hidden() ? money((total * 3600) / time) : "—",
          ],
        ]}
      />
      {editing && (
        <form
          key={editing.id || "new"}
          onSubmit={submit}
          className="panel cpForm"
        >
          <h2>{editing.id ? "Edit" : "New"} purchase</h2>
          <label>
            Game
            <select name="title" defaultValue={editing.title}>
              {options}
            </select>
          </label>
          <label>
            Amount (RM)
            <input
              name="amount"
              required
              inputMode="decimal"
              placeholder="0.00"
              defaultValue={
                editing.amount ? (editing.amount / 100).toFixed(2) : ""
              }
            />
          </label>
          <label>
            Date
            <input
              name="date"
              type="date"
              required
              min="1970-01-01"
              max={today}
              defaultValue={editing.date}
            />
          </label>
          <label>
            Category
            <select name="category" defaultValue={editing.category}>
              {[
                "Game",
                "Gacha",
                "Subscription",
                "Battle pass",
                "DLC",
                "Cosmetics",
                "Other",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Note
            <input
              name="note"
              maxLength={100}
              defaultValue={editing.note}
              placeholder="Optional"
            />
          </label>
          <div className="line wrap">
            <button className="primary">Save purchase</button>
            <button type="button" onClick={() => edit(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <section className="panel">
        <h2>Purchase history</h2>
        <p>Manually entered in Malaysian ringgit. Saved on this PC only.</p>
        {!rows.length && <p>No purchases in this selection.</p>}
        {rows
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((r) => (
            <div className="cpRow" key={r.id}>
              <Art
                game={
                  games.find((g) => g.title === r.title) || { title: r.title }
                }
              />
              <div style={{ flex: 1 }}>
                <b>{r.title}</b>
                <br />
                <small>
                  {r.date} · {r.category} {r.note}
                </small>
              </div>
              <b>{money(r.amount)}</b>
              {removing === r.id ? (
                <>
                  <button
                    className="primary"
                    onClick={() => commit(records.filter((x) => x.id !== r.id))}
                  >
                    Confirm delete
                  </button>
                  <button onClick={() => remove(null)}>Keep</button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      remove(null);
                      edit(r);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    aria-label={"Delete " + r.title + " purchase"}
                    onClick={() => remove(r.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          ))}
      </section>
    </>
  );
}
function Calendar({ games, now, page, controls }) {
  const current = new Date(now * 1000).getFullYear(),
    [year, set] = useState(current),
    [month, pick] = useState(0);
  const [start, end] = period(year, month);
  const data = summarize(games, start, end, now);
  return (
    <>
      <div className="line wrap">
        <button
          disabled={year <= 1970}
          aria-label="Previous year"
          onClick={() => set(year - 1)}
        >
          <ChevronLeft />
        </button>
        <b>{year}</b>
        <button
          disabled={year >= current}
          aria-label="Next year"
          onClick={() => set(year + 1)}
        >
          <ChevronRight />
        </button>
        {page === "Wrapped" && (
          <select
            aria-label="Recap month"
            value={month}
            onChange={(e) => pick(Number(e.target.value))}
          >
            <option value={0}>Full year</option>
            {months.map((m, i) => (
              <option key={i} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        )}
      </div>
      <Metrics
        values={[
          [Timer, "Playtime", playtime(data.total)],
          [CalendarDays, "Active days", data.days.size],
          [Flame, "Best streak", quantity(data.best,"day")],
        ]}
      />
      {page === "Heatmap" ? (
        <Heat key={year} data={data} year={year} today={dayOf(now)} />
      ) : (
        <Wrapped
          data={data}
          label={(month ? months[month - 1] + " " : "") + year}
          controls={controls}
        />
      )}
    </>
  );
}
export function Companion(props) {
  const View =
    props.page === "Now Playing"
      ? Playing
      : props.page === "Spending"
        ? Spending
        : Calendar;
  return (
    <div className="companion">
      <View {...props} />
    </div>
  );
}
