import React, { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Search,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Plus,
  ArrowRight,
  FolderOpen,
  Undo2,
  Activity,
  X,
  Check,
  Link2,
} from "lucide-react";
import { processRows, memorySize, silverClient } from "./process-list";

export function ProcessTable({
  library,
  controls,
  target,
  trackingOnly = false,
  app = true,
  compact = false,
  active = true,
}) {
  const [items, setItems] = useState(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [term, query] = useState(""),
    [filter, choose] = useState("All"),
    [order, sort] = useState(["memory", true]),
    [auto, toggle] = useState(true);
  const [opened, open] = useState(null);
  const [saving, save] = useState(false);
  async function changeTracking(game, field, value) {
    if (saving) return;
    save(true);
    try {
      await controls.pref(game, field, value, true);
      open(null);
    } finally {
      save(false);
    }
  }
  const pending = useRef(false),
    box = useRef();
  async function refresh() {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    try {
      const next = await invoke("running_processes");
      setItems(next);
      fail("");
    } catch (e) {
      fail(String(e));
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    if (!active || opened) return;
    if (!items || auto) refresh();
    if (auto) {
      const id = setInterval(() => {
        if (!document.hidden) refresh();
      }, 3500);
      return () => clearInterval(id);
    }
  }, [auto, active, opened]);
  const rows = processRows(items || [], library, term, filter, ...order);
  function select(p) {
    const game = target || p.match;
    if (p.match?.archived) {
      changeTracking(p.match, "archived", false);
      return;
    }
    controls.modal({
      type: "add",
      game,
      app: game?.app ?? (silverClient(p.exe) ? false : app),
      source: p,
      trackingOnly,
      drop: p.path || p.exe,
      back: compact
        ? { type: "choose", game: target, app, trackingOnly }
        : null,
    });
  }
  return (
    <div className={"processPanel panel" + (compact ? " compact" : "")}>
      <div className="processTools line">
        <label className="search">
          <Search size={16} />
          <input
            type="search"
            autoFocus
            aria-label="Search processes"
            placeholder="Search name, .exe, PID or path"
            value={term}
            onChange={(e) => {
              open(null);
              query(e.target.value);
              box.current?.scrollTo(0, 0);
            }}
          />
        </label>
        <label className="autoRefresh">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => toggle(e.target.checked)}
          />
          Auto refresh
        </label>
        <button
          className="secondary"
          disabled={busy}
          onClick={refresh}
          title="Refresh processes"
        >
          <RefreshCw size={16} className={busy ? "spin" : ""} />
          Refresh
        </button>
      </div>
      <div className="line processFilters">
        {["All", "New", "In library"].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              open(null);
              choose(f);
              box.current?.scrollTo(0, 0);
            }}
          >
            {f}
          </button>
        ))}
        <div className="spacer" />
        <small>
          {items
            ? rows.length + (rows.length === 1 ? " executable" : " executables")
            : "Reading processes…"}
        </small>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="processScroll" ref={box}>
        <div className="processRow heading">
          {[
            ["name", "Name"],
            ["pid", "PID"],
            ["cpu", "CPU"],
            ["memory", "Memory"],
          ].map(([k, label]) => (
            <button
              type="button"
              className={order[0] === k ? "sorted" : ""}
              key={k}
              onClick={() => {
                sort([k, order[0] === k ? !order[1] : k !== "name"]);
                box.current?.scrollTo(0, 0);
              }}
            >
              {label}
              {order[0] === k && (order[1] ? <ChevronDown /> : <ChevronUp />)}
            </button>
          ))}
          <span>Library</span>
        </div>
        {rows.map((p) => {
          const occupied =
            !!target && p.match && p.match.title !== target.title;
          const linked =
            !trackingOnly &&
            p.match &&
            !p.match.archived &&
            (!p.path ||
              p.match.tracking_path?.toLowerCase() === p.path.toLowerCase() ||
              (!p.match.custom_tracking &&
                p.path.toLowerCase() === p.match.path?.toLowerCase()));
          const managed = !target && !!p.match && !p.match.archived;
          const key = JSON.stringify([p.exe,p.path,p.match?.title]);
          const expanded = managed && opened === key;
          const disabled = !!occupied || (!!linked && !managed) || saving;
          const action = occupied
            ? "In library"
            : p.match?.archived
              ? "Restore"
              : linked || managed
                ? p.match.app
                  ? "App"
                  : "Game"
                : target
                  ? "Select"
                  : p.match
                    ? "Link"
                    : "Add";
          const Icon = occupied || linked || managed
            ? Check
            : p.match?.archived
              ? Undo2
              : target
                ? ArrowRight
                : p.match
                  ? Link2
                  : Plus;
          const ids = p.pids.join(", ");
          return (
            <React.Fragment key={key}>
            <button
              type="button"
              aria-expanded={managed ? expanded : undefined}
              className={"processRow item" + (managed ? " present manageProcess" : disabled ? " present" : "")}
              disabled={disabled}
              aria-label={action + " " + p.exe}
              title={
                (p.path || "Path unavailable • track by filename") +
                " • PID " +
                ids
              }
              onClick={() => managed ? open(expanded ? null : key) : select(p)}
            >
              <span className="processName">
                <span
                  className="monogram"
                  style={{
                    "--hue":
                      (p.exe.charCodeAt(0) * 31 + p.exe.length * 43) % 360,
                  }}
                >
                  {p.title.slice(0, 1).toUpperCase()}
                </span>
                <span className="name">
                  <strong>
                    {p.title}
                    {p.pids.length > 1 && " (" + p.pids.length + ")"}
                  </strong>
                  <small>
                    {p.exe}
                    {!p.path && " · filename only"}
                  </small>
                </span>
              </span>
              <span>
                {p.pids[0]}
                {p.pids.length > 1 && <small> +{p.pids.length - 1}</small>}
              </span>
              <span
                className="metric"
                style={{ "--level": Math.min(1, p.cpu / 30) }}
              >
                {p.cpu.toFixed(1)}%
              </span>
              <span
                className="metric"
                style={{ "--level": Math.min(1, p.memory / 1024 ** 3) }}
              >
                {memorySize(p.memory)}
              </span>
              <span className="procAction">
                <Icon size={14} />
                {action}
                {managed && (expanded ? <ChevronUp/> : <ChevronDown/>)}
              </span>
            </button>
            {expanded && (
              <div className="processActions" role="group" aria-label={"Tracking options for " + p.exe}
                ref={el => { if(el) el.scrollIntoView({block:"nearest"}); }}>
                <strong>{p.title}</strong>
                <small>{p.exe} · Untracking stops this title’s timer and keeps its history. Restore it here or in Settings.</small>
                <div className="line wrap">
                  <button disabled={saving} className="secondary" onClick={()=>changeTracking(p.match,"archived",true)}>Untrack</button>
                  <button disabled={saving} className="primary" onClick={()=>changeTracking(p.match,"app",!p.match.app)}>
                    {p.match.app ? "Move to Games" : "Move to Apps"}
                  </button>
                  {!linked && <button disabled={saving} onClick={()=>select(p)}>Link executable</button>}
                  <button disabled={saving} onClick={()=>open(null)}>Cancel</button>
                </div>
              </div>
            )}
            </React.Fragment>
          );
        })}
        {!error && items && !rows.length && (
          <div className="empty">
            <Search />
            <h3>No matching processes</h3>
            <small>Start the program or change the search filter.</small>
          </div>
        )}
        {!items && !error && (
          <div className="empty">
            <Activity size={30} />
            <small>Checking running programs…</small>
          </div>
        )}
      </div>
      <small className="procNote">
        Processes sharing a path are grouped. CPU and memory are estimates.
        Hover over a row for its path and PIDs.
      </small>
    </div>
  );
}
export function ProcessDialog({ data, library, controls }) {
  const { game, app } = data;
  return (
    <aside>
      <div className="modal processModal">
        <div className="line">
          <h2>
            {data.trackingOnly
              ? "Track " + game.title
              : game
                ? "Link " + game.title
                : app
                  ? "Add app"
                  : "Add game"}
          </h2>
          <div className="spacer" />
          <button aria-label="Close" onClick={() => controls.modal(null)}>
            <X />
          </button>
        </div>
        {data.trackingOnly && (
          <p>
            Launch the game through its usual launcher, then select the running
            game .exe. Play and your saved history stay unchanged.
          </p>
        )}
        <div className="line modeBar">
          <button aria-pressed={true}>
            <Activity />
            Running processes
          </button>
          <button
            onClick={() =>
              controls.modal({
                type: "add",
                game,
                app,
                trackingOnly: data.trackingOnly,
                back: data,
              })
            }
          >
            <FolderOpen />
            Browse or enter .exe
          </button>
        </div>
        <ProcessTable
          compact
          library={library}
          controls={controls}
          target={game}
          trackingOnly={!!data.trackingOnly}
          app={app}
        />
      </div>
    </aside>
  );
}
