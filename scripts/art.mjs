// Cache Steam's published artwork for the starter library. The tracker also works offline.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const games = JSON.parse(readFileSync("src/catalog.json", "utf8")).slice(0, 12);
mkdirSync("public/art", { recursive: true });
for (const [id] of games)
  for (const type of ["library_600x900", "library_hero"]) {
    const dest = "public/art/" + id + "-" + type + ".jpg";
    if (existsSync(dest)) continue;
    try {
      const image = execFileSync(
        "curl",
        [
          "-fsS",
          "--max-time",
          "8",
          "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
            id +
            "/" +
            type +
            ".jpg",
        ],
        { maxBuffer: 4000000 },
      );
      if (image[0] === 255 && image[1] === 216) writeFileSync(dest, image);
    } catch {
      console.warn(
        "Steam artwork unavailable. Using online artwork or placeholders.",
      );
      process.exit(0);
    }
  }
