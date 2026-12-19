// Day numbers represent local calendar dates. The gap between two midnights can be 23 or 25 hours.
import { history } from "./stats.js";
const dayMs = 86400000;
export function dayOf(time) {
  const d = new Date(time * 1000);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / dayMs;
}
export function midnight(day) {
  const d = new Date(day * dayMs);
  return (
    new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime() /
    1000
  );
}
export function iso(day) {
  return new Date(day * dayMs).toISOString().slice(0, 10);
}
export function bounds(range, today, first, custom) {
  const month = new Date(today * dayMs);
  switch (range) {
    case "Pick dates":
      return custom;
    case "Today":
      return [today, today];
    case "This month":
      return [today - month.getUTCDate() + 1, today];
    case "7 days":
      return [today - 6, today];
    case "30 days":
      return [today - 29, today];
    case "90 days":
      return [today - 89, today];
    case "1 year": {
      const m = month.getUTCMonth();
      month.setUTCFullYear(month.getUTCFullYear() - 1);
      return [
        month.getTime() / dayMs + (m === month.getUTCMonth() ? 1 : 0),
        today,
      ];
    }
    default:
      return [Math.min(first, today), today];
  }
}

export function summarize(games, start, finish, now) {
  const from = midnight(start),
    to = Math.min(now, midnight(finish + 1));
  const log = history(games, from, to);
  const days = new Map(),
    totals = new Map();
  let longest = null,
    total = 0,
    roll = 0;
  for (const [index, row] of log.entries()) {
    const { game, begin, end } = row;
    const time = end - begin;
    total += time;
    if (!longest || time > longest.seconds)
      longest = { game, seconds: time, begin };
    if (roll === index && game === log[0].game) roll++;
    const g = totals.get(game.title) || { game, time: 0, count: 0 };
    g.time += time;
    g.count++;
    totals.set(game.title, g);
    let cursor = begin;
    while (cursor < end) {
      const day = dayOf(cursor),
        next = Math.min(end, midnight(day + 1));
      if (next <= cursor) break;
      const entry = days.get(day) || { day, seconds: 0, titles: new Map() };
      entry.seconds += next - cursor;
      entry.titles.set(
        game.title,
        (entry.titles.get(game.title) || 0) + next - cursor,
      );
      days.set(day, entry);
      cursor = next;
    }
  }
  const ordered = [...days.values()].sort((a, b) => a.day - b.day);
  let previous = null,
    run = 0,
    best = 0,
    bestEnd = null,
    busiest = null;
  for (const row of ordered) {
    run = previous !== null && row.day === previous + 1 ? run + 1 : 1;
    previous = row.day;
    if (run >= best) {
      best = run;
      bestEnd = row.day;
    }
    if (!busiest || row.seconds > busiest.seconds) busiest = row;
  }
  const current = previous !== null && previous >= finish - 1 ? run : 0;
  const ranking = [...totals.values()].sort(
    (a, b) => b.time - a.time || a.game.title.localeCompare(b.game.title),
  );
  return {
    from,
    to,
    log,
    days,
    total,
    rank: ranking,
    longest,
    busiest,
    roll,
    current,
    best,
    bestEnd,
    first: log.at(-1)?.begin,
  };
}

// Bound chart size on long histories while preserving each game's contribution.
export function columns(days, start, end, limit = 30) {
  const count = end - start + 1;
  if (count <= 0) return [];
  const step = Math.max(1, Math.ceil(count / limit));
  const buckets = Array.from({ length: Math.ceil(count / step) }, (_, i) => ({
    start: start + step * i,
    end: Math.min(end, start + step * (i + 1) - 1),
    seconds: 0,
    titles: new Map(),
  }));
  for (const d of days.values()) {
    if (d.day < start || d.day > end) continue;
    const b = buckets[Math.floor((d.day - start) / step)];
    b.seconds += d.seconds;
    for (const [name, sec] of d.titles)
      b.titles.set(name, (b.titles.get(name) || 0) + sec);
  }
  return buckets;
}

// Split only the display rows. A session crossing midnight still counts once.
export function journalDays(log, today) {
  const groups = new Map();
  for (const {game,begin,end} of log) {
    const latest = game.sessions[0];
    const live = game.live && game.active_seconds != null && latest &&
      latest[1] === end && latest[0] <= begin;
    for (let cursor=begin; cursor<end;) {
      const day=dayOf(cursor);
      const stop=Math.min(end,midnight(day+1));
      if (stop<=cursor) break;
      if (!groups.has(day)) groups.set(day,{day,seconds:0,rows:[]});
      const group=groups.get(day);
      group.seconds+=stop-cursor;
      group.rows.push({game,begin:cursor,end:stop,live:!!live && day===today && stop===end});
      cursor=stop;
    }
  }
  return [...groups.values()].sort((a,b)=>b.day-a.day);
}
