export const MIDNIGHT = "Midnight Kawaii";
export const PINK = "#ff82cb";
export const GOLD = "#efbf60";
export function themeDefaults(storage) {
  if (storage.accent || storage.background) return "Dusk";
  return storage.preferences ? "Dark" : "Eclipse";
}
export function themePalette(theme) {
  if(theme==="Eclipse")return {midnight:false,defaultAccent:"#c08aff",accentKey:"eclipseAccent",wallpaperKey:"eclipseWallpaper"};
  const midnight = theme === MIDNIGHT || theme === "Neko Midnight";
  return {
    midnight,
    defaultAccent: theme === "Neko Cloud" ? "#ab85ed" : midnight ? PINK : GOLD,
    accentKey: theme.startsWith("Neko")
      ? theme + "Accent"
      : midnight
        ? "midnightAccent"
        : "accent",
    wallpaperKey: midnight ? "midnightWallpaper" : "background",
  };
}
