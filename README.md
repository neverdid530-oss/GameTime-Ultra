# GameTime Ultra • v3.3.12 Eclipse

Windows x64 playtime tracker built with React, Tauri 2, Rust and bundled SQLite.

## Install or upgrade

Close GameTime, back up `%APPDATA%\app.gametime.ultra\playtime.sqlite3` and run the x64 setup EXE. The unsigned installer targets Windows 10/11 with WebView2. Version 3.0 reuses the existing database, preferences and artwork. Leave GameTime open or minimized while playing. Closing stops tracking unless Close to system tray is enabled. Use the tray menu to quit before installing.

## Moonrise
- Player hub uses a moonlit landscape in Eclipse when no custom wallpaper is set. Flat tabs and dividers run through the app.
- Overlay → Game Card → Save profile enables artwork, session time, daily time and deaths. Toggle overlay from the sidebar. Existing profiles are preserved. Game image can also be enabled on other presets.

## Eclipse
- Choose Appearance → Eclipse for the new look. Upgrades keep your existing theme and tracking database.
- Overview shows your level and milestones. Pick a color beside any activity in Digital wellbeing. Simultaneous time is divided equally.
- Discover requests the Malaysian Steam storefront. For you filters on this device. Metadata searches send the typed title to Steam and selected details use the numeric app ID. Wikipedia opens in your browser.
- Processes contains local detection, pending games and tracked applications. Wrapped includes cover cards and exports letter icons in the PNG.
- Use Toggle overlay in the sidebar. Configure widgets and hotkeys under Overlay.

- Schedule is a manual planner in PC local time. Choose an activity, start and end. Earlier end times mean the next day. Monthly events skip missing dates. Drag to move one occurrence, or edit to change a series. Notifications use a GameTime popup while the app is running. The PC must be awake.
- Overview shows the next activity. Add Schedule to any Overlay Studio profile.
- Use Games → More info → Files to add alternate client executables. Keep the launcher as the launch file. Multiple matching processes share one session.
- Use Appearance for transition speed and motion styles, Player hub → Desktop for pet accessories, and Toggle overlay in the sidebar for a floating panel.

## v3.0 features

- Open Games → More info to match a Steam edition, see its gallery, set a custom shelf, or choose a cover. Save changes before leaving. HowLongToBeat opens an external search. Enter the estimated hours manually.
- Settings accepts a SteamGridDB key. Keys stay in memory. Automatic artwork lookup is opt-in and sends running game titles. Metadata and artwork links persist locally. Image downloads use the WebView cache.
- In Overview, Digital wellbeing merges simultaneous intervals. Running time includes background processes. Daily goals are reminders on this screen only.
- Overlay includes Minimal, Neko Midnight, Neko Cloud, Glass and Performance. Select a profile, change widgets and click Save profile. Turn off both Click through and Lock position to drag the overlay. These two controls apply immediately across all games and persist independently of Save profile. A locked position is restored on startup when the monitor is available. The Windows overlay is intended for windowed or borderless games.
- Performance uses system CPU and RAM, plus optional NVML on NVIDIA adapter zero. For FPS, run an external PresentMon capture limited to one game and swap chain. Link the local CSV while it is being written. FPS is estimated from up to 90 frame times. No driver, game hook or PresentMon binary is installed. Disconnect after playing. Missing readings display a dash.
- Check your backup before updating. Existing purchase records are preserved in backups but spending tools are omitted from the UI.

## Earlier features

