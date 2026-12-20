import { Scene } from "./Scenes";
import { scenes } from "./themes";
import { displayTitle } from "./titles.js";
import { Integration } from "./SteamGrid";
import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Database,
  Settings2,
  Palette,
  Search,
  Keyboard,
  Archive,
  Info,
  Image,
  Moon,
  Heart,
  Sun,
  Stars,
  RotateCcw,
  ArchiveRestore,
  ChevronRight,
} from "lucide-react";
import { clock, formatDate, number, navLabel } from "./display";
import { themePalette, MIDNIGHT, PINK } from "./themes";
import { resizePhoto } from "./pages";

function Options({ label, value, choices, set }) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {choices.map((c) => (
        <button key={c} aria-pressed={value === c} onClick={() => set(c)}>
          {c}
          {typeof c === "number" ? "%" : ""}
        </button>
      ))}
    </div>
  );
}
function Toggle({ name, value, set, disabled = false }) {
  return (
    <button
      className="toggle"
      role="switch"
      aria-label={name}
      aria-checked={!!value}
      disabled={disabled}
      onClick={() => set(!value)}
    >
      <span />
    </button>
  );
}
function Row({ name, desc, children }) {
  return (
    <div className="settingRow">
      <div>
        <strong>{name}</strong>
        <p>{desc}</p>
      </div>
      <div className="settingValue">{children}</div>
    </div>
  );
}
function Startup() {
  const [enabled, set] = useState(null),
    [busy, work] = useState(false),
    [error, fail] = useState("");
  function update(enable) {
    work(true);
    invoke("startup", { enable })
      .then((state) => {
        set(state);
        fail("");
      })
      .catch((e) => fail(String(e)))
      .finally(() => work(false));
  }
  useEffect(() => update(null), []);
  return (
    <Row
      name="Launch on startup"
      desc={
        error ||
        "Open GameTime when you sign in to Windows. Keep the portable folder in the same location."
      }
    >
      <Toggle
        name="Launch on startup"
        disabled={busy || enabled === null}
        value={enabled}
        set={update}
      />
    </Row>
  );
}
const groups = [
  [
    "General",
    Settings2,
    "startup launch start page language region clock date time days playtime privacy",
  ],
  [
    "Appearance",
    Palette,
    "illustrated sakura bunny lantern fox frog pond orbit bot polar penguin honey bear moon owl theme banner opacity transparency motion dynamic light dark dusk midnight kawaii pink wallpaper background font text color menu content size poster quality dimming",
  ],
  ["Shortcuts", Keyboard, "hotkeys keyboard counter overlay search"],
  ["SteamGridDB", Image, "artwork covers banner icon logo api key"],

  ["Archive", Archive, "library restore hidden games"],
  ["About", Info, "version data storage database backup"],
];
export function Preferences({
  tab, choose, integrations,
  settings: s,
  change,
  accent,
  defaultAccent,
  pick,
  background,
  setBg,
  archived,
  controls,
  page,
  go,
  sections,
}) {
  const [presetName, setPreset] = useState("");
  const [term, search] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    search("");
  }, [page]);
  const tabs = groups.filter(([name, , keywords]) =>
    [name, navLabel(name), keywords]
      .join(" ")
      .toLowerCase()
      .includes(term.toLowerCase().trim()),
  );
  const current = tabs.find((t) => t[0] === tab) || tabs[0],
    name = current?.[0],
    Icon = current?.[1];
  const set = (key) => (value) => change(key, value);
  const sizes = [90, 100, 110, 120, 130];
  function color(c) {
    try {
      pick(c);
      fail("");
    } catch {
      fail("Could not save color. Free up some local storage.");
    }
  }
  function save(value) {
    try {
      setBg(value);
      fail("");
    } catch {
      fail("Storage full. Choose a smaller image.");
    }
  }
  function dropdown(key, label, choices) {
    return (
      <select
        aria-label={label}
        value={s[key]}
        onChange={(e) => change(key, e.target.value)}
      >
        {choices.map((v) =>
          Array.isArray(v) ? (
            <option key={v[0]} value={v[0]}>
              {v[1]}
            </option>
          ) : (
            <option key={v}>{v}</option>
          ),
        )}
      </select>
    );
  }
  const now = Date.now() / 1000;
  return (
    <div className="prefLayout">
      <div className="prefMenu">
        <label className="search">
          <Search size={15} />
          <input
            aria-label="Search settings"
            type="search"
            value={term}
            placeholder="Search settings"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {tabs.map(([label, I]) => (
          <button
            key={label}
            aria-pressed={name === label}
            onClick={() => {
              if (page === "Appearance" && label !== "Appearance") {
                go("Settings", label);
              }
              choose(label);
              search("");
            }}
          >
            <I />
            {navLabel(label)}
          </button>
        ))}
      </div>
      {!current ? (
        <div className="panel">No settings found.</div>
      ) : (
        <div className="prefBody">
          <div className="line prefHeading">
            <span>
              <Icon />
            </span>
            <div>
              <h2>{navLabel(name)}</h2>
              <small>
                {
                  {
                    General:
                      "Control how GameTime starts and displays your history.",
                    Appearance:
                      "Personalize colors, typography and interface size.",
                    Shortcuts: "Quick access and the global death counter.",
                    SteamGridDB: "Manage artwork and automatic downloads.",

                    Archive: "Restore titles with their playtime intact.",
                    About: "Version and local data.",
                  }[name]
                }
              </small>
            </div>
          </div>
          {(name === "SteamGridDB") && (
            <Integration service={name} {...integrations} settings={s} change={change} controls={controls} />
          )}
          <div className="panel settingList" hidden={name === "SteamGridDB"}>
            {name === "General" && (
              <>
                <Startup />
                <Row
                  name="Close to system tray"
                  desc="Keep tracking after closing the main window. Right-click the tray icon to quit."
                >
                  <Toggle
                    name="Close to system tray"
                    value={!!s.tray}
                    set={set("tray")}
                  />
                </Row>
                <Row
                  name="Start page"
                  desc="Where to begin each time you open GameTime."
                >
                  {dropdown(
                    "home",
                    "Startup page",
                    sections.map(([s]) => [s, navLabel(s)]),
                  )}
                </Row>
                <Row
                  name="Navigation language"
                  desc="Sidebar labels, settings tabs and date filters. Other text is in English."
                >
                  {dropdown("language", "Navigation language", [
                    ["en", "English"],
                    ["ms", "Bahasa Melayu"],
                  ])}
                </Row>
                <Row
                  name="Format region"
                  desc={
                    formatDate(now) +
                    "  ·  " +
                    clock(now) +
                    "  ·  " +
                    number(1234.5)
                  }
                >
                  {dropdown("region", "Format region", [
                    ["", "Automatic"],
                    ["en-MY", "Malaysia"],
                    ["en-SG", "Singapore"],
                    ["en-US", "United States"],
                    ["en-GB", "United Kingdom"],
                    ["de-DE", "Germany"],
                    ["ja-JP", "Japan"],
                  ])}
                </Row>
                <Row name="Clock" desc="Time format for the session log.">
                  <Options
                    label="Clock"
                    value={s.clock}
                    choices={["Automatic", "24-hour", "12-hour"]}
                    set={set("clock")}
                  />
                </Row>
                <Row
                  name="Show days in playtime"
                  desc="For example, show 2d 3h instead of 51h."
                >
                  <Toggle
                    name="Show days in playtime"
                    value={s.days}
                    set={set("days")}
                  />
                </Row>
                <Row
                  name="Playtime"
                  desc="Mask durations while keeping tracking active. Running only shows the active session on game and app cards."
                >
                  <Options
                    label="Playtime"
                    choices={["Show all", "Running only", "Hide all"]}
                    value={s.visibility}
                    set={set("visibility")}
                  />
                </Row>
              </>
            )}
            {name === "Appearance" && (
              <>
                <Row
                  name="Theme"
                  desc={
                    s.theme === MIDNIGHT
                      ? "Midnight Kawaii keeps its own accent color and wallpaper."
                      : "Choose a look for the whole app."
                  }
                >
                  <div className="themeChoices">
                    {[
                      ["Dark", Moon],
                      ["Light", Sun],
                      ["Dusk", Stars], ["Eclipse", Stars],
                      [MIDNIGHT, Heart],
                      ["Neko Midnight", Heart],
                      ["Neko Cloud", Sun],
                    ].map(([label, I]) => (
                      <button
                        key={label}
                        onClick={() => change("theme", label)}
                        aria-pressed={s.theme === label}
                      >
                        <div
                          className={
                            "mini " + (label === MIDNIGHT ? "night" : label)
                          }
                        >
                          <i />
                          <b />
                        </div>
                        <span>
                          <I size={13} />
                          {label}
                        </span>
                      </button>
                    ))}
                  </div>
                </Row>
                <Row name="Illustrated themes" desc="Each companion has its own scenery, wallpaper and accent. Remove a custom wallpaper to see the scene again.">
                  <div className="sceneLibrary">
                    {Object.keys(scenes).map(name => (
                      <button key={name} aria-pressed={s.theme===name} onClick={()=>change("theme",name)}>
                        <Scene name={name} preview/>
                        {name}
                      </button>
                    ))}
                  </div>
                </Row>
                <Row
                  name="Theme presets"
                  desc="Save your current colors, type, spacing and effects."
                >
                  <input
                    style={{ maxWidth: 150 }}
                    placeholder="Preset name"
                    value={presetName}
                    onChange={(e) => setPreset(e.target.value)}
                  />
                  <button
                    onClick={() => {
                      const name = presetName.trim();
                      if (name) {
                        try {
                          localStorage.setItem(
                            "preset:" + name,
                            JSON.stringify({
                              style: Object.fromEntries(
                                [
                                  "theme",
                                  "font",
                                  "text",
                                  "content",
                                  "menu",
                                  "glass",
                                  "bannerOpacity",
                                  "textColor",
                                  "dim",
                                  "curve",
                                  "blur",
                                  "motion","speed","motionMode",
                                ].map((k) => [k, s[k]]),
                              ),
                              accent,
                            }),
                          );
                          controls.toast("Saved " + name);
                        } catch {
                          fail("Preset storage full");
                        }
                      }
                    }}
                  >
                    Save preset
                  </button>
                  <select
                    aria-label="Restore preset"
                    value=""
                    onChange={(e) => {
                      const { style, accent } = JSON.parse(
                        localStorage.getItem(e.target.value),
                      );
                      localStorage.setItem(
                        themePalette(style.theme).accentKey,
                        accent,
                      );
                      change({ textColor: "", ...style, panelOverride: true });
                    }}
                  >
                    <option disabled value="">
                      Restore…
                    </option>
                    {Object.keys(localStorage)
                      .filter((k) => k.startsWith("preset:"))
                      .map((k) => (
                        <option key={k} value={k}>
                          {k.slice(7)}
                        </option>
                      ))}
                  </select>
                </Row>
                {["blur", "curve"].map((k) => (
                  <Row
                    key={k}
                    name={
                      k === "blur" ? "Wallpaper blur" : "Card corner radius"
                    }
                    desc={(s[k] ?? (k === "blur" ? 0 : 16)) + " px"}
                  >
                    <input
                      type="range"
                      min="0"
                      max="32"
                      value={s[k] ?? (k === "blur" ? 0 : 16)}
                      onChange={(e) => change(k, Number(e.target.value))}
                    />
                  </Row>
                ))}
                <Row
                  name="Interface font"
                  desc="Nunito, Inter and Space are bundled. Other fonts use installed system copies."
                >
                  {dropdown("font", "Interface font", [
                    "Theme default",
                    "Nunito",
                    "Inter",
                    "Space",
                    "Segoe UI",
                    "Poppins",
                    "Manrope",
                    "Outfit",
                    "Quicksand",
                    "JetBrains Mono",
                    "Consolas",
                    "Georgia",
                  ])}
                </Row>
                <Row
                  name="Panel opacity"
                  desc="At 0%, panels have no tint or blur. Wallpaper dimming is separate."
                >
                  <label className="sizeSlider">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      aria-label="Panel opacity"
                      value={s.glass}
                      onChange={(e) => change({ glass: Number(e.target.value), panelOverride: true })}
                    />
                    <output>{s.glass}%</output>
                  </label>
                </Row>
                <Row
                  name="Games banner opacity"
                  desc="Fade the artwork and backdrop above your library. At 0%, only the title, details and controls remain."
                >
                  <label className="sizeSlider">
                    <input type="range" min="0" max="100" step="5"
                      aria-label="Games banner opacity" value={s.bannerOpacity}
                      onChange={e => change("bannerOpacity", Number(e.target.value))} />
                    <output>{s.bannerOpacity}%</output>
                  </label>
                </Row>
                <Row
                  name="Motion"
                  desc="Animate backgrounds and transitions. Resource saving suspends them during games."
                >
                  <Toggle name="Motion" value={s.motion} set={set("motion")} />
                </Row>
                <Row
                  name="Animation style" desc="Minimal disables motion. Cinematic adds slow camera movement to banners.">
                  {dropdown("motionMode","Animation style",["Minimal","Smooth","Cinematic"])}
                </Row>
                <Row name="Transition speed" desc="Adjust page transitions and cover hover effects.">
                  {dropdown("speed","Transition speed",["Fast","Normal","Slow"])}
                </Row>
                <Row name="Dynamic themes"
                  desc="Give each running game its own accent. Your saved color returns when all games close."
                >
                  <Toggle
                    name="Dynamic themes"
                    value={!!s.dynamic}
                    set={set("dynamic")}
                  />
                </Row>
                <Row name="Text color" desc="Apply one color across the main app. Reset to restore theme colors.">
                  <div className="line wrap">
                    <input type="color" aria-label="Text color"
                      value={s.textColor || (["Light", "Neko Cloud"].includes(s.theme) ? "#211e2c" : "#ffffff")}
                      onChange={e => change("textColor", e.target.value)} />
                    <output>{s.textColor || "Theme"}</output>
                    <button className="secondary" aria-label="Reset text color"
                      onClick={() => change("textColor", "")}><RotateCcw size={15}/> Reset</button>
                  </div>
                </Row>
                <Row
                  name="Accent color"
                  desc="Choose a preset or mix your own."
                >
                  <div className="swatches line">
                    {[
                      "#efbf60",
                      "#ff8d45",
                      "#ff667b",
                      "#ff429e",
                      PINK,
                      "#ad8aff",
                      "#669dff",
                      "#37c9c0",
                      "#5ed98b",
                    ].map((c) => (
                      <button
                        key={c}
                        aria-label={"Use " + c}
                        aria-pressed={accent === c}
                        style={{ background: c }}
                        onClick={() => color(c)}
                      />
                    ))}
                    <label className="wheel">
                      <input
                        type="color"
                        aria-label="Custom color"
                        value={accent}
                        onChange={(e) => color(e.target.value)}
                      />
                    </label>
                    <button
                      className="reset"
                      title="Reset accent"
                      onClick={() => color(defaultAccent)}
                    >
                      <RotateCcw />
                    </button>
                  </div>
                </Row>
                {[
                  [
                    "text",
                    "Text size",
                    "Adjust text without changing icon size.",
                  ],
                  [
                    "content",
                    "Content size",
                    "Scale covers, spacing and controls together.",
                  ],
                  ["menu", "Menu size", "Resize the main navigation sidebar."],
                ].map(([k, label, desc]) => (
                  <Row key={k} name={label} desc={desc}>
                    {k === "text" && (
                      <label className="sizeSlider">
                        <input
                          aria-label="Fine text size"
                          type="range"
                          min={85}
                          max={150}
                          step={5}
                          value={s.text}
                          onChange={(e) =>
                            change("text", Number(e.target.value))
                          }
                        />
                        <output>{s.text}%</output>
                      </label>
                    )}
                    <Options
                      label={label}
                      value={s[k]}
                      set={set(k)}
                      choices={sizes}
                    />
                  </Row>
                ))}
                <Row
                  name="Poster size"
                  desc="Choose the density of your library."
                >
                  <Options
                    label="Poster size"
                    choices={["Compact", "Standard", "Large"]}
                    value={s.size}
                    set={set("size")}
                  />
                </Row>
                <Row
                  name="Cover quality"
                  desc="Width for new local covers. Larger images use more space."
                >
                  <Options
                    label="Cover quality"
                    choices={["Standard", "Sharp", "Sharpest"]}
                    value={s.quality}
                    set={set("quality")}
                  />
                </Row>
                <Row
                  name="Wallpaper"
                  desc={error || "JPG, PNG or WebP · stored locally."}
                >
                  <div className="line wrap">
                    <label className="secondary upload">
                      <Image size={16} />
                      Choose image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files[0];
                          if (!file) return;
                          try {
                            save(await resizePhoto(file, 1920, 1080));
                          } catch {
                            fail("Cannot load that image.");
                          }
                        }}
                      />
                    </label>
                    {background && (
                      <button onClick={() => save("")}>Clear</button>
                    )}
                  </div>
                </Row>
                <Row
                  name="Wallpaper dimming"
                  desc="Adjust the contrast behind your content."
                >
                  <label className="line">
                    <input
                      aria-label="Wallpaper dimming"
                      type="range"
                      min="10"
                      max="95"
                      value={s.dim}
                      onChange={(e) => change("dim", Number(e.target.value))}
                    />
                    {s.dim}%
                  </label>
                </Row>
              </>
            )}
            {name === "Shortcuts" && (
              <>
                <Row
                  name="Find a title"
                  desc="Search the current game or app library."
                >
                  <kbd>Ctrl + K</kbd>
                </Row>
                <Row name="Dismiss dialog" desc="Close an open dialog.">
                  <kbd>Esc</kbd>
                </Row>
                <Row
                  name="Death counter"
                  desc="F9 adds a death and F10 undoes one. Select modifiers in Overlay."
                >
                  <button className="secondary" onClick={() => go("Overlay")}>
                    Edit hotkeys <ChevronRight />
                  </button>
                </Row>
              </>
            )}
            {name === "Archive" &&
              (archived.length ? (
                archived.map((g) => (
                  <Row key={g.title} name={displayTitle(g)} desc={g.exe}>
                    <button
                      className="secondary"
                      onClick={() => controls.pref(g, "archived", false)}
                    >
                      <ArchiveRestore />
                      Restore
                    </button>
                  </Row>
                ))
              ) : (
                <p>Choose ••• on a poster to archive a game or app.</p>
              ))}
            {name === "About" && (
              <>
                <Row
                  name="GameTime Ultra"
                  desc="Windows desktop · Tauri, React and SQLite"
                >
                  <b>v3.3.10</b>
                </Row>
                <Row
                  name="Database backup"
                  desc="Use Player hub → Backups. For a database-only copy, quit GameTime first."
                >
                  <code>%APPDATA%\app.gametime.ultra\playtime.sqlite3</code>
                </Row>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
