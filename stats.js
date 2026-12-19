import { displayTitle } from "./titles.js";
export const ranges = [
  "Today",
  "7 days",
  "30 days",
  "90 days",
  "1 year",
  "All time",
];
export function start(range, now = new Date()) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (range === 5) return 0;
  if (range === 4) {
    const m = date.getMonth();
    date.setFullYear(date.getFullYear() - 1);
    if (date.getMonth() === m) date.setDate(date.getDate() + 1);
  } else date.setDate(date.getDate() - [0, 6, 29, 89][range]);
  return date.getTime() / 1000;
}
export function stats(games, from, to) {
  return games
    .map((game) => {
      const spans = game.sessions
        .map(([a, b]) => Math.min(to, b) - Math.max(a, from))
        .filter((n) => n > 0);
      return {
        ...game,
        count: spans.length,
        time: spans.reduce((a, b) => a + b, 0),
      };
    })
    .sort((a, b) => b.time - a.time);
}
export function recommend(games, minutes) {
  return games
    .filter((g) => !g.done && !g.live)
    .map((g) => {
      const left = g.goal ? Math.max(0, g.goal * 3600 - g.elapsed) : Infinity;
      const avg = g.sessions.length ? g.elapsed / g.sessions.length : 0;
      const fit = left > 0 && left <= minutes * 60;
      const diff = avg ? Math.abs(avg - minutes * 60) : minutes * 60;
      const score = fit ? 1000000 - left : -diff;
      const why = fit
        ? Math.ceil(left / 60) + " min to your target"
        : avg
          ? "Typical session · " + Math.ceil(avg / 60) + " min"
          : "Try a new game";
      return { ...g, score, why };
    })
    .sort((a, b) => b.score - a.score);
}

export const starter = [
  "Wuthering Waves",
  "Cyberpunk 2077",
  "Red Dead Redemption 2",
  "Elden Ring",
  "Genshin Impact",
  "Honkai Star Rail",
];
export function last(g) {
  return g.sessions[0]?.[1] || 0;
}
export function filterLibrary(games, query, filter, sort) {
  const search = query.trim().toLowerCase();
  const byTitle = (a, b) =>
    displayTitle(a).localeCompare(displayTitle(b), undefined, { numeric: true });
  const order = {
    "Last played": (a, b) =>
      Number(b.live) - Number(a.live) ||
      last(b) - last(a) ||
      (starter.indexOf(a.title) + 1 || 99) -
        (starter.indexOf(b.title) + 1 || 99),
    Playtime: (a, b) => b.time - a.time,
    Sessions: (a, b) => b.count - a.count,
    Name: byTitle,
  };
  return games
    .filter(
      (g) =>
        (displayTitle(g) + " " + g.title + " " + g.exe).toLowerCase().includes(search) &&
        {
          All: true,
          Favorites: g.favorite,
          Running: g.live,
          "Not used": !g.live && !g.sessions.length,
          "Not played": !g.live && !g.sessions.length,
          Finished: g.done,
        }[filter],
    )
    .sort((a, b) => (order[sort] || order.Name)(a, b) || byTitle(a, b));
}
export function history(games, from, to) {
  return games
    .flatMap((g) =>
      g.sessions.map(([a, b]) => ({
        game: g,
        begin: Math.max(a, from),
        end: Math.min(b, to),
      })),
    )
    .filter((s) => s.end > s.begin)
    .sort((a, b) => b.begin - a.begin);
}
export function weekBuckets(entries) {
  const result = Array(7).fill(0);
  for (const { begin, end } of entries) {
    let cursor = begin;
    while (cursor < end) {
      const d = new Date(cursor * 1000),
        idx = (d.getDay() + 6) % 7;
      d.setHours(24, 0, 0, 0);
      const next = Math.min(end, +d / 1000);
      if (next <= cursor) break;
      result[idx] += next - cursor;
      cursor = next;
    }
  }
  return result;
}
export function duration(t) {
  const value = Math.max(0, Math.floor(t));
  if (!value) return "0m";
  if (value < 60) return value + "s";
  if (value < 3600)
    return (
      Math.floor(value / 60) +
      "m" +
      (value % 60 ? " " + (value % 60) + "s" : "")
    );
  return (
    Math.floor(value / 3600) + "h " + Math.floor((value % 3600) / 60) + "m"
  );
}
