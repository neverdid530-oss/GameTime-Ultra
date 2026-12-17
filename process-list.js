const labels = new Map(
  Object.entries({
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
export function processRows(samples, library, search, filter, sort, desc) {
  const term = search.trim().toLowerCase();
  const tracked = new Map(library.map((g) => [g.exe.toLowerCase(), g]));
  return samples
    .map((p) => {
      const match = tracked.get(p.exe.toLowerCase());
      return { ...p, match, title: match?.title || processTitle(p.exe) };
    })
    .filter(
      (p) =>
        (filter === "All" || (filter === "New" ? !p.match : !!p.match)) &&
        (!term ||
          [p.title, p.exe, p.path || "", ...p.pids].some((value) =>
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
