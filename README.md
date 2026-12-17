# GameTime Ultra • v1.3.0

Windows x64 playtime tracker built with React, Tauri 2, Rust and bundled SQLite.

## Run the portable edition

Extract the entire Windows ZIP into one folder. Keep WebView2Loader.dll beside gametime-ultra.exe. Double-click the EXE. Windows 10/11 x64 and Microsoft Edge WebView2 Runtime required. This build is unsigned. Keep one instance open or minimized while you play. Closing the window stops tracking.

1. Launch a listed game. A pulse icon appears beside its name within a few seconds.
2. For another game, choose **Add game**, enter a title and select the game executable. Use the actual running game file instead of a launcher. To rebind a game, use its folder button and keep the title unchanged. Each executable filename is unique.
3. Use the pills to see local calendar periods including today. One year covers the past calendar year through today. All time includes only activity recorded by this app. Search narrows the table. Totals cover the full library. Use the three dots in the header to change accent colors.

## Detection and privacy

The six starter entries are detection rules, not an inventory of installed games. Five match executable names. Wuthering Waves matches Client-Win64-Shipping.exe in a path containing Wuthering Waves (spaces optional). Rebind if the executable or install folder differs. Custom selections match full paths. Windows may restrict paths for protected processes. No game injection or memory inspection.

The process scan runs every five seconds and only writes matching game sessions. It counts background and idle time while the process runs. Concurrent games contribute separately. Very short sessions may be missed. Sessions end at the last positive sample. Gaps exceeding 15 seconds split sessions to avoid counting sleep. A crash preserves the last checkpoint. Back up %APPDATA%/app.gametime.ultra/playtime.sqlite3 while closed before upgrades. The database includes custom paths. Keep it private.

## Develop on Windows

Install Rust stable MSVC, Visual Studio Build Tools with Desktop development with C++, WebView2 and Node.js 22. From the project root run

    npm ci
    npm test
    npm run tauri dev

Build the installer with npm run tauri build. Find it in src-tauri/target/release/bundle/nsis. GitHub Actions also builds the installer and runs the tests on Windows. To run Rust tests locally, build the frontend first with npm run build, then run cargo test --manifest-path src-tauri/Cargo.toml.

## Smoke test

Bind a test title to a known desktop program, run it for 30 seconds, close it and wait ten seconds. Check that its time stops, restart the tracker and verify the session persists. Repeat with your actual game.


## v1.3 controls and data

Close v1.0 before starting v1.3. The app reuses the same database and adds a deaths table. No export or import is needed.

### Phase 2 • Appearance

Choose Theme to pick an accent or background. Backgrounds are resized to fit 1920 × 1080. Click a game title, enter your [SteamGridDB API key](https://www.steamgriddb.com/profile/preferences/api) in the app and search. Check the matched name before choosing a portrait and saving. Change the search text if needed. The key stays in memory until exit. Only searches send the key to SteamGridDB. Images load from its CDN, so covers need internet access. Theme, cover URLs, shortcut preset, completion flags and time estimates use local WebView storage.

### Phase 3 • Death counter

Auto mode requires exactly one running game. Select a game to pin it manually until restart or until you return to Auto. The count belongs to that game across all sessions and date ranges. Ctrl + Shift + F9 adds one, Ctrl + Shift + F10 subtracts one. You can switch Ctrl to Alt or disable shortcuts. The on-screen +/- controls work independently. If a hotkey conflicts, select another preset. Click Show overlay and drag the translucent panel into position. Use windowed or borderless mode. Exclusive fullscreen may obscure it.

### Phase 4 • Time estimates and recommendations

Click a game and use Look up to open HowLongToBeat in your browser. Enter main-story hours manually and save. Clear the field for open-ended games. Initial estimates for Elden Ring, Cyberpunk 2077 and Red Dead Redemption 2 are snapshots from [NORVA's PC table](https://norva.pro/platform/pc.html) based on HowLongToBeat submissions. No live sync. The bar compares all recorded hours with the estimate and caps at 100%. Mark Finished separately to exclude completed games.

What to play prioritizes games whose estimated remaining time fits your budget and then typical session lengths close to it. Finished and running games are omitted. Another pick cycles through the ranked results. The starter list is included even if those games aren't installed.
