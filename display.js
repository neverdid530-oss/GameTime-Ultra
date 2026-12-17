import { duration } from "./stats.js";
let view = {};
export function setDisplay(settings) {
  view = settings;
}
export function hidden() {
  return view.visibility === "Hide all" || view.visibility === "Running only";
}
export function locale() {
  return view.region || undefined;
}
export function number(value) {
  return value.toLocaleString(locale(), { maximumFractionDigits: 1 });
}
export function formatDate(t) {
  return new Date(t * 1000).toLocaleDateString(locale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function clock(t) {
  return new Date(t * 1000).toLocaleTimeString(locale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12:
      view.clock === "12-hour"
        ? true
        : view.clock === "24-hour"
          ? false
          : undefined,
  });
}
export function playtime(seconds, game) {
  if (view.visibility === "Hide all") return "•••";
  if (view.visibility === "Running only") {
    if (!game?.live || game.active_seconds == null) return "•••";
    seconds = game.active_seconds;
  }
  if (view.days && seconds >= 86400)
    return (
      number(Math.floor(seconds / 86400)) +
      "d " +
      Math.floor((seconds % 86400) / 3600) +
      "h " +
      Math.floor((seconds % 3600) / 60) +
      "m"
    );
  return duration(seconds);
}
export function coverWidth() {
  return { Standard: 420, Sharp: 640, Sharpest: 900 }[view.quality] || 420;
}
const ms = {
  "Player hub": "Profil pemain",
  "Now Playing": "Sedang dimainkan",
  Heatmap: "Peta haba",
  Wrapped: "Sorotan",
  Spending: "Perbelanjaan",
  Overview: "Ringkasan",
  Games: "Permainan",
  Apps: "Aplikasi",
  Processes: "Proses",
  Discovered: "Ditemui",
  History: "Sejarah",
  Insights: "Analisis",
  Achievements: "Pencapaian",
  "Launcher accounts": "Akaun pelancar",
  Appearance: "Penampilan",
  Settings: "Tetapan",
  Overlay: "Tindanan",
  Library: "Koleksi",
  Preferences: "Keutamaan",
  General: "Umum",
  Tracking: "Penjejakan",
  Archive: "Arkib",
  About: "Perihal",
  Today: "Hari ini",
  "7 days": "7 hari",
  "30 days": "30 hari",
  "90 days": "90 hari",
  "1 year": "1 tahun",
  "All time": "Semua",
};
export function navLabel(name) {
  return view.language === "ms" ? ms[name] || name : name;
}
