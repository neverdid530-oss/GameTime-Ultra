import { Scene } from "./Scenes";
import { scenes } from "./themes";
import { displayTitle, renameTitle } from "./titles.js";
import { ProcessTable, ProcessDialog } from "./Processes";
import { Hero, Wellbeing } from "./Ultimate.jsx";
import { useAutoArt } from "./SteamGrid";
import { Schedule, Upcoming, Reminders, Reminder } from "./Aurora";
import { ListTree, Radar,CalendarCheck,PanelTop } from "lucide-react";
import React, { useEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import {
  Gamepad2,
  LayoutDashboard,
  Monitor,
  History,
  ChartNoAxesColumn,
  Palette,
  PanelsTopLeft,
  Settings2,
  Pause,
  Play,
  X,
} from "lucide-react";
import { Counter, Details, Picker, enrich } from "./extras";
import { Library, Options, Program } from "./library";
import { Insights } from "./pages";
import { Trophy, Users } from "lucide-react";
import { Achievements } from "./Achievements";
import { Launchers } from "./Launchers";
import { Preferences } from "./Preferences";
import { setDisplay, navLabel } from "./display";
import { start, stats } from "./stats";
import "./style.css";
import "./upgrade.css";
import { NightSky, NightLogo, NightCharm } from "./NightSky";
import { themeDefaults, themePalette } from "./themes";
import "./midnight.css";
import { Discovery } from "./Discovery";
import { HistoryView } from "./HistoryView";
import "./activity.css";
import { Radio, CalendarDays, Wallet, Sparkles } from "lucide-react";
import { Companion } from "./Companion";
import { gameAccent, runningGame } from "./companion-model";
import "./companion.css";
import { PlayerHub, Pet, useDesktop, useCoverTone } from "./Profile";
import { Contact } from "lucide-react";
import "./profile.css";
import { Discover, Welcome } from "./Eclipse";
import "./eclipse.css";
import "./seamless.css";
const sections = [
  ["Overview", LayoutDashboard],
  ["Player hub", Contact],
  ["Now Playing", Radio],
  ["Games", Gamepad2],

  ["Processes", ListTree],
  ["Discover", Radar],
  ["History", History],
  ["Schedule", CalendarCheck],
  ["Heatmap", CalendarDays],
  ["Wrapped", Sparkles],


  ["Achievements", Trophy],
  ["Launcher accounts", Users],
  ["Appearance", Palette],
  ["Overlay", PanelsTopLeft],
  ["Settings", Settings2],
];
const defaults = {
  home: "Overview",
  font: "Theme default",
  motion: true, motionMode:"Smooth",speed:"Normal",
  eco: true,
  glass: 95,
  bannerOpacity: 55,
  textColor: "",
  panelOverride: false,
  theme: themeDefaults(localStorage),
  text: 100,
  menu: 100,
  content: 100,
  banner: true,
  language: "en",
  region: "",
  clock: "Automatic",
  days: false,
  visibility: "Show all",
  quality: "Standard",
  view: "Grid",
  size: "Standard",
  sort: "Last played",
  range: 1,
  dim: 40,
};
function App() {
  const [settings, config] = useState(() => ({
      ...defaults,
      ...JSON.parse(localStorage.preferences || "{}"),
    })),
    [page, navigate] = useState(
      settings.home === "SteamGridDB" ? "Settings" : sections.some(([k])=>k===settings.home) ? settings.home : "Overview",
    ),
    [items, update] = useState([]),
    [suggestions, setSuggestions] = useState(0),
    [popup, modal] = useState(null),
    [settingsTab, setSettingsTab] = useState(settings.home === "SteamGridDB" ? "SteamGridDB" : "General"),
    [artTitle, setArtTitle] = useState(""),
    [rev, bump] = useState(0),
    [paused, pause] = useState(false),
    [scan, status] = useState("Connecting"),
    [notice, alert] = useState(""),
    [launching, busy] = useState({}),
    [historyTitle, setHistory] = useState(""),
    [api, setApi] = useState("");
  const { midnight, defaultAccent, accentKey, wallpaperKey } = themePalette(
    settings.theme,
  );
  const baseAccent = localStorage.getItem(accentKey) || defaultAccent;
  const background = useMemo(
    () => localStorage.getItem(wallpaperKey) || "",
    [wallpaperKey, rev],
  );
  // Use a clear canvas with wallpaper until the player explicitly sets opacity.
  const panelOpacity = background && !settings.panelOverride ? 0 : settings.glass;
  function customize(key, value) {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    bump((n) => n + 1);
  }
  const pick = (value) => customize(accentKey, value);
  const setBg = (value) => customize(wallpaperKey, value);
  setDisplay(settings);
  const timer = useRef(null),
    seq = useRef(0),
    pending = useRef(false),
    active = useRef(null);
  active.current = { popup, page };
  const change = (k, v) => {
    const next =
      typeof k === "object" ? { ...settings, ...k } : { ...settings, [k]: v };
    try {
      localStorage.preferences = JSON.stringify(next);
    } catch {
      toast("Storage full. Display settings may reset after restart.");
    }
    config(next);
  };
  const toast = (m) => {
    clearTimeout(timer.current);
    alert(String(m));
    timer.current = setTimeout(() => alert(""), 4500);
  };
  useDesktop(settings, toast);
  const loading=useRef(false);
  async function load() {
    loading.current=true;
    const id = ++seq.current;
    try {
      const data = await invoke("dashboard");
      if (id === seq.current) {
        update(data.games ?? data);
        setSuggestions(data.suggestions ?? 0);
        status("Tracking active");
      }
    } catch (e) {
      status("Tracking unavailable");
      toast(e);
    } finally {if(id===seq.current)loading.current=false}
  }
  function go(to, tab = "General") {
    if (to==="Apps") to="Processes";
    if (to === "Settings") setSettingsTab(tab);
    setHistory("");
    alert("");
    navigate(to);
    modal(null);
    document.querySelector(".workspace")?.scrollTo(0, 0);
  }
  useEffect(() => {
    const reloadVisible = () => {
      if (!document.hidden && !loading.current) load();
    };
    const poll = setInterval(
      reloadVisible,
      settings.eco && items.some((g) => g.live) && page !== "Now Playing"
        ? 8000
        : 4000,
    );
    document.addEventListener("visibilitychange", reloadVisible);
    const drops = setInterval(async () => {
      if (
        document.hidden ||
        active.current.popup ||
        pending.current ||
        document.querySelector(".accountDialog")
      )
        return;
      pending.current = true;
      try {
        const drop = await invoke("take_drop");
        if (drop)
          modal({ type: "add", app: active.current.page === "Apps", drop });
      } catch {
      } finally {
        pending.current = false;
      }
    }, 900);
    function key(e) {
      if (e.key === "Escape") modal(null);
    }
    document.addEventListener("keydown", key);
    return () => {
      clearInterval(poll);
      document.removeEventListener("visibilitychange", reloadVisible);
      clearInterval(drops);
      document.removeEventListener("keydown", key);
    };
  }, [settings.eco, items.some((g) => g.live), page === "Now Playing"]);
  useEffect(() => {
    load();
    return () => clearTimeout(timer.current);
  }, []);
  async function save(data) {
    if (data.trackingOnly) {
      await invoke("set_tracking", {
        title: data.title,
        value: data.value || null,
        reset: !!data.reset,
      });
      await load();
      modal(null);
      toast(
        data.value
          ? "Tracking process saved. Play still opens the original program."
          : data.reset ? "Timer stopped. Playtime and history kept." : "Automatic tracking resumed.",
      );
      return;
    }
    delete data.trackingOnly;
    await invoke("save_program", data);
    bump((v) => v + 1);
    await load();
    go(data.appKind ? "Apps" : "Games");
    toast(
      data.replace
        ? /[\\/]/.test(data.value)
          ? "Executable linked. You can launch it now."
          : "Tracking by executable name."
        : "Added to your library.",
    );
  }
  async function pref(g, field, value, keepOpen = false) {
    try {
      await invoke("preference", { title: g.title, field, value });
      if (!keepOpen) modal(null);
      await load();
      if (field === "archived")
        toast(
          value
            ? "Tracking stopped. History saved."
            : "Restored to your library.",
        );
      if (field === "app") toast(value ? "Tracked as an app under Processes." : "Moved to Games.");
    } catch (e) {
      toast(e);
    }
  }
  async function launch(g) {
    if (!g.path) {
      modal({ type: "choose", game: g, app: g.app });
      return;
    }
    busy((old) => ({ ...old, [g.title]: true }));
    try {
      await invoke("launch", { title: g.title });
      toast("Starting " + displayTitle(g));
    } catch (e) {
      toast(e);
    }
    setTimeout(() => busy((old) => ({ ...old, [g.title]: false })), 6000);
  }
  async function toggle() {
    try {
      await invoke("pause_tracking", { paused: !paused });
      pause(!paused);
      await load();
    } catch (e) {
      toast(e);
    }
  }
  const controls = {
    go,

    rename(game, value) {
      renameTitle(localStorage, list, game.title, value);
      bump(n => n + 1);
      modal(null);
      toast(value.trim() === game.title ? "Original title restored." : "Game renamed.");
    },
    history(title) {
      go("History");
      setHistory(title);
    },
    midnight,
    paused,
    save,
    modal,
    toast,
    reload: load,
    pref,
    launch,
    launching,
    grid(g) {
      setArtTitle(g.title);
      go("Settings", "SteamGridDB");
    },
    artSaved(g) {
      bump((v) => v + 1);
      go(g.app ? "Apps" : "Games");
      toast("Artwork saved for " + displayTitle(g));
    },
  };
  const from = start(settings.range),
    to = Math.floor(Date.now() / 1000);
  const list = useMemo(
    () => stats(items.map(enrich), from, to),
    [items, from, to, popup, rev],
  );
  const visible = list.filter((g) => !g.archived),
    games = visible.filter((g) => !g.app),
    apps = visible.filter((g) => g.app);
  const isApp = page === "Apps";
  const companionPage = ["Now Playing", "Heatmap", "Wrapped"].includes(page);
  const activeGame = runningGame(games);
  useAutoArt(activeGame, api, settings.autoArt, bump, toast);
  useEffect(()=>{
    const name=activeGame?.title||""
    if(localStorage.auroraGame!==name)localStorage.auroraGame=name
  },[activeGame?.title])
  const tone = useCoverTone(activeGame, settings.dynamic);
  const accent =
    settings.dynamic && activeGame
      ? tone || gameAccent(activeGame.title)
      : baseAccent;
  const channels = accent
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255);
  const light = channels.reduce(
    (s, c, i) =>
      s +
      [0.2126, 0.7152, 0.0722][i] *
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    0,
  );
  return (
    <main
      data-scene={!!scenes[settings.theme]}
      data-neko={settings.theme}
      data-theme={
        settings.theme === "Neko Cloud"
          ? "Light"
          : settings.theme === "Neko Midnight"
            ? "Midnight Kawaii"
            : settings.theme
      }
      data-type={settings.font !== "Theme default"}
      data-mode={settings.motionMode}
      data-motion={settings.motion && settings.motionMode!=="Minimal" && !(settings.eco && activeGame)}
      data-glass={panelOpacity !== 95}
      data-clear={panelOpacity === 0}
      data-text-color={!!settings.textColor}
      data-large={settings.text >= 135}
      data-photo={!!background}
      style={{
        "--sky-base": scenes[settings.theme]?.[1],
        "--curve": (settings.curve ?? 16) + "px",
        "--blur": (settings.blur ?? 0) + "px",
        "--tempo":({Fast:".16s",Normal:".32s",Slow:".6s"})[settings.speed],
        "--customFont": settings.font,
        "--glass": panelOpacity + "%",
        "--player-text": settings.textColor || undefined,
        "--text": settings.text / 100,
        "--menu": settings.menu / 100,
        "--scale": settings.content / 100,
        "--accent": accent,
        "--ink": light > (midnight ? 0.2 : 0.36) ? "#160f23" : "white",
        "--bright":
          settings.theme === "Light"
            ? "color-mix(in srgb,var(--accent),black 48%)"
            : light < 0.18
              ? "color-mix(in srgb, var(--accent), white 47%)"
              : accent,
        "--dim": settings.dim / 100,
      }}
    >
      <div
        className="wall"
        style={background ? { backgroundImage: "url(" + background + ")" } : {}}
      />
      {scenes[settings.theme] && !background && <Scene name={settings.theme}/>}
      {midnight && !background && <NightSky />}
      <div className="rail">
        <div className="brand">
          <div className="brandIcon">
            {scenes[settings.theme] ? <Scene name={settings.theme} icon/> : midnight ? (
              <NightLogo />
            ) : (
              <Gamepad2 size={26} strokeWidth={2.2} />
            )}
          </div>
          <div>
            GameTime
            <small>
              ULTRA <span>v3.3.10</span>
            </small>
          </div>
        </div>
        <div className="railNav">
          {sections.map(([name, Icon], i) => (
            <React.Fragment key={name}>
              {(i === 0 || name === "Appearance") && (
                <div className="group">
                  {navLabel(i ? "Preferences" : "Library")}
                </div>
              )}
              <button
                aria-current={page === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon size={18} />
                <span>{navLabel(name)}</span>
                {name === "Processes" && suggestions > 0 && (
                  <small>{suggestions}</small>
                )}
                {name === "Games" && <small>{games.length}</small>}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="foot">
          <button onClick={()=>invoke("hud",{action:"status"}).then(on=>invoke("hud",{action:on?"hide":"show"})).catch(e=>toast(String(e)))}><PanelTop size={16}/> Toggle overlay</button>
          <div
            className={
              "track " +
              (paused || scan !== "Tracking active" ? "inactive" : "")
            }
          >
            <i />
            {paused ? "Tracking paused" : scan}
          </div>
          <button className="secondary" onClick={toggle}>
            {paused ? <Play /> : <Pause />}
            {paused ? "Resume" : "Pause"} tracking
          </button>
        </div>
      </div>
      <div className="workspace">
        <div className="content" data-page={page}>
          <header key={"header-" + page}>
              <h1>
                {navLabel(page)}
                {midnight && <NightCharm />}
              </h1>
              <div className="spacer" />
            </header>
          {paused && (
            <div className="paused">
              <Pause size={14} />
              Playtime recording is paused.
              <button onClick={toggle}>Resume</button>
            </div>
          )}
          {page === "Games" && <Hero games={games} controls={controls} opacity={settings.bannerOpacity} />}


          <Reminders toast={toast}/>
          {page==="Schedule"&&<Schedule games={games} controls={controls}/>}
          {page==="Overview"&&<Welcome games={games} settings={settings} go={go}/>}
          {page==="Overview"&&<Upcoming go={go}/>}
          {page === "Overview" && <Wellbeing games={visible} now={to} />}
          {(page === "Games" || isApp) && (
            <Library
              key={page + rev}
              {...{ controls, settings, change }}
              games={isApp ? apps : games}
              app={isApp}
            />
          )}
          {page === "Discover" && (
            <Discover games={games} />
          )}
          {page === "Processes" && (
            <>
              <Discovery controls={controls} games={list} paused={paused} />
              {!!apps.length && <details><summary>Tracked applications ({apps.length})</summary><Library games={apps} app controls={controls} settings={settings} change={change}/></details>}
              <p className="processIntro">
                Choose a running .exe to track as an app or game. Your process
                list stays on this PC.
              </p>
              <ProcessTable
                library={list}
                controls={controls}
                active={!popup}
              />
            </>
          )}
          {page === "Achievements" && (
            <Achievements games={list} settings={settings} change={change} />
          )}
          {page === "Launcher accounts" && (
            <Launchers library={list} controls={controls} />
          )}
          {["Appearance", "Settings"].includes(page) && (
            <Preferences
              tab={page === "Appearance" ? "Appearance" : settingsTab}
              choose={setSettingsTab}
              integrations={{ api, setApi, library: visible, initial: artTitle }}
              {...{
                settings: { ...settings, glass: panelOpacity },
                change,
                accent: baseAccent,
                defaultAccent,
                pick,
                background,
                setBg,
                controls,
                page,
                go,
                sections,
              }}
              archived={list.filter((g) => g.archived)}
            />
          )}
          {companionPage && (
            <Companion
              key={page}
              page={page}
              games={list.filter((g) => !g.app)}
              now={to}
              controls={controls}
              paused={paused}
              go={go}
            />
          )}
          {page === "Player hub" && (
            <PlayerHub
              games={list.filter((g) => !g.app)}
              now={to}
              s={settings}
              change={change}
              controls={controls}
              refresh={() => bump((v) => v + 1)}
              go={go}
              paused={paused}
            />
          )}
          {page === "History" && (
            <HistoryView initial={historyTitle} library={visible} now={to} />
          )}
          {page==="Overview" && (
            <Insights
              {...{ games, from, to, controls, go }}
              overview={page === "Overview"}
            />
          )}
          <Counter games={games} showControls={page === "Overlay"} />
        </div>
      </div>
      {popup?.type === "choose" && (
        <ProcessDialog data={popup} library={list} controls={controls} />
      )}
      {popup?.type === "add" && (
        <Program
          data={popup}
          save={save}
          close={() => modal(null)}
          back={() => (popup.back ? modal(popup.back) : modal(null))}
        />
      )}
      {popup?.type === "options" && (
        <Options game={list.find(g=>g.title===popup.game.title) ?? popup.game} controls={controls} />
      )}
      {popup?.type === "edit" && (
        <Details
          controls={controls}
          game={list.find(g=>g.title===popup.game.title) ?? popup.game}
          api={api}
          setApi={setApi}
          close={() => modal(null)}
        />
      )}
      {popup?.type === "picker" && (
        <Picker games={games} close={() => modal(null)} />
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
          <button onClick={() => alert("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </main>
  );
}
const overlay = getCurrentWindow().label === "overlay";
const pet = getCurrentWindow().label === "pet";
const label=getCurrentWindow().label;
if (overlay || pet || label==="reminder") document.body.style.background = "transparent";
createRoot(document.getElementById("root")).render(
  label==="reminder"?<Reminder/>:pet ? <Pet /> : overlay ? <Counter overlay /> : <App />,
);
