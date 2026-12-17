import { invoke, isTauri } from "@tauri-apps/api/core";
import catalog from "./catalog.json";
import { midnight, type Data, type Session, type Game } from "./stats";
export const native = isTauri();
export type Process = { exe: string; path: string | null };
export const supported: Game[] = catalog.map(([steam, title, exe], i) => ({
  id: -(i + 1),
  title: String(title),
  exe: String(exe),
  path: null,
  steam: Number(steam),
  pinned: false,
  enabled: true,
}));
export function sample(): Data {
  const games = supported
    .slice(0, 12)
    .map((g, i) => ({ ...g, id: i + 1, pinned: [1, 2, 4, 5].includes(i + 1) }));
  const now = Math.floor(Date.now() / 1000);
  const sessions: Session[] = [];
  let seed = 716;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (game: number, end: number, mins: number) =>
    sessions.push({ game, start: end - 60 * mins, end, live: false });
  const last = now - 47 * 60;
  add(1, last, 133);
  add(2, last - 15000, 80);
  add(3, last - 82000, 112);
  add(4, last - 95000, 49);
  add(5, last - 161000, 126);
  add(6, last - 245000, 58);
  for (let day = 4; day < 480; day++) {
    const n =
      day < 16
        ? [1, 3, 1, 0, 2, 3, 0, 1, 2, 3, 1, 2][day - 4]
        : rand() < 0.39
          ? 0
          : Math.ceil(rand() * 2);
    for (let j = 0; j < n; j++) {
      add(
        1 + Math.floor(rand() * (day < 30 ? 8 : 12)),
        midnight(now, day) + (12 + j * 5) * 3600,
        Math.floor(25 + rand() * 145),
      );
    }
  }
  sessions.sort((a, b) => b.end - a.end);
  return { games, sessions, tracking: true };
}

let demo: Data;
const demoKey = "playtrace.demo.v1";
export async function read(): Promise<Data> {
  if (native) return invoke<Data>("snapshot");
  if (!demo)
    demo = JSON.parse(localStorage.getItem(demoKey) ?? "null") ?? sample();
  return demo;
}
function store(next: Data) {
  demo = next;
  localStorage.setItem(demoKey, JSON.stringify(demo));
}
export async function changeGame({ id, pinned, enabled }: Game) {
  if (native) return invoke("change_game", { id, pinned, enabled });
  store({
    ...demo,
    games: demo.games.map((g) => (g.id === id ? { ...g, pinned, enabled } : g)),
  });
}
export async function addGame(game: Omit<Game, "id" | "pinned" | "enabled">) {
  if (native) return invoke("add_game", { ...game });
  if (demo.games.some((g) => g.exe === game.exe.toLowerCase()))
    throw Error("That executable is already in your library.");
  store({
    ...demo,
    games: [
      ...demo.games,
      { ...game, id: demo.games.length + 1, pinned: false, enabled: true },
    ],
  });
}
export async function setTracking(enabled: boolean) {
  if (native) return invoke("set_tracking", { enabled });
  store({ ...demo, tracking: enabled });
}
export async function running() {
  return native ? invoke<Process[]>("running") : [];
}
export function match(exe: string) {
  return catalog.find((row) => row.slice(2).includes(exe.toLowerCase()));
}
