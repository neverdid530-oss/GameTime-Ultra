import { dayOf, midnight } from "./history-model.js";
export function gameAccent(title) {
  const colors = [
    "#ff96c0",
    "#9fb5ff",
    "#77dfce",
    "#f8bd76",
    "#c9a1ff",
    "#83d3ff",
    "#ff9999",
    "#93dea4",
  ];
  return colors[
    Array.from(title).reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 0) %
      colors.length
  ];
}
export function runningGame(games) {
  return games
    .filter((g) => g.live && !g.archived)
    .sort(
      (a, b) =>
        (a.active_seconds ?? Infinity) - (b.active_seconds ?? Infinity) ||
        a.title.localeCompare(b.title),
    )[0];
}
export function period(year, month = 0) {
  const first = month ? month - 1 : 0;
  return [
    dayOf(+new Date(year, first, 1) / 1000),
    dayOf(+new Date(year, month || 12, 1) / 1000) - 1,
  ];
}
export function sen(str) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(str)) return 0;
  const [r, c = ""] = str.split(".");
  return Number(r) * 100 + Number(c.padEnd(2, "0"));
}
export function spending(records, title, month) {
  const rows = records.filter(
    (r) => (!title || r.title === title) && r.date.startsWith(month),
  );
  return { rows, total: rows.reduce((s, r) => s + r.amount, 0) };
}
export function intensity(seconds) {
  return !seconds
    ? 0
    : seconds < 1800
      ? 1
      : seconds < 3600
        ? 2
        : seconds < 10800
          ? 3
          : 4;
}

// Only the current run contributes, even if the same game was opened earlier today.
export function sessionToday(game, now) {
  if (!game.live || game.active_seconds == null) return 0;
  const recorded = game.active_seconds;
  const lastSample = recorded > 0 ? game.sessions[0]?.[1] ?? now : now;
  const elapsed = recorded + Math.min(7, Math.max(0, now - lastSample));
  return Math.min(elapsed, now - midnight(dayOf(now)));
}
