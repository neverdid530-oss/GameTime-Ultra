export interface Game {
  id: number;
  title: string;
  exe: string;
  path: string | null;
  steam: number;
  pinned: boolean;
  enabled: boolean;
}
export interface Session {
  game: number;
  start: number;
  end: number;
  live: boolean;
}
export interface Data {
  games: Game[];
  sessions: Session[];
  tracking: boolean;
}
export const ranges = [
  "Today",
  "7 days",
  "30 days",
  "90 days",
  "1 year",
  "All time",
] as const;
export type Range = (typeof ranges)[number];
export function midnight(now: number, days = 0) {
  const date = new Date(now * 1000);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.getTime() / 1000;
}
export function fromTime(range: Range, now: number) {
  if (range === "All time") return 0;
  if (range === "1 year") {
    const date = new Date(midnight(now) * 1000);
    const month = date.getMonth();
    date.setFullYear(date.getFullYear() - 1);
    // February 29 already rolls into March 1 when the previous year has no leap day.
    if (date.getMonth() === month) date.setDate(date.getDate() + 1);
    return date.getTime() / 1000;
  }
  return midnight(now, range === "Today" ? 0 : parseInt(range) - 1);
}
export function clip(sessions: Session[], from: number, to: number) {
  return sessions
    .filter(
      (s) => (s.end > from || (s.live && s.end === from)) && s.start <= to,
    )
    .map((s) => ({
      ...s,
      start: Math.max(s.start, from),
      end: Math.min(s.end, to),
    }));
}
export function total(sessions: Session[]) {
  return sessions.reduce((n, s) => n + s.end - s.start, 0);
}
export function stats(sessions: Session[]) {
  return [
    total(sessions),
    new Set(sessions.map((s) => s.game)).size,
    sessions.length,
  ];
}
export function buckets(sessions: Session[], range: Range, now: number) {
  const first =
    range === "All time"
      ? sessions.reduce((min, s) => Math.min(s.start, min), now)
      : fromTime(range, now);
  const span = Math.max(now - first, 1);
  const count = range === "7 days" ? 7 : range === "30 days" ? 15 : 12;
  const bounds = Array.from({ length: count + 1 }, (_, i) =>
    range === "7 days" || range === "30 days"
      ? midnight(now, (count - 1 - i) * (range === "7 days" ? 1 : 2))
      : first + (span * i) / count,
  );
  return bounds.slice(0, -1).map((from, i) => {
    const to = bounds[i + 1];
    const included = clip(sessions, from, to).filter(
      (s) => s.start < to || i === count - 1,
    );
    return { from, to, values: stats(included) };
  });
}
export function duration(seconds: number) {
  const s = Math.floor(Math.max(seconds, 0));
  if (s < 60) return s + "s";
  const h = Math.floor(s / 3600),
    m = Math.floor(s / 60) % 60;
  return (h ? h + "h " : "") + m + "m";
}
