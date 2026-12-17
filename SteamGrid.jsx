import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { KeyRound, ExternalLink, Search, Check, Images, X } from "lucide-react";
import { Art } from "./library";

function SteamGrid({ library, api, initial, controls }) {
  const [selected, select] = useState(initial);
  const target = library.find((g) => g.title === selected) || library[0];
  return (
    <div className="gridPage flow">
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
  const [kind, mode] = useState("cover"),
    [page, next] = useState(0),
    [term, query] = useState(target.title),
    [result, display] = useState(null),
    [picked, pick] = useState(""),
    [msg, notify] = useState(""),
    [busy, wait] = useState(false),
    [failed, mark] = useState([]);
  async function search(e, more = false) {
    e.preventDefault();
    if (!term.trim() || !api.trim() || busy) return;
    notify("");
    if (!more) {
      display(null);
      next(0);
    }
    pick("");
    mark([]);
    wait(true);
    try {
      const i = more ? page + 1 : 0;
      const [label, urls] = await invoke("artwork", {
        title: term.trim(),
        key: api.trim(),
        page: i,
        kind,
      });
      const previous = more ? result?.[1] || [] : [];
      const merged = [...new Set([...previous, ...urls])];
      if (more && merged.length === previous.length) {
        notify(urls.length ? "No new images on this page" : "No more images");
      } else {
        display([label, merged]);
        next(i);
        notify(merged.length ? "" : "No artwork found for this title and type. Try another search or artwork type.");
      }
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
      localStorage.setItem(key, JSON.stringify({ ...meta, [kind]: picked }));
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
          <h2>Choose artwork</h2>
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
          <select
            aria-label="Artwork type"
            disabled={busy}
            value={kind}
            onChange={(e) => {
              mode(e.target.value);
              next(0);
              display(null);
              pick("");
              notify("");
            }}
          >
            {["cover", "banner", "logo", "icon"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <form onSubmit={search} className="gridQuery">
            <label className="field">
              Search SteamGridDB
              <input
                value={term}
                placeholder="Game name"
                disabled={busy}
                onChange={(e) => {
                  query(e.target.value);
                  next(0);
                  display(null);
                  pick("");
                  notify("");
                }}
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
              Apply {kind}
            </button>
          </div>
          <div className="coverGrid" data-kind={kind}>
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
                    loading="lazy"
                    src={url}
                    alt={"Cover " + (i + 1)}
                    onError={() => mark((old) => [...old, url])}
                  />
                )}
                {picked === url && <Check />}
              </button>
            ))}
          </div>
          {result[1].length > 0 && (
            <button disabled={busy} onClick={(e) => search(e, true)}>
              Load more images
            </button>
          )}
        </>
      ) : (
        <div className="gridHint">
          <Images size={20} />
          {busy
            ? "Looking up artwork…"
            : "Search by game name, select a poster, then apply it to your library."}
        </div>
      )}
    </div>
  );
}

export function Integration({
  service, library, initial, controls,
  api,
  setApi,
  credentials,
  setCredentials,
  settings,
  change,
}) {
  const [error, fail] = useState("");
  if (service === "SteamGridDB") return (
    <div className="gridPage flow">
      <div className="panel keyPanel">
        <div className="line">
          <KeyRound size={18} />
          <h2>SteamGridDB API key</h2>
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
        <label>
          <input
            type="checkbox"
            checked={!!settings.autoArt}
            onChange={(e) => change("autoArt", e.target.checked)}
          />{" "}
          Send running game titles to SteamGridDB to fill missing covers and
          banners on exact matches
        </label>
        <p></p>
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
      <SteamGrid {...{ library, api, initial, controls }} />
    </div>
  );
  return (
      <section className="panel flow">
        <h3>IGDB credentials</h3>
        <p>
          Use a Twitch client ID and matching app access token. Credentials stay
          in memory until exit.
        </p>
        <div className="line wrap">
          {["client", "token"].map((k) => (
            <input
              key={k}
              autoComplete="off"
              type="password"
              aria-label={k === "client" ? "Client ID" : "App access token"}
              placeholder={k === "client" ? "Client ID" : "App access token"}
              value={credentials[k]}
              onChange={(e) =>
                setCredentials({ ...credentials, [k]: e.target.value })
              }
            />
          ))}
        </div>
      </section>
  );
}

// Only send a running title when the user opts in. Never overwrite a manual choice.
export function useAutoArt(game, api, enabled, refresh, toast) {
  const title = game?.title;
  React.useEffect(() => {
    if (!title || !api.trim() || !enabled) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const key = "game:" + title;
      try {
        for (const kind of ["cover", "banner"]) {
          if (cancelled || JSON.parse(localStorage.getItem(key) || "{}")[kind])
            continue;
          const [match, urls] = await invoke("artwork", {
            title,
            key: api.trim(),
            kind,
            page: 0,
          });
          const normalize = (x) =>
            x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
          if (cancelled || !urls[0] || normalize(match) !== normalize(title))
            return;
          const meta = JSON.parse(localStorage.getItem(key) || "{}");
          if (!meta[kind]) {
            localStorage.setItem(
              key,
              JSON.stringify({ ...meta, [kind]: urls[0] }),
            );
            refresh((n) => n + 1);
          }
        }
      } catch (e) {
        if (!cancelled) toast(String(e));
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title, api, enabled]);
}
