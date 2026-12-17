import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { KeyRound, ExternalLink, Search, Check, Images, X } from "lucide-react";
import { Art } from "./library";

export function SteamGrid({ library, api, setApi, initial, controls }) {
  const [selected, select] = useState(initial);
  const target = library.find((g) => g.title === selected) || library[0];
  const [error, fail] = useState("");
  return (
    <div className="gridPage flow">
      <div className="panel keyPanel">
        <div className="line">
          <KeyRound size={18} />
          <h2>API key</h2>
          <div className="spacer" />
          <button
            className="secondary"
            onClick={() =>
              invoke("steamgrid_preferences").catch((e) => fail(String(e)))
            }
          >
            Get API key <ExternalLink />
          </button>
        </div>
        <p>
          Sign in to SteamGridDB and paste your personal key here. GameTime
          keeps it in memory until you exit.
        </p>
        <div className="line">
          <input
            type="password"
            autoComplete="off"
            aria-label="SteamGridDB API key"
            placeholder="Paste SteamGridDB API key"
            value={api}
            onChange={(e) => setApi(e.target.value)}
          />
          {api && (
            <button onClick={() => setApi("")}>
              <X />
              Clear key
            </button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
      {target ? (
        <GridSearch
          key={target.title}
          {...{ target, library, select, api, controls }}
        />
      ) : (
        <div className="panel">
          Add a game or app first to choose its artwork.
        </div>
      )}
    </div>
  );
}

function GridSearch({ target, library, select, api, controls }) {
  const [term, query] = useState(target.title),
    [result, display] = useState(null),
    [picked, pick] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [failed, mark] = useState([]);
  async function search(e) {
    e.preventDefault();
    if (!term.trim() || !api.trim() || busy) return;
    notify("");
    display(null);
    pick("");
    mark([]);
    wait(true);
    try {
      display(await invoke("artwork", { title: term.trim(), key: api.trim() }));
    } catch (e) {
      notify(String(e));
    } finally {
      wait(false);
    }
  }
  function save() {
    if (!picked || failed.includes(picked)) return;
    try {
      const key = "game:" + target.title;
      const meta = JSON.parse(localStorage.getItem(key) || "{}");
      localStorage.setItem(key, JSON.stringify({ ...meta, cover: picked }));
      controls.artSaved(target);
    } catch (e) {
      notify("Could not save this cover. Check available local storage.");
    }
  }
  return (
    <div className="panel artworkPanel">
      <div className="artChoice">
        <div className="coverPreview">
          <Art game={{ ...target, cover: picked || target.cover }} />
          <small>{picked ? "Preview" : "Current cover"}</small>
        </div>
        <div className="gridInputs">
          <h2>Choose a cover</h2>
          <label className="field">
            Library title
            <select
              value={target.title}
              onChange={(e) => select(e.target.value)}
            >
              {library.map((g) => (
                <option key={g.title} value={g.title}>
                  {g.title}
                  {g.app ? " · App" : ""}
                </option>
              ))}
            </select>
          </label>
          <form onSubmit={search} className="gridQuery">
            <label className="field">
              Search SteamGridDB
              <input
                value={term}
                placeholder="Game name"
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <button
              className="primary"
              disabled={!api.trim() || !term.trim() || busy}
            >
              <Search />
              {busy ? "Searching…" : "Search"}
            </button>
          </form>
        </div>
      </div>
      {msg && <p role="alert">{msg}</p>}
      {result ? (
        <>
          <div className="line found">
            <h3>{result[0]}</h3>
            <div className="spacer" />
            <button
              disabled={!picked || failed.includes(picked)}
              className="primary"
              onClick={save}
            >
              <Check />
              Apply cover
            </button>
          </div>
          <div className="coverGrid">
            {result[1].map((url, i) => (
              <button
                key={url}
                aria-pressed={picked === url}
                disabled={failed.includes(url)}
                onClick={() => pick(url)}
              >
                {failed.includes(url) ? (
                  "Unavailable"
                ) : (
                  <img
                    src={url}
                    alt={"Cover " + (i + 1)}
                    onError={() => mark((old) => [...old, url])}
                  />
                )}
                {picked === url && <Check />}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="gridHint">
          <Images size={20} />
          {busy
            ? "Looking up portrait covers…"
            : "Search by game name, select a poster, then apply it to your library."}
        </div>
      )}
    </div>
  );
}
