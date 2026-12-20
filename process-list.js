export const silverClient = exe => exe.toLowerCase() === "silverpalaceclient-win64-shipping.exe";
const labels = new Map(
  Object.entries({
    "silverpalaceclient-win64-shipping.exe": "Silver Palace",
    "silverpalaceclient.exe": "Silver Palace launcher",
    "chrome.exe": "Google Chrome",
    "msedge.exe": "Microsoft Edge",
    "explorer.exe": "Windows Explorer",
    "taskmgr.exe": "Task Manager",
    "firefox.exe": "Firefox",
    "discord.exe": "Discord",
    "steam.exe": "Steam",
    "spotify.exe": "Spotify",
    "code.exe": "Visual Studio Code",
    "obs64.exe": "OBS Studio",
    "steamwebhelper.exe": "Steam Client WebHelper",
    "gametime-ultra.exe": "GameTime Ultra",
  }),
);
export function processTitle(exe) {
  const base = exe
    .replace(/\.exe$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return (
    labels.get(exe.toLowerCase()) ||
    base.charAt(0).toUpperCase() + base.slice(1)
  );
}
export function matchFiles(library) {
  const paths = new Map(),
    names = new Map();
  const normalize = (s) =>
    s.toLowerCase().replaceAll("/", String.fromCharCode(92));
  for (const g of library) {
    if (g.tracking_reset) continue;
    const path = "tracking_path" in g ? g.tracking_path : g.path;
    if (path) paths.set(normalize(path), g);
    else names.set(g.exe.toLowerCase(), g);
  }
  return (exe, path) => {
    const exact = path && paths.get(normalize(path));
    if (exact) return exact;
    const match = names.get(exe.toLowerCase());
    if (
      path &&
      match &&
      !match.custom_tracking &&
      !match.app &&
      /^(wuthering\s*waves|wuwa)$/i.test(match.title) &&
      exe.toLowerCase() === "client-win64-shipping.exe" &&
      !/wuthering\s*waves/i.test(path)
    )
      return undefined;
    return match;
  };
}
export function processRows(samples, library, search, filter, sort, desc) {
  const term = search.trim().toLowerCase();
  const tracked = matchFiles(library);
  return samples
    .map((p) => {
      const match = tracked(p.exe, p.path);
      return { ...p, match, title: match?.alias || match?.title || processTitle(p.exe) };
    })
    .filter(
      (p) =>
        (filter === "All" || (filter === "New" ? !p.match : !!p.match)) &&
        (!term ||
          [p.title, p.match?.title || "", processTitle(p.exe), p.exe, p.path || "", ...p.pids].some((value) =>
            String(value).toLowerCase().includes(term),
          )),
    )
    .sort((a, b) => {
      const diff =
        sort === "name"
          ? a.title.localeCompare(b.title)
          : sort === "pid"
            ? a.pids[0] - b.pids[0]
            : a[sort] - b[sort];
      return (
        (desc ? -1 : 1) * diff ||
        a.exe.localeCompare(b.exe) ||
        a.pids[0] - b.pids[0]
      );
    });
}
export function memorySize(bytes) {
  return bytes >= 1024 ** 3
    ? (bytes / 1024 ** 3).toFixed(2) + " GB"
    : (bytes / 1024 ** 2).toFixed(1) + " MB";
}
