# Playtrace v1.0

A Windows x64 desktop game tracker on the `playtrace-v1.0` branch of GameTime Ultra. Tauri 2 hosts a React + TypeScript interface. Rust monitors processes and records sessions in bundled SQLite. This edition has its own database and application ID.

![Dashboard with sample data](docs/dashboard.png)

## Start tracking

1. Extract the entire portable ZIP on Windows 10 or 11 x64. Keep `playtrace.exe` and `WebView2Loader.dll` together. The executable is unsigned. It needs the Microsoft Edge WebView2 Runtime.
2. Open Playtrace and leave it running or minimized. Start a [supported game](src/catalog.json) to add it automatically. The desktop app starts with no recorded history. Supported games are detection rules and do not indicate installed software.
3. For another title choose **Add game**. Browse for the actual game executable, select a running process or type its filename, e.g. `MyGame.exe`. Browse for an exact path. Filename rules match across folders. Each filename is unique. Windows can hide paths for protected processes. Use a name rule when a path is unavailable.
4. Click a game to see its history, pin it or disable its tracking. Open Settings for the global detection switch and accent colors. Closing the window stops the tracker.

**Ranges** apply to Play activity, Statistics and Sessions. Today begins at local midnight. The day ranges include today. One year begins the day after the same calendar date last year. All time uses recorded history. Sessions crossing a boundary contribute only time inside the window. The dashboard banner and library cards show lifetime totals.

## Tracking and data

The monitor checks for running processes every three seconds. It counts idle and background time and adds simultaneous games separately. Games running for less than a scan can be missed. Multiple copies of one game count once. Gaps longer than 15 seconds split sessions. Interrupted sessions close at their last checkpoint. Wuthering Waves requires a matching installation folder because its executable name is generic.

Back up `%LOCALAPPDATA%/app.playtrace.desktop/playtrace.sqlite3` while the app is closed. History and custom paths stay local. Steam artwork requests use numeric app IDs. During development and builds, the project caches starter artwork from Steam using curl if available. Other images load on demand with an offline fallback. Artwork belongs to the respective publishers. No Steam or SteamGridDB API key is needed.

## Development

Install Node.js 22.18+ or 24, Rust stable MSVC, Visual Studio C++ Build Tools with the Windows SDK, and WebView2. Follow the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for Windows.

```sh
npm ci
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --locked
npm run tauri dev
```

Use `npm run tauri build` for the Windows installer in `src-tauri/target/release/bundle/nsis`. The repository's Windows workflow also builds an installer on push. Use `npm run dev` for a browser demo with sample data and simulated settings. Browsers cannot inspect Windows processes. The Rust core tests also run on Linux.

For a Windows smoke test, bind a test entry to an ordinary desktop app, start it for 30 seconds, then exit it and wait six seconds. Confirm the session stops and remains after restarting Playtrace. Test a real game before relying on detection.

## Proposed next versions

- **v1.1** — Custom background images, editable game bindings and SteamGridDB.
- **v1.2** — Death counter, configurable hotkeys and optional overlay.
- **v1.3** — HowLongToBeat details and recommendations based on available time.
