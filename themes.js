export const MIDNIGHT = "Midnight Kawaii";
export const PINK = "#ff82cb";
export const GOLD = "#efbf60";
export function themeDefaults(storage) {
  if (storage.accent || storage.background) return "Dusk";
  return storage.preferences ? "Dark" : "Eclipse";
}
export function themePalette(theme) {
  if (Object.hasOwn(scenes,theme)) return {midnight:false, defaultAccent:scenes[theme][0], accentKey:theme+"Accent", wallpaperKey:theme+"Wallpaper"};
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

export const scenes = {
  "Sakura Bunny": ["#ff9dbf", "#291730", "#914962", "#fff1f6"],
  "Lantern Fox": ["#ffb467", "#24152c", "#a84538", "#ff8a47"],
  "Frog Pond": ["#aeed87", "#092728", "#277c69", "#93d868"],
  "Orbit Bot": ["#69eaff", "#101936", "#424695", "#bfdaff"],
  "Polar Penguin": ["#8ad8ff", "#0c2542", "#387faa", "#263a63"],
  "Honey Bear": ["#ffd363", "#2d1b19", "#96592d", "#dc9250"],
  "Moon Owl": ["#cba5ff", "#1b1539", "#694ca0", "#9972ca"],
};
