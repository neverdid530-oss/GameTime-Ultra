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
