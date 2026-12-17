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
