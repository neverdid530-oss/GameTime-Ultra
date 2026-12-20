import { timerLabel, displayTitle } from "./titles.js";
import React, { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Pencil,
  Search,
  LayoutGrid,
  List,
  Star,
  Heart,
  Clock3,
  Play,
  Ellipsis,
  Plus,
  Dices,
  Activity,
  Monitor,
  ArrowDownWideNarrow,
  ChevronDown,
  FolderOpen,
  X,
  Link2,
  Image,
  Images,
  ArrowLeft,
  Archive,
  ArrowRightLeft,
  Check,
  Gamepad2,
  Hourglass,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { starter, last, filterLibrary } from "./stats";
import { playtime as duration, hidden, locale } from "./display";

export function Art({ game: g }) {
  const index = starter.indexOf(g.title),
    [bad, error] = useState("");
  const hue = Array.from(g.title).reduce(
    (acc, c) => (acc * 31 + c.codePointAt(0)) % 360,
    211,
  );
  return (
    <span className="art" aria-hidden="true">
      {g.cover && g.cover !== bad ? (
        <img
          loading="lazy"
          decoding="async"
          src={g.cover}
          alt=""
          onError={() => error(g.cover)}
        />
      ) : index >= 0 ? (
        <span
          className="tile"
          style={{
            backgroundPosition:
              (index % 3) * 50 + "% " + Math.floor(index / 3) * 100 + "%",
          }}
        />
      ) : (
        <span className="blank" style={{ "--hue": hue }}>
          {g.title
            .split(/\s+/)
            .map((w) => w[0])
            .join("")
            .toUpperCase()
            .slice(0, 2)}
        </span>
      )}
    </span>
  );
}
function lastLabel(g) {
  if (g.live) return "Running now";
  if (!last(g)) return "Never played";
  const then = new Date(last(g) * 1000),
    today = new Date();
  if (then.toDateString() === today.toDateString()) return "Played today";
  today.setDate(today.getDate() - 1);
  if (then.toDateString() === today.toDateString()) return "Played yesterday";
  return (
    "Last played " +
    then.toLocaleDateString(locale(), {
      day: "numeric",
      month: "short",
      ...(then.getFullYear() !== new Date().getFullYear()
        ? { year: "2-digit" }
        : {}),
    })
  );
}
export function Progress({ game: g }) {
  const label = hidden()
    ? "•••"
    : g.done
      ? "Finished"
      : g.goal
        ? (g.elapsed / 3600).toFixed(1) + " / " + g.goal + " h"
        : "Set target";
  return (
    <div className="progress">
      <span>{label}</span>
      <div className="bar">
        <div
          style={{
            width:
              (g.done
                ? 100
                : g.goal
                  ? Math.min(100, g.elapsed / 36 / g.goal)
                  : 0) + "%",
          }}
        />
      </div>
    </div>
  );
}
export function GameCard({ game: g, controls }) {
  const { modal, pref, launch, launching } = controls;
  const action = g.live
    ? "Running"
    : launching[g.title]
      ? "Starting…"
      : g.app
        ? "Open"
        : "Play";
  const title = g.live
    ? "Currently running"
    : !g.path
      ? "Choose an executable to launch " + displayTitle(g)
      : "Launch " + displayTitle(g);
  const FavoriteIcon = controls.midnight ? Heart : Star;
  const toggleFavorite = () => pref(g, "favorite", !g.favorite);
  return (
    <div className="entry">
      <button
        className="poster"
        aria-label={"Edit " + displayTitle(g)}
        onClick={() => modal({ type: "edit", game: g })}
      >
        <Art game={g} />
        <span className="caption">
          <strong title={displayTitle(g)}>
            {g.icon && <img width="17" height="17" src={g.icon} alt="" />}{" "}
            {displayTitle(g)}
          </strong>
          <span className="captionStats">
            <Clock3 size={13} />
            {duration(g.time, g)} <i /> {g.count} session
            {g.count === 1 ? "" : "s"}
          </span>
          <span className="last">
            {g.app && !g.live
              ? lastLabel(g).replace("played", "used").replace("Played", "Used")
              : lastLabel(g)}
          </span>
        </span>
      </button>
      {g.live && (
        <span className="running">
          <i />
          Live
        </span>
      )}
      <button
        aria-pressed={g.favorite}
        title={g.favorite ? "Remove from favorites" : "Add to favorites"}
        onClick={toggleFavorite}
        className="favorite"
      >
        <FavoriteIcon size={17} fill={g.favorite ? "currentColor" : "none"} />
      </button>
      <div className="extra">
        {g.app ? <small>{g.exe}</small> : <Progress game={g} />}
      </div>
      <div className="actions">
        <button
          disabled={!!launching[g.title] || g.live}
          className={"primary " + (g.live ? "live" : "")}
          onClick={() => launch(g)}
          title={title}
        >
          {g.live ? (
            <Activity size={16} />
          ) : (
            <Play size={14} fill="currentColor" />
          )}
          {action}
        </button>
        <button
          className="more"
          aria-label={"Options for " + displayTitle(g)}
          onClick={() => modal({ type: "options", game: g })}
        >
          <Ellipsis size={19} />
        </button>
      </div>
    </div>
  );
}
export function Summary({ games, app = false }) {
  const total = games.reduce((s, g) => s + g.time, 0),
    count = games.reduce((s, g) => s + g.count, 0);
  return (
    <div className="summary">
      {app ? <Monitor /> : <Gamepad2 />}
      {games.length} {app ? "app" : "game"}
      {games.length === 1 ? "" : "s"}
      <i />
      <Clock3 />
      {duration(total)} {app ? "tracked" : "played"}
      <i />
      <Layers />
      {count} session{count === 1 ? "" : "s"}
    </div>
  );
}
import {ranges as periods} from "./stats";
import {navLabel as periodLabel} from "./display";
export function Library({ games, app, controls, settings, change }) {
  const [query, search] = useState(""),
    [filter, choose] = useState("All");
  const { view, sort, size } = settings;
  const input = useRef(null);
  useEffect(() => {
    const key = (e) => {
      if (
        e.ctrlKey &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("aside")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [shelf, chooseShelf] = useState("");
  const shelves = [
    ...new Set(games.map((g) => g.collection).filter(Boolean)),
  ].sort();
  const [limit, expand] = useState(72);
  useEffect(() => expand(72), [query, filter, sort, shelf]);
  const rows = filterLibrary(
    shelf && shelves.includes(shelf)
      ? games.filter((g) => g.collection === shelf)
      : games,
    query,
    filter,
    sort,
  );
  const filters = [
    ["All", null],
    ["Favorites", controls.midnight ? Heart : Star],
    ["Running", Activity],
    [app ? "Not used" : "Not played", Hourglass],
    ...(app ? [] : [["Finished", CheckCircle2]]),
  ];
  return (
    <>
      <Summary games={games} app={app} />
      <div className="toolbar">
        <div className="line">
          <label className="search">
            <Search size={17} />
            <input
              ref={input}
              type="search"
              value={query}
              placeholder={app ? "Search apps" : "Search games"}
              onChange={(e) => search(e.target.value)}
            />
            {!query && <kbd>Ctrl K</kbd>}
          </label>
          <nav className="periods" aria-label="Time range">{periods.map((r,i)=><button key={r} aria-pressed={settings.range===i} onClick={()=>change("range",i)}>{periodLabel(r)}</button>)}</nav>
          <div className="spacer" />
          {!app && (
            <button
              className="secondary dice"
              disabled={!games.length}
              onClick={() => controls.modal({ type: "picker" })}
            >
              <Dices size={17} />
              What to play
            </button>
          )}
          <button
            className="primary"
            onClick={() => controls.modal({ type: "choose", app })}
          >
            <Plus size={18} />
            Add {app ? "app" : "game"}
          </button>
        </div>
        {shelves.length > 0 && (
          <select
            aria-label="Custom shelf"
            value={shelf}
            onChange={(e) => chooseShelf(e.target.value)}
          >
            <option value="">All shelves</option>
            {shelves.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
        <div className="line filters">
          <div className="line categories">
            {filters.map(([f, Icon]) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => choose(f)}
              >
                {Icon && <Icon size={14} />}
                {f}
              </button>
            ))}
          </div>
          <div className="spacer" />
          <div className="line viewTools">
            <label className="sorting">
              <ArrowDownWideNarrow size={16} />
              <select
                aria-label="Sort library"
                value={sort}
                onChange={(e) => change("sort", e.target.value)}
              >
                {["Last played", "Name", "Playtime", "Sessions"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={13} />
            </label>
            <div className="switch">
              {[
                ["Grid", LayoutGrid],
                ["List", List],
              ].map(([v, Icon]) => (
                <button
                  key={v}
                  aria-pressed={v === view}
                  aria-label={v + " view"}
                  title={v + " view"}
                  onClick={() => change("view", v)}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {rows.length ? (
        <div className={view === "Grid" ? "grid " + size : "list"}>
          {rows.slice(0, limit).map((g) => (
            <GameCard game={g} controls={controls} key={g.title} />
          ))}
        </div>
      ) : (
        <div className="empty panel">
          <Search />
          <h2>
            {games.length
              ? "No matches"
              : "Add your first " + (app ? "app" : "game")}
          </h2>
          {games.length ? (
            <button
              className="secondary"
              onClick={() => {
                search("");
                choose("All");
              }}
            >
              Clear filters
            </button>
          ) : (
            <p>Drop an .exe file here or choose Add {app ? "app" : "game"}.</p>
          )}
        </div>
      )}
      {limit < rows.length && (
        <button onClick={() => expand(limit + 72)}>
          Show more · {rows.length - limit} remaining
        </button>
      )}
      <p className="hint">
        Drop .exe files here to add them. Select a poster for details and
        artwork.
      </p>
    </>
  );
}
export function Options({ game: g, controls }) {
  const { modal, pref } = controls;
  const [editing, edit] = useState(false);
  const [confirmReset, confirm] = useState(false);
  const [savingReset, saving] = useState(false);
  const [draft, setDraft] = useState(displayTitle(g));
  const [error, warn] = useState("");
  function saveTitle(value) {
    try { controls.rename(g, value); }
    catch (e) { warn(e.message); }
  }
  async function resetTracking(reset) {
    saving(true);
    try { await controls.save({title:g.title, trackingOnly:true, reset}); }
    catch (e) { warn(String(e)); saving(false); }
  }
  async function unlinkPlay() {
    saving(true);
    try {
      await invoke("reset_executable", {title:g.title,path:g.path});
      await controls.reload();
      modal(null);
      controls.toast("Play executable unlinked. Tracking and history unchanged.");
    } catch (e) {warn(String(e)); saving(false);}
  }
  const unlink = confirmReset === "play";
  if (confirmReset) return (
    <aside>
      <div role="dialog" aria-labelledby="resetTitle" className="panel modal flow">
        <h2 id="resetTitle">{unlink ? "Reset Play executable" : "Reset tracking"} for {displayTitle(g)}?</h2>
        {unlink ? <>
          <p className="filePath">{g.path}</p>
          <p>Unlink this Play shortcut from GameTime? The file, tracking settings and playtime will stay unchanged.</p>
        </> : <>
        <p>Stop this timer and clear its custom and alternative tracking processes. Your Play shortcut, playtime and history stay saved.</p>
        <p>Tracking stays off until you set a process or resume automatic tracking.</p>
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="line wrap">
          <button autoFocus disabled={savingReset} onClick={()=>{warn("");confirm(false)}}>Cancel</button>
          <button className="primary" disabled={savingReset} onClick={unlink ? unlinkPlay : ()=>resetTracking(true)}>{unlink ? "Unlink executable" : "Reset tracking"}</button>
        </div>
      </div>
    </aside>
  );
  if (editing) return (
    <aside>
      <form className="panel modal flow" onSubmit={e => { e.preventDefault(); saveTitle(draft); }}>
        <h2>Rename game</h2>
        <label className="field">Display title
          <input autoFocus required maxLength={100} value={draft}
            onFocus={e => e.target.select()}
            onChange={e => { setDraft(e.target.value); warn(""); }} />
        </label>
        <small>Original title · {g.title}</small>
        <small>Tracking, playtime and artwork stay linked to the original game.</small>
        {error && <p role="alert">{error}</p>}
        {g.alias && <button type="button" onClick={() => saveTitle(g.title)}>Restore original title</button>}
        <div className="line wrap">
          <button type="button" onClick={() => { edit(false); setDraft(displayTitle(g)); warn(""); }}>Cancel</button>
          <button className="primary" disabled={!draft.trim()} type="submit">Save title</button>
        </div>
      </form>
    </aside>
  );
  return (
    <aside>
      <div className="panel modal options">
        <div className="line">
          <h2>{displayTitle(g)}</h2>
          <div className="spacer" />
          <button onClick={() => modal(null)} aria-label="Close">
            <X />
          </button>
        </div>
        <p className="filePath">
          {g.app ? (
            <>{g.path || g.exe}{g.launcher && !g.custom_tracking && <><br/>Launcher excluded from tracking</>}</>
          ) : (
            <>
              Play · {g.path || "No path linked"}
              <br />
              <span role="status">Timer · {timerLabel(g, controls.paused)}</span>
            </>
          )}
        </p>
        {!g.app && <button onClick={() => edit(true)}><Pencil />Rename game</button>}
        {!g.app && (
          <button
            onClick={() =>
              modal({ type: "choose", game: g, app: false, trackingOnly: true })
            }
          >
            <Activity />
            Set tracking process
          </button>
        )}
        {(!g.app || g.tracking_reset) && (
          <button disabled={savingReset} onClick={() => g.tracking_reset ? resetTracking(false) : confirm(true)}>
            <ArrowLeft />
            {g.tracking_reset ? "Resume automatic tracking" : "Reset tracking process"}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <button onClick={() => controls.grid(g)}>
          <Images />
          SteamGridDB covers
        </button>
        <button onClick={() => modal({ type: "edit", game: g })}>
          <Image />
          Artwork {g.app ? "" : "& completion"}
        </button>
        <button onClick={() => modal({ type: "choose", game: g, app: g.app })}>
          <Link2 />
          {g.path ? "Change Play executable" : "Link executable"}
        </button>
        {g.path && !g.app && (
          <button onClick={()=>confirm("play")}>
            <ArrowLeft />
            Reset Play executable
          </button>
        )}
        <button onClick={() => pref(g, "app", !g.app)}>
          <ArrowRightLeft />
          {g.app ? "Move to Games" : "Track as application"}
        </button>
        <button onClick={() => pref(g, "archived", true)}>
          <Archive />
          Archive and stop tracking
        </button>
        <small>
          Restore archived titles in Settings. Your history stays saved.
        </small>
      </div>
    </aside>
  );
}
export function Program({ data, save, close, back }) {
  const { game, drop, source, trackingOnly } = data;
  const [app, setApp] = useState(data.app);
  const [title, setTitle] = useState(game?.title || source?.title || ""),
    [value, setValue] = useState(
      drop || (trackingOnly ? game?.tracking_path || "" : game?.path) || "",
    ),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function browse() {
    try {
      const path = await invoke("browse");
      if (path) setValue(path);
    } catch (e) {
      fail(String(e));
    }
  }
  const defaultTitle = value
    .split(/[\\/]/)
    .pop()
    .replace(/\.exe$/i, "")
    .replace(/[_-]+/g, " ");
  return (
    <aside>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          try {
            await save({
              title: title.trim() || defaultTitle,
              value,
              replace: !!game,
              appKind: app,
              trackingOnly,
            });
          } catch (e) {
            fail(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        <div className="line">
          {(data.back || source) && (
            <button type="button" aria-label="Back" onClick={back}>
              <ArrowLeft />
            </button>
          )}
          <h2>
            {trackingOnly
              ? "Set tracking process"
              : game
                ? "Link executable"
                : "Add " + (app ? "app" : "game")}
          </h2>
          <div className="spacer" />
          <button type="button" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {source && (
          <div className="line procChosen">
            <Activity />
            <div className="name">
              <strong>{source.exe}</strong>
              <small>PID {source.pids.join(", ")}</small>
            </div>
          </div>
        )}
        {!game && (
          <div className="line categoryPick">
            <span>Track as</span>
            <button
              type="button"
              aria-pressed={app}
              onClick={() => setApp(true)}
            >
              <Monitor />
              App
            </button>
            <button
              type="button"
              aria-pressed={!app}
              onClick={() => setApp(false)}
            >
              <Gamepad2 />
              Game
            </button>
          </div>
        )}
        <p>
          {trackingOnly
            ? "Select the game itself after launching it. This changes only the timer."
            : game
              ? "Choose a trusted .exe for " +
                game.title +
                ". This will keep your history."
              : source
                ? source.path
                  ? "The executable was filled in from the running process."
                  : "Windows did not provide a local path. GameTime will track this filename."
                : "Choose the program you want timed, including its .exe extension."}
        </p>
        <label className="field">
          Title
          <input
            autoFocus
            disabled={!!game}
            placeholder={defaultTitle || "Display name"}
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="field">
          Executable path or filename
          <input
            required
            value={value}
            placeholder={game?.exe || "Game.exe"}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {!source && (
          <button type="button" className="secondary" onClick={browse}>
            <FolderOpen size={17} />
            Browse for .exe
          </button>
        )}
        <p>
          {trackingOnly
            ? "A full path matches one installation. A filename matches any process using that name."
            : source
              ? "Saving starts tracking on the next scan. Nothing will launch."
              : "A full path also enables launching. A filename alone enables tracking."}
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          <Check size={17} />
          {trackingOnly
            ? "Save timer"
            : game
              ? "Save link"
              : "Add " + (app ? "app" : "game")}
        </button>
      </form>
    </aside>
  );
}
