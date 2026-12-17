export const MIDNIGHT = "Midnight Kawaii";
export const PINK = "#ff82cb";
export const GOLD = "#efbf60";
export function themeDefaults(storage) {
  if (storage.accent || storage.background) return "Dusk";
  return storage.preferences ? "Dark" : MIDNIGHT;
}
export function themePalette(theme) {
  const midnight = theme === MIDNIGHT;
  return {
    midnight,
    defaultAccent: midnight ? PINK : GOLD,
    accentKey: midnight ? "midnightAccent" : "accent",
    wallpaperKey: midnight ? "midnightWallpaper" : "background",
  };
}
