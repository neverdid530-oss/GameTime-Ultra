import { displayTitle } from "./titles.js";
// An event sweep counts overlapping game sessions separately, as the dashboard does.
function timed(title, kind, events, goals) {
  const changes = [];
  for (const { begin, end } of events) {
    changes.push([begin, 1], [end, -1]);
  }
  changes.sort((a, b) => a[0] - b[0]);
  let sum = 0,
    active = 0,
    previous = 0,
    index = 0;
  const times = [];
  for (const [time, delta] of changes) {
    const elapsed = (time - previous) * active;
    while (index < goals.length && sum + elapsed >= goals[index] * 3600) {
      times.push(previous + (goals[index] * 3600 - sum) / active);
      index++;
    }
    sum += elapsed;
    active += delta;
    previous = time;
  }
  return makeRow(title, kind, goals, times, sum / 3600, "h");
}
function makeRow(title, kind, goals, times, value, unit) {
  return {
    title,
    kind,
    value,
    unit,
    levels: goals.map((goal, i) => ({
      title,
      kind,
      goal,
      unit,
      at: times[i] ?? null,
      ratio: Math.min(value / goal, 1),
      left: Math.max(0, goal - value),
    })),
  };
}
export function achievements(games, now = new Date()) {
  const current = +now / 1000;
  const start = +new Date(now.getFullYear(), now.getMonth(), 1) / 1000;
  const log = [],
    starts = [],
    ladders = [];
  for (const game of games.filter((g) => !g.app)) {
    const sessions = game.sessions
      .map(([a, b]) => ({ begin: a, end: Math.min(b, current) }))
      .filter((x) => x.end > x.begin);
    if (sessions.length)
      starts.push(sessions.reduce((n, s) => Math.min(n, s.begin), Infinity));
    log.push(...sessions);
    ladders.push(
      timed(displayTitle(game), "game", sessions, [1, 5, 10, 25, 50, 100, 250]),
    );
  }
  log.sort((a, b) => a.begin - b.begin);
  starts.sort((a, b) => a - b);
  const monthly = log
    .filter((s) => s.end > start)
    .map((s) => ({ ...s, begin: Math.max(start, s.begin) }));
  const sessions = [1, 10, 25, 50, 100, 250, 500, 1000],
    titles = [1, 3, 5, 10, 25, 50, 100, 200];
  const days = new Map();
  for (const { begin, end } of log) {
    let cursor = begin;
    while (cursor < end) {
      const d = new Date(cursor * 1000);
      const day =
        Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
      if (!days.has(day)) days.set(day, cursor);
      cursor =
        new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() /
        1000;
      if (!Number.isFinite(cursor)) break;
    }
  }
  const goals = [3, 7, 14, 30, 60, 100],
    unlocks = [];
  let previous = -2,
    best = 0,
    streak = 0;
  for (const [day, time] of days) {
    streak = day === previous + 1 ? streak + 1 : 1;
    previous = day;
    best = Math.max(best, streak);
    if (goals[unlocks.length] === streak) unlocks.push(time);
  }
  const milestones = [
    timed(
      "Lifetime playtime",
      "lifetime",
      log,
      [10, 50, 100, 250, 500, 1000, 2500, 5000],
    ),
    timed("Monthly quests", "monthly", monthly, [10, 25, 50, 100, 200]),
    makeRow(
      "Gaming sessions",
      "sessions",
      sessions,
      sessions.map((g) => log[g - 1]?.begin),
      log.length,
      "",
    ),
    makeRow(
      "Games played",
      "games",
      titles,
      titles.map((g) => starts[g - 1]),
      starts.length,
      "",
    ),
    makeRow("Best gaming streak", "streak", goals, unlocks, best, " days"),
  ];
  return {
    milestones,
    ladders: ladders.sort(
      (a, b) => b.value - a.value || a.title.localeCompare(b.title),
    ),
  };
}
export function milestoneSummary(rows) {
  const levels = rows.flatMap((r) => r.levels);
  const earned = levels
    .filter((l) => l.at !== null)
    .sort((a, b) => b.at - a.at);
  const next = rows
    .map((r) => r.levels.find((l) => l.at === null))
    .filter(Boolean)
    .sort((a, b) => b.ratio - a.ratio);
  return { earned, next, total: levels.length };
}
