// Only the presentation layer uses aliases. SQLite and IPC keep the original key.
export function displayTitle(game) {
  return game.alias || game.title;
}

export function savedTitle(title) {
  if (!title) return title;
  return JSON.parse(localStorage.getItem("game:" + title) || "{}").alias || title;
}

export function renameTitle(storage, games, title, input) {
  const name = input.trim();
  if (!name || name.length > 100) throw Error("Enter a title of 1–100 characters.");
  const fold = s => s.normalize("NFKC").toLowerCase();
  if (name !== title && games.some(g => g.title !== title &&
      [g.title, displayTitle(g)].some(other => fold(other) === fold(name)))) {
    throw Error("Another game already uses this title.");
  }
  const key = "game:" + title;
  const meta = JSON.parse(storage.getItem(key) || "{}");
  if (name === title) delete meta.alias;
  else meta.alias = name;
  storage.setItem(key, JSON.stringify(meta));
}

export function timerLabel(game, paused) {
  const target = game.custom_tracking || !game.launcher
    ? game.tracking_path || game.exe
    : game.automatic_client;
  if (game.tracking_reset) return "Off · Set a process or resume automatic tracking";
  if (paused) return "Paused";
  if (game.live && game.matched_client) return "Tracking · " + game.matched_client;
  if (game.live) return "Detecting game process…";
  if (game.launcher && !game.custom_tracking) return "Launcher excluded · Waiting for " + (target || "game client");
  return "Waiting for " + (target || "game client");
}