- **Tracking** checks foreground changes with a Windows event hook and keeps a four-second fallback. Discovery looks up to six ancestors deep and remembers recently seen launcher descendants for up to a minute. A direct or indirect launcher match alone goes to review. Confirmation of a foreground candidate triggers a faster rescan. Windows may still hide protected executables. Use Games → ••• → Set tracking process if needed. SQLite commits each tracking sample. After a crash, the last checkpoint survives and a running game gets a new session.
- **Player hub → Profile** tracks 10 XP per hour, 50 per distinct game played and 100 per completed game, calculated from local records. Ranks advance every five levels. Gaming DNA uses the most frequent six-hour session start window in local time and time by genre. Edit profile to rename your player or hide widgets.
- **Collection** includes archived titles. Edit a game to set a status, rating, personal notes, genre or target hours. Purchases give cost per hour beside the rating. **Memories** shows first sessions, longest sessions and anniversaries. Wrapped → Play recap cycles through the top five.
- **Desktop** offers close to tray, CPU and memory sampling for the native process, controller navigation and a draggable companion. Resource saving reduces most dashboard polling while a game is active. F11 toggles fullscreen. Gamepad navigation targets focusable controls and some dialogs still need a mouse or keyboard. The cat is optional and runs in a window created on demand.
- **Appearance** adds interface fonts, panel opacity and motion. Dynamic themes sample locally uploaded cover colors and use a title palette for remote or missing covers. System reduced-motion settings take precedence.
- **Backups** saves a daily snapshot while open and supports manual snapshots. Keep the latest ten under `%APPDATA%\app.gametime.ultra\backups`. Each folder has a SQLite database and WebView settings file containing purchases, profiles, local artwork and preferences. These are private and unencrypted. Remote artwork stays linked. Export copies a snapshot folder elsewhere. To bring an export back, copy the folder to the backups directory under its original 13-digit numeric name without the GameTime- prefix. Use only your own trusted snapshots. Pause tracking, choose Restore and confirm. A recovery copy is made before replacement. A snapshot chosen for recovery may be kept beyond the usual ten. Windows startup registration is separate.

## New in v1.9

- **Now Playing** shows the latest active game, a session clock, recent sessions and daily stats. When multiple games run you can switch between them. Without a running game, choose a library title to launch or link. Select it as your start page under Settings → General.
- **Heatmap** shows daily activity by calendar year. Select any past day for per-game totals. The four active shades represent under 30 minutes, 30–59 minutes, 1–3 hours and 3 hours or more.
- **Wrapped** ranks your top five games for a month or year. Choose Save PNG for a local 1200 × 800 card. It includes game titles and activity, and excludes purchase records and installation paths. No automatic sharing.
- **Appearance → Dynamic themes** optionally changes accent color based on the most recently started active game's title. Games can share a palette color. Closing the games restores your saved accent.

## New in v1.8

- **Processes** looks for a new game when the same executable is in front for two scans, about 4–8 seconds. Automatic mode adds strong matches and puts other likely games in **For review**. Select **Ask first** to review every new title or **Off** to track only your existing library. Edit a suggested name before adding it. Pending playtime is stored separately until you approve it. Ignoring discards pending time, and **Ignored → Allow again** enables future detection.
- **Reset Play executable** unlinks the Play shortcut only. Use Link executable to choose a new one. To stop timing as well, use Reset tracking process.
- **Reset tracking** in the game options stops that game until you choose Set tracking process or Resume automatic tracking. Reset clears custom and alternative process links and preserves Play, artwork and recorded sessions.
- **Launcher tracking** keeps the Play button separate from the session timer. Launch your game as usual. If a title in Games is missing time, open **Games → ••• → Set tracking process** and choose its running game executable. Click **Save timer**. Play keeps opening the original launcher and your existing sessions and deaths stay with the game. **Reset tracking process** restores the default rule. If Windows hides a path, enter the filename alone. A name-only rule may also count other programs with that filename.
- **History** opens to collapsible days with session times, covers and daily totals. Choose a date range or Pick dates, filter by title, or switch to Games to compare totals. Overnight sessions split at local midnight and count once in the summary.
- **Appearance → Text size** includes a slider from 85% through 150% in 5% increments. Use the arrow keys on the slider to fine-tune it. Text, menu and content scales are saved independently.
- The tracker builds one process index per sample and reuses foreground file checks. Two ordered queries load the library and its sessions. The dashboard skips periodic refreshes while the WebView is hidden. Native tracking continues while minimized.

## New in v1.7

Choose **Appearance → Theme → Midnight Kawaii** for a violet sky, a sleeping cat on the moon, pink controls, heart-shaped favorites and Nunito typography. The theme is the default on fresh installs. Upgrading preserves saved themes, playtime, favorites and artwork.

