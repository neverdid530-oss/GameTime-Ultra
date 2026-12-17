import { matchFiles } from "./process-list";
import { createPortal } from "react-dom";
import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Gamepad2,
  Plus,
  Monitor,
  Globe,
  Boxes,
  FolderSearch,
  HardDrive,
  ShieldCheck,
  Link2,
  X,
  Check,
} from "lucide-react";
const services = [
  ["Steam", "#83ccff", Gamepad2],
  ["Xbox", "#78db99", Monitor],
  ["Epic Games", "#d6e0f6", ShieldCheck],
  ["GOG", "#ce9dfc", Boxes],
  ["Battle.net", "#56c9ff", Globe],
  ["PlayStation", "#779aff", Gamepad2],
  ["Nintendo", "#ff777f", Gamepad2],
];
const autoscan = ["Steam", "Xbox", "Epic Games", "GOG"];
function activeLinks() {
  return JSON.parse(localStorage.launcherProfiles || "{}");
}
function same(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}
function Account({ service, library, profiles, store, close, controls }) {
  const profile = profiles[service] || { label: "", games: [] };
  const [alias, label] = useState(profile.label),
    [titles, choose] = useState(profile.games),
    [scan, found] = useState(null),
    [working, work] = useState(false),
    [message, tell] = useState(""),
    [selected, select] = useState({}),
    [filter, query] = useState("");
  const auto = autoscan.includes(service);
  const desktop = !["Nintendo", "PlayStation"].includes(service);
  const canLink = library.filter((g) => !g.app && !g.archived);
  const save = (games = titles) => {
    const clean = alias.trim();
    const next = {
      ...profiles,
      [service]: { label: clean, games: [...new Set(games)] },
    };
    store(next);
  };
  async function discover(custom) {
    work(true);
    tell("");
    try {
      const r = await invoke("discover_games", { service, custom });
      if (r) {
        found(r);
        select({});
        if (!alias && r.profiles.length === 1) label(r.profiles[0]);
        if (!r.games.length)
          tell(
            "No installed games found. Try choosing a library folder or link existing titles below.",
          );
      }
    } catch (e) {
      tell(String(e));
    } finally {
      work(false);
    }
  }
  const imports = Object.values(selected).filter(Boolean);
  async function apply() {
    work(true);
    tell("");
    const linked = [...titles],
      problems = [],
      seen = new Set(),
      saved = { ...selected };
    for (const { title, path, index } of imports) {
      const file = path.split(/[\\/]/).pop();
      if (seen.has(file.toLowerCase())) {
        problems.push(title + " shares an executable with another selection.");
        continue;
      }
      const byFile = matchFiles(library)(file, path),
        byName = library.find((g) => same(g.title, title));
      if (
        (byFile && byName && byFile !== byName) ||
        (byFile && !byName && !same(title, byFile.title) && !byFile.path) ||
        byFile?.app ||
        byName?.app ||
        byFile?.archived ||
        byName?.archived
      ) {
        problems.push(
          title + " already has a conflicting or archived library entry.",
        );
        continue;
      }
      const existing = byName || byFile;
      try {
        if (!existing || !existing.path) {
          await invoke("save_program", {
            title: existing?.title || title,
            value: path,
            replace: !!existing,
            appKind: false,
          });
        }
        linked.push(existing?.title || title);
        seen.add(file.toLowerCase());
        delete saved[index];
      } catch (e) {
        problems.push(title + " · " + String(e));
      }
    }
    try {
      save(linked);
      choose([...new Set(linked)]);
      select(saved);
      await controls.reload();
      if (!problems.length) {
        close();
        controls.toast("Saved " + service + " library.");
      } else tell(problems.join(" "));
    } catch (e) {
      tell(String(e));
    } finally {
      work(false);
    }
  }
  useEffect(() => {
    function escape(e) {
      if (e.key === "Escape" && !working) close();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [working, close]);
  return createPortal(
    <aside>
      <div
        className="panel modal accountDialog"
        role="dialog"
        aria-modal="true"
        aria-label={service + " account"}
      >
        <div className="line">
          <h2>{service} account</h2>
          <div className="spacer" />
          <button aria-label="Close" disabled={working} onClick={close}>
            <X />
          </button>
        </div>
        <p>
          Manage this profile on your PC. No passwords or online sign-in
          required.
        </p>
        <label className="field">
          Local profile name
          <input
            autoFocus
            disabled={working}
            value={alias}
            onChange={(e) => label(e.target.value)}
            placeholder="Nickname or gamertag"
            maxLength={70}
          />
        </label>
        {scan?.profiles.length > 0 && (
          <div className="line wrap">
            <small>Found on this PC</small>
            {scan.profiles.map((v, i) => (
              <button
                key={i}
                aria-pressed={v === alias}
                onClick={() => label(v)}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        {desktop && (
          <>
            <h3>Import installed games</h3>
            <div className="line wrap">
              {auto && (
                <button
                  disabled={working}
                  className="secondary"
                  onClick={() => discover(false)}
                >
                  <HardDrive />
                  Scan {service}
                </button>
              )}
              <button
                disabled={working}
                className="secondary"
                onClick={() => discover(true)}
              >
                <FolderSearch />
                Choose library folder
              </button>
            </div>
            <p>
              Choose the folder containing your game folders. Review the .exe
              for each selected game. Imports fill missing paths. Existing links
              and playtime stay intact.
            </p>
          </>
        )}
        {working && <small>Working…</small>}
        {message && <p role="alert">{message}</p>}
        {scan?.games.length > 0 && (
          <div className="importList">
            {scan.games.map(({ title, paths }, i) => {
              const choice = selected[i]?.path || paths[0];
              return (
                <div className="importItem" key={i}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={working || !paths.length}
                      checked={!!selected[i]}
                      onChange={(e) =>
                        select({
                          ...selected,
                          [i]: e.target.checked
                            ? { title, path: choice, index: i }
                            : null,
                        })
                      }
                    />
                    {title}
                  </label>
                  {paths.length ? (
                    <select
                      disabled={working}
                      aria-label={"Executable for " + title}
                      value={choice}
                      title={choice}
                      onChange={(e) =>
                        select({
                          ...selected,
                          [i]: { title, path: e.target.value, index: i },
                        })
                      }
                    >
                      {paths.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <small>No .exe found. Add it from Processes.</small>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <h3>Link library games · {titles.length}</h3>
        <input
          type="search"
          placeholder="Filter games"
          value={filter}
          onChange={(e) => query(e.target.value)}
        />
        <div className="checks">
          {canLink
            .filter((g) => g.title.toLowerCase().includes(filter.toLowerCase()))
            .map((g) => (
              <label key={g.title}>
                <input
                  type="checkbox"
                  disabled={working}
                  checked={titles.includes(g.title)}
                  onChange={(e) =>
                    choose(
                      e.target.checked
                        ? [...titles, g.title]
                        : titles.filter((t) => t !== g.title),
                    )
                  }
                />
                {g.title}
              </label>
            ))}
        </div>
        <div className="line actionFoot">
          {profiles[service] && (
            <button
              disabled={working}
              onClick={() => {
                const next = { ...profiles };
                delete next[service];
                store(next);
                close();
              }}
            >
              Unlink profile
            </button>
          )}
          <div className="spacer" />
          <button
            className="primary"
            disabled={
              working || (!alias.trim() && !titles.length && !imports.length)
            }
            onClick={apply}
          >
            <Check />
            {imports.length
              ? "Import " + imports.length + " & save"
              : "Save profile"}
          </button>
        </div>
      </div>
    </aside>,
    document.querySelector("main"),
  );
}
export function Launchers({ library, controls }) {
  const [profiles, update] = useState(activeLinks),
    [dialog, open] = useState(""),
    [help, expand] = useState(false);
  function store(next) {
    localStorage.launcherProfiles = JSON.stringify(next);
    update(next);
  }
  return (
    <div className="accounts">
      <div className="panel line accountInfo">
        <ShieldCheck />
        <span>
          Local profiles and game imports. Removing a profile keeps all games
          and playtime.
        </span>
        <div className="spacer" />
        <button onClick={() => expand(!help)}>
          {help ? "Hide guide" : "Show me how"}
        </button>
      </div>
      {help && (
        <div className="panel guide">
          <p>
            Open a platform and enter a display name or scan Steam to find local
            profile names. Select installed games to import, or link titles
            already in your library. Steam and Epic use installation manifests.
            GOG and Xbox use default game folders. Battle.net uses a folder you
            choose.
          </p>
          <p>
            Profiles are local labels. No online authentication, cloud history
            or platform trophies are synced. PlayStation and Nintendo support
            manual library links only.
          </p>
        </div>
      )}
      <div className="accountCards">
        {services.map(([name, color, Icon]) => {
          const profile = profiles[name],
            games = library.filter(
              (g) => profile?.games.includes(g.title) && !g.app && !g.archived,
            );
          return (
            <div className="panel platform" key={name}>
              <div className="line">
                <div className="platformIcon" style={{ color }}>
                  <Icon />
                </div>
                <div className="name">
                  <h2>{name}</h2>
                  <small>
                    {profile
                      ? "Local · " + (profile.label || name)
                      : "No local profile"}
                  </small>
                </div>
              </div>
              <p>
                {name === "Steam"
                  ? "Find local Steam names and installed titles."
                  : name === "Epic Games"
                    ? "Import games from Epic install manifests."
                    : name === "Xbox" || name === "GOG"
                      ? "Scan installed game folders or link library games."
                      : name === "Battle.net"
                        ? "Import from a game library folder."
                        : "Assign games to a local profile manually."}
              </p>
              {profile && (
                <div className="tags">
                  {games.map((g) => (
                    <button
                      key={g.title}
                      onClick={() =>
                        controls.modal({ type: "options", game: g })
                      }
                    >
                      {g.title}
                    </button>
                  ))}
                  {!games.length && <small>No linked games</small>}
                </div>
              )}
              <button
                className={profile ? "secondary" : "primary"}
                onClick={() => open(name)}
              >
                {profile ? <Link2 /> : <Plus />}
                {profile ? "Manage profile" : "Add profile"}
              </button>
            </div>
          );
        })}
      </div>
      {dialog && (
        <Account
          service={dialog}
          profiles={profiles}
          store={store}
          close={() => open("")}
          library={library}
          controls={controls}
        />
      )}
    </div>
  );
}
