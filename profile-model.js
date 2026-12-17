import { dayOf } from "./history-model.js";
export const genres = [
  "Action RPG",
  "Adventure",
  "RPG",
  "Strategy",
  "Shooter",
  "Simulation",
  "Platformer",
  "Racing",
  "Puzzle",
  "Other",
];
export const states = ["Backlog", "Playing", "Completed", "On hold", "Dropped"];
const known = {
  "Wuthering Waves": "Action RPG",
  "Cyberpunk 2077": "Action RPG",
  "Honkai Star Rail": "RPG",
  "Genshin Impact": "Action RPG",
  "Red Dead Redemption 2": "Adventure",
  "Elden Ring": "Action RPG",
};
export function genreOf(g) {
  return g.genre || known[g.title] || "Unassigned";
}
export function stateOf(g) {
  return g.done
    ? "Completed"
    : g.shelf || (g.sessions.length ? "Playing" : "Backlog");
}
export function identity(games) {
  const totals = new Map(),
    times = [0, 0, 0, 0];
  let finished = 0,
    hours = 0,
    played = 0,
    sessions = 0;
  for (const g of games) {
    if (g.app) continue;
    if (g.done) finished++;
    if (!g.sessions.length) continue;
    played++;
    for (const [a, b] of g.sessions) {
      if (b <= a) continue;
      const n = (b - a) / 3600;
      hours += n;
      sessions++;
      times[Math.floor(new Date(a * 1000).getHours() / 6)]++;
      const genre = genreOf(g);
      totals.set(genre, (totals.get(genre) || 0) + n);
    }
  }
  const xp = Math.floor(hours * 10) + played * 50 + finished * 100;
  const level = 1 + Math.floor(xp / 500);
  const peak = times.indexOf(Math.max(...times));
  return {
    xp,
    level,
    played,
    finished,
    sessions,
    rank: ["Rookie", "Explorer", "Vanguard", "Champion", "Legend"][
      Math.min(4, Math.floor((level - 1) / 5))
    ],
    style: !sessions
      ? "New player"
      : ["Night owl", "Early bird", "Afternoon player", "Evening player"][peak],
    average: sessions ? (hours * 3600) / sessions : 0,
    genres: [...totals.entries()].sort((a, b) => b[1] - a[1]),
  };
}
export function memories(games, now) {
  const rows = [],
    date = new Date(now * 1000);
  for (const g of games) {
    if (g.app || !g.sessions.length) continue;
    let first = Infinity,
      best = 0,
      record;
    for (const [a, b] of g.sessions) {
      first = Math.min(first, a);
      if (b - a > best) {
        best = b - a;
        record = a;
      }
    }
    rows.push({ g, time: first, kind: "First session" });
    if (best && record !== first)
      rows.push({ g, time: record, kind: "Longest session", seconds: best });
    const then = new Date(first * 1000);
    const ann = new Date(date.getFullYear(), then.getMonth(), then.getDate());
    const years = date.getFullYear() - then.getFullYear();
    if (years > 0 && dayOf(+ann / 1000) <= dayOf(now))
      rows.push({ g, time: +ann / 1000, kind: years + " year anniversary" });
  }
  return rows.sort((a, b) => b.time - a.time);
}
export function restoreStorage(store, next) {
  const old = Object.fromEntries(
    Object.keys(store).map((k) => [k, store.getItem(k)]),
  );
  function apply(data) {
    store.clear();
    for (const [k, v] of Object.entries(data)) store.setItem(k, v);
  }
  try {
    apply(next);
  } catch (e) {
    apply(old);
    throw e;
  }
  return () => apply(old);
}