- The heart on a poster and the Favorites filter use the same favorites as the other themes. Hover over a card to see its glow.
- Midnight Kawaii stores its own accent and custom wallpaper. Clear its wallpaper to see the original night sky. Reset the accent to restore pink. Wallpaper dimming is shared across themes.
- Star animations finish after the opening moments. The interface respects reduced motion for hover and sparkle effects.
- The theme and its illustrations work offline.

## New in v1.6

- **Achievements** has 29 milestones for lifetime hours, monthly playtime, game sessions and games played. Each game also has seven levels. Open Game ladders to find a title. The banner shows your latest unlocks and the closest goals. These are local GameTime awards calculated from recorded sessions, including archived games. Apps are excluded. Monthly goals reset at local midnight on the first of the month.
- **Launcher accounts** stores one local profile per platform. Choose **Add profile** to enter a display name, link existing games or import selected installations. **Scan Steam** looks for local Steam display names and installed games. Epic uses install manifests. Xbox and GOG check C:\XboxGames and C:\GOG Games. Choose a folder for other locations or Battle.net. PlayStation and Nintendo support manual links. No third-party sign-in, cloud playtime, platform trophies or passwords are used.
- Review the executable for each selected game before saving. Imports can fill in missing paths. Existing path links are preserved. If a scan misses a game, open it normally and add it via Processes. Unlinking a profile keeps your games, history and artwork.
- **Appearance** includes Dark, Light and Dusk themes, accent presets and a custom color picker. Adjust text, content and sidebar sizes independently from 90% to 130%. Cover quality applies to new local images. The wallpaper and dimming controls are below the poster settings.
- **Settings → General** offers opt-in Windows startup, start page, English or Malay navigation labels, region, clock format, days in playtime and duration visibility. Running only shows the current tracked session on library cards. Hide all masks duration labels while tracking continues. Timestamps, achievements and charts may still indicate activity. Settings also includes search, Shortcuts, Archive and About.
- Profiles and display settings live in local WebView storage on this PC. Session history remains in SQLite. If you move the portable folder, turn off startup first and re-enable it in the new location.

## Processes and SteamGridDB

- Open **Processes** in the sidebar, or choose **Add app** or **Add game**. Start the program first, then select its row. The executable and title are filled in automatically. Confirm App or Game, then save. The next tracking scan starts recording if the program is still running. Saving does not start another copy.
- Search by name, .exe, process ID or folder. PID, CPU and memory columns are sortable. The picker refreshes every 3.5 seconds while visible. Turn off Auto refresh to freeze the list. Use Refresh for a new sample. CPU is an estimate across logical processors. Memory sums working sets, so shared memory may be counted twice.
- Instances with the same path share one row and contribute a single tracking session. Hover for all process IDs. Different installations can use the same filename when tracked by their full paths. If Windows hides a path, recording by filename is available without direct launching. You can change the binding later via •••. Choose **Browse or enter .exe** to add a program that is not currently running.
- The process list stays local. GameTime does not send the list to SteamGridDB. Open **SteamGridDB** under Preferences or choose **••• → SteamGridDB covers** on an item. Click **Get API key**, sign in on the external site, and paste your personal key into GameTime. Choose a title, search, select a poster and click **Apply cover**. The key is cleared on exit. You can also clear it manually.
- Both pages can be selected as your startup page in Settings.

## Quick start

1. Open **Games**. Starter entries can track matching processes without a linked path. Use **Play** on an unlinked title to choose its trusted local executable, then press **Play** again to launch it. When a store requires its launcher, start the game normally and let GameTime detect the running process.
2. Use **Add game** or drop a local .exe into the window. You can also type just a filename for tracking without launching. Use the executable of the running game. Prefer full paths for names shared by more than one game. Use the ••• menu to change an existing link.
3. Star a favorite, search with Ctrl+K, toggle grid/list view or sort the library. The date pills use local calendar days. Library totals reflect the selected time range across the whole category. Not played and last played use lifetime history.
4. Use **Processes** to track non-game software separately. Move an item between categories or archive it via •••. Archive hides the item and stops tracking without deleting records. Restore from Settings → Archive.
5. **Pause tracking** stops adding time for games and apps. Processes are still detected. Resuming starts new sessions. Pausing ends on exit.
6. **Overview** summarizes games. **History** shows games by default. Select **Include apps** to see both. Sessions spanning date boundaries are clipped to the selected period. Weekday bars use local time.
7. Choose **Appearance** to adjust poster size, accent, wallpaper and dimming. Click a poster to change it. Local JPG, PNG and WebP images work offline. **Settings** lets you pick the startup page.

