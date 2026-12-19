import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Radar,
  Check,
  EyeOff,
  RotateCcw,
  Settings2,
  Activity,
  ScanSearch,
  Sparkles,
  Radio,
  CircleHelp,
} from "lucide-react";
import { formatDate, playtime } from "./display";
import { Art } from "./library";

const modes = [
  [
    "auto",
    "Automatic",
    "GameTime learns matching game clients and keeps the original Play shortcut. Uncertain matches wait for review.",
  ],
  [
    "review",
    "Ask first",
    "Review new games before their time appears in your library.",
  ],
  ["off", "Off", "Only games and apps already in the library are tracked."],
];
export function Discovery({ controls, games, paused }) {
  const [data, update] = useState(null),
    [tab, pick] = useState("review"),
    [error, fail] = useState(""),
    [busy, work] = useState(false),
    [draft, edit] = useState({});
  const seq = useRef(0);
  async function load() {
    const id = ++seq.current;
    try {
      const result = await invoke("discovery_report");
      if (id === seq.current && result) {
        update(result);
        fail("");
      }
    } catch (e) {
      if (id === seq.current) fail(String(e));
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 4000);
    return () => {
      clearInterval(timer);
      seq.current++;
    };
  }, []);
  async function change(action, key = "", value = "") {
    work(true);
    try {
      await invoke("discovery_change", { action, key, value });
      await Promise.all([load(), controls.reload()]);
      if (action === "approve") {
        controls.toast("Added to Games with recorded playtime.");
        pick("added");
      }
      if (action === "restore")
        controls.toast("This program can be discovered again.");
    } catch (e) {
      controls.toast(String(e));
    } finally {
      work(false);
    }
  }
  const entries = data?.entries || [];
  const tabs = [
    ["review", "For review", ScanSearch],
    ["added", "Added", Check],
    ["ignored", "Ignored", EyeOff],
  ];
  const visible = entries.filter((e) => e.state === tab);
  return (
    <div className="discovery">
      <section className="panel scanSettings">
        <div className="line wrap">
          <span className="radarBadge">
            <Radar size={25} />
          </span>
          <div>
            <h2>Game discovery</h2>
            <small>
              {paused
                ? "Tracking paused"
                : data?.mode === "off"
                  ? "Discovery off"
                  : "On this PC · checks on focus and every 4 seconds"}
            </small>
          </div>
          <div className="spacer" />
          <div className="segments" role="group" aria-label="Game discovery">
            {modes.map(([key, label]) => (
              <button
                key={key}
                disabled={busy || !data}
                aria-pressed={data?.mode === key}
                onClick={() => change("mode", "", key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p>{modes.find((m) => m[0] === data?.mode)?.[2]}</p>
        <details>
          <summary>
            <CircleHelp size={16} /> Playing through a launcher?
          </summary>
          <p>
            Open your game normally. Keep it in front for a few
            seconds. Strong matches can finish detection after you switch windows. Uncertain matches go to review.
            Unknown executables without game clues can be added from Processes.
          </p>
          <p>
            For a game you already have, choose Games → ••• → Set tracking
            process. Select the running game .exe. Play will still use your
            original launcher. Review time stays separate until approved.
            Ignoring a suggestion discards its review time.
          </p>
        </details>
      </section>
      <div className="line awardTabs">
        {tabs.map(([key, label, I]) => (
          <button
            aria-pressed={tab === key}
            key={key}
            onClick={() => pick(key)}
          >
            <I />
            {label}
            <small>{entries.filter((e) => e.state === key).length}</small>
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p>Checking saved discoveries…</p>
      ) : !visible.length ? (
        <section className="panel empty">
          <Sparkles />
          <h2>
            {tab === "review"
              ? "Nothing to review"
              : tab === "added"
                ? "No discoveries added yet"
                : "No ignored games"}
          </h2>
          <small>
            {tab === "review"
              ? "Games waiting for your approval will appear here."
              : "Choose another tab to see more."}
          </small>
        </section>
      ) : (
        visible.map((e) => {
          const game = games.find((g) => g.title === e.label),
            live = e.live || (tab === "added" && game?.live);
          return (
            <section key={e.key} className="panel scanRow">
              {game && tab === "added" ? (
                <Art game={game} />
              ) : (
                <span className="radarBadge">
                  {live ? <Radio /> : <Activity />}
                </span>
              )}
              <div className="scanDetails">
                {tab === "review" ? (
                  <input
                    aria-label={"Game title for " + e.label}
                    value={draft[e.key] ?? e.label}
                    onChange={(ev) =>
                      edit({ ...draft, [e.key]: ev.target.value })
                    }
                    maxLength={80}
                  />
                ) : (
                  <h3>{e.label}</h3>
                )}
                <small>
                  {e.reason} · {live ? "Running" : formatDate(e.seen)}
                  {tab === "review"
                    ? " · " + playtime(e.seconds) + " pending"
                    : ""}
                  {game?.archived ? " · Archived" : ""}
                </small>
                <small className="scanPath" title={e.path}>
                  {e.path}
                </small>
              </div>
              <div className="line wrap">
                {tab === "review" ? (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => change("ignore", e.key)}
                    >
                      <EyeOff />
                      Ignore
                    </button>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        change("approve", e.key, draft[e.key] ?? e.label)
                      }
                    >
                      <Check />
                      Add game
                    </button>
                  </>
                ) : tab === "ignored" ? (
                  <button
                    disabled={busy}
                    className="secondary"
                    onClick={() => change("restore", e.key)}
                  >
                    <RotateCcw />
                    Allow again
                  </button>
                ) : (
                  game &&
                  !game.archived && (
                    <button
                      className="secondary"
                      onClick={() => controls.modal({ type: "options", game })}
                    >
                      <Settings2 />
                      Manage
                    </button>
                  )
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
