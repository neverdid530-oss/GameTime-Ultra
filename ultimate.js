export function activity(games, start, end) {
  const events = [];
  for (const game of games)
    for (const [a, b] of game.sessions) {
      const x = Math.max(a, start),
        y = Math.min(b, end);
      if (y > x) events.push([x, 1], [y, -1]);
    }
  let depth = 0,
    last = start,
    total = 0;
  for (const [time, step] of events.sort((a, b) => a[0] - b[0])) {
    if (depth) total += time - last;
    depth += step;
    last = time;
  }
  return total;
}
export const fonts = [
  "Nunito",
  "Inter",
  "Space",
  "Segoe UI",
  "Poppins",
  "Manrope",
  "Outfit",
  "Quicksand",
  "JetBrains Mono",
  "Consolas",
  "Georgia",
];
export const hours = (n) =>
  Math.floor(n / 3600) + "h " + Math.floor((n % 3600) / 60) + "m";