## Detection and privacy

The six starter entries are detection rules, not an inventory of installed games. Five match executable names. Wuthering Waves matches Client-Win64-Shipping.exe in a path containing Wuthering Waves (spaces optional). Rebind if the executable or install folder differs. Full paths require a path match. Filename-only rules match by name. Windows may restrict paths for protected processes. No game injection or memory inspection.

The fallback process scan runs every four seconds. For discovery it inspects the foreground executable's local path, launcher parent and common game markers, including store folders, Unreal shipping filenames, Unity data and Godot packages. Recognized launchers and common helpers are excluded from new suggestions. Detection is heuristic. Store folders can contain tools, and some unusual or protected games provide too few clues. Check **Processes** and move or archive unwanted entries. Use **Processes** for a missed game.

Discovery keeps local paths, proposed titles, detection states and pending intervals in SQLite. Pausing ends active sessions and pending intervals. Once a game is recognized, it no longer needs to stay in front. It counts background and idle time while the process runs. Concurrent games contribute separately. Very short sessions may be missed. Sessions end at the last positive sample. Gaps exceeding 15 seconds split sessions to avoid counting sleep. A crash preserves the last checkpoint. Back up %APPDATA%/app.gametime.ultra/playtime.sqlite3 while closed before upgrades. The database includes custom paths. Keep it private.

## Develop on Windows

Install Rust stable MSVC, Visual Studio Build Tools with Desktop development with C++, WebView2 and Node.js 22. From the project root run

    npm ci
    npm test
    npm run tauri dev

Build the installer with npm run tauri build. Find it in src-tauri/target/release/bundle/nsis. The included GitHub Actions workflow is configured to build the installer and run tests on Windows. To run Rust tests locally, build the frontend first with npm run build, then run cargo test --manifest-path src-tauri/Cargo.toml.

## Smoke test

Bind a test title to a known desktop program, run it for 30 seconds, close it and wait ten seconds. Check that its time stops, restart the tracker and verify the session persists. Repeat with your actual game.


## Artwork, overlay and recommendations

### Phase 2 • Appearance

The six bundled posters are original illustrative artwork. Backgrounds are resized to fit 1920 × 1080. Click a game title, enter your [SteamGridDB API key](https://www.steamgriddb.com/profile/preferences/api) in the app and search. Check the matched name before choosing a portrait and saving. Change the search text if needed. The key stays in memory until exit. Only searches send the key to SteamGridDB. SteamGridDB covers load from its CDN and require internet access. Theme, local images, cover URLs, shortcut preset, completion flags and time estimates use local WebView storage.

### Phase 3 • Death counter

Open Overlay in the sidebar. Auto mode requires exactly one running game. Select a game to pin it manually until restart or until you return to Auto. The count belongs to that game across all sessions and date ranges. Ctrl + Shift + F9 adds one, Ctrl + Shift + F10 subtracts one. You can switch Ctrl to Alt or disable shortcuts. The on-screen +/- controls work independently. If a hotkey conflicts, select another preset. Click Show overlay and drag the translucent panel into position. Use windowed or borderless mode. Exclusive fullscreen may obscure it.

### Phase 4 • Time estimates and recommendations

Click a game and use Look up to open HowLongToBeat in your browser. Enter main-story hours manually and save. Clear the field for open-ended games. Initial estimates for Elden Ring, Cyberpunk 2077 and Red Dead Redemption 2 are snapshots from [NORVA's PC table](https://norva.pro/platform/pc.html) based on HowLongToBeat submissions. No live sync. The bar compares all recorded hours with the estimate and caps at 100%. Mark Finished separately to exclude completed games.

What to play prioritizes games whose estimated remaining time fits your budget and then typical session lengths close to it. Finished and running games are omitted. Another pick cycles through the ranked results. The starter list is included even if those games aren't installed.

The Nunito, Inter and Space Grotesk font licenses are included in public/.
