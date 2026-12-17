# GameTime Ultra • v1.0.0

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

## Future versions

- v1.1 • background images, library editing and SteamGridDB artwork
- v1.2 • death counter, configurable hotkeys and optional overlay
- v1.3 • completion estimates, HowLongToBeat links and recommendations by available time

These are proposed milestones. v1.0 does not include them.
