import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  LibraryBig,
  ChartNoAxesCombined,
  History,
  Settings,
  Plus,
  Search,
  Pin,
  ChevronRight,
  Radio,
  FolderOpen,
  ArrowRight,
  Gamepad2,
  Menu,
  Check,
  RefreshCw,
  X,
} from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import "./style.css";
import {
  duration,
  total,
  clip,
  fromTime,
  type Data,
  type Game,
  type Range,
} from "./stats";
import {
  supported,
  read,
  changeGame,
  setTracking,
  addGame,
  running,
  native,
  match,
  type Process,
} from "./data";
import {
  Art,
  Hero,
  Filters,
  Cards,
  Grid,
  Rows,
  Modal,
  Details,
} from "./widgets";

const nav = ["Dashboard", "Library", "Statistics", "Sessions"] as const;
type Page = (typeof nav)[number];
const colors = ["#8661f6", "#497bf4", "#d45395", "#138f80", "#ce6631"];
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : String(e);

function Add({ saved }: { saved: () => void }) {
  const [title, setTitle] = useState(""),
    [exe, setExe] = useState(""),
    [path, setPath] = useState<string | null>(null),
    [steam, setSteam] = useState("");
  const [list, setList] = useState<Process[]>([]),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  function choose(name: string, path: string | null) {
    setExe(name);
    setPath(path);
    const entry = match(name);
    setTitle(
      String(entry?.[1] || name.replace(/\.exe$/i, "").replace(/[_-]/g, " ")),
    );
    setSteam(String(entry?.[0] || ""));
  }
  async function browse() {
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: "Game executable", extensions: ["exe"] }],
      });
      if (path) choose(path.split(/[\\/]/).pop()!, path);
    } catch (e) {
      setErr(errorMessage(e));
    }
  }
  async function scan() {
    try {
      setList(await running());
    } catch (e) {
      setErr(errorMessage(e));
    }
  }
  useEffect(() => {
    if (native) void scan();
  }, []);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || !/^([^/\\:]+)\.exe$/i.test(exe.trim()))
          return setErr("Enter a game title and a filename ending in .exe.");
        setBusy(true);
        try {
          await addGame({
            title: title.trim(),
            exe: exe.trim(),
            path,
            steam: Number(steam),
          });
          saved();
        } catch (e) {
          setErr(errorMessage(e));
          setBusy(false);
        }
      }}
    >
      <p>
        {native
          ? "Choose a file for an exact path match or type a process name to match any folder."
          : "Browser demo · Add a sample entry here. File selection and automatic tracking require Playtrace for Windows."}
      </p>
      {native && (
        <div className="process">
          <button type="button" onClick={browse} className="secondary">
            <FolderOpen />
            Browse files
          </button>
          <select
            aria-label="Running processes"
            value=""
            onChange={(e) => {
              const item = list[Number(e.target.value)];
              choose(item.exe, item.path);
            }}
          >
            <option disabled value="">
              Running processes
            </option>
            {list.map((p, i) => (
              <option key={i} value={i}>
                {p.exe} {p.path && " · " + p.path}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon"
            aria-label="Refresh processes"
            onClick={scan}
          >
            <RefreshCw />
          </button>
        </div>
      )}
      <label>
        Executable
        <input
          required
          autoFocus
          placeholder="Example.exe"
          maxLength={255}
          value={exe}
          onChange={(e) => {
            setExe(e.target.value);
            setPath(null);
            const entry = match(e.target.value);
            if (entry) choose(e.target.value, null);
          }}
        />
      </label>
      {path && <small>{path}</small>}
      <label>
        Game title
        <input
          required
          placeholder="Game name"
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        Steam app ID <small>Optional, for artwork</small>
        <input
          type="number"
          min="1"
          max="4294967295"
          placeholder="e.g. 1245620"
          value={steam}
          onChange={(e) => setSteam(e.target.value)}
        />
      </label>
      {err && <p role="alert">{err}</p>}
      <button className="primary" disabled={busy}>
        <Plus /> Add game
      </button>
    </form>
  );
}

function App() {
  const [data, setData] = useState<Data>({
    games: [],
    sessions: [],
    tracking: true,
  });
  const [error, setError] = useState(""),
    [page, setPage] = useState<Page>("Dashboard"),
    [menu, setMenu] = useState(false);
  const [range, setRange] = useState<Range>("30 days"),
    [modal, setModal] = useState<number | "settings" | "add" | null>(null);
  const [accent, setAccent] = useState(
    localStorage.getItem("accent") || colors[0],
  );
  const [query, setQuery] = useState(""),
    [sort, setSort] = useState("Last played"),
    [focused, setFocus] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const refresh = () =>
    read()
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    void refresh();
    const timer = native ? setInterval(refresh, 3000) : undefined;
    const keyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") {
        search.current?.blur();
        setFocus(false);
        setMenu(false);
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", keyboard);
    };
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", accent);
    localStorage.setItem("accent", accent);
  }, [accent]);
  const now = Math.floor(Date.now() / 1000);
  const { games, sessions, tracking } = data;
  const filtered = clip(sessions, fromTime(range, now), now);
  const active = games.find((g) => g.id === modal);
  const preview = supported.find((g) => g.id === modal);
  const suggestions = supported.filter(
    (g) => !games.some((added) => match(added.exe) === match(g.exe)),
  );
  const pinned = games.filter((g) => g.pinned);
  const searchResults = [...games, ...suggestions].filter((g) =>
    (g.title + " " + g.exe).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const byTime = (g: Game) => sessions.filter((s) => s.game === g.id);
  const recent = games
    .slice()
    .sort((a, b) => (byTime(b)[0]?.end || 0) - (byTime(a)[0]?.end || 0));
  const played = recent.filter((g) => byTime(g).length);
  const ranked = games
    .map((game) => ({
      game,
      seconds: total(filtered.filter((s) => s.game === game.id)),
    }))
    .filter((r) => r.seconds)
    .sort((a, b) => b.seconds - a.seconds);
  function go(p: Page) {
    setPage(p);
    setMenu(false);
    setFocus(false);
    setQuery("");
    window.scrollTo(0, 0);
  }
  function show(g: Game) {
    setMenu(false);
    setFocus(false);
    setQuery("");
    setModal(g.id);
  }
  function update(action: Promise<unknown>) {
    action.then(refresh).catch((e) => {
      setModal(null);
      setError(errorMessage(e));
    });
  }
  const switchTracking = (
    <button
      className="setting"
      role="switch"
      aria-checked={tracking}
      onClick={() => update(setTracking(!tracking))}
    >
      Auto-detection
      <span className="toggle" />
    </button>
  );
  const filter = <Filters range={range} pick={setRange} />;
  const onDashboard = page === "Dashboard";
  const sorted =
    sort === "Last played"
      ? recent
      : games
          .slice()
          .sort((a, b) =>
            sort === "Title"
              ? a.title.localeCompare(b.title)
              : total(byTime(b)) - total(byTime(a)),
          );
  return (
    <>
      {menu && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Playtrace
        </div>
        <nav>
          {nav.map((p, i) => {
            const Icon = [
              LayoutDashboard,
              LibraryBig,
              ChartNoAxesCombined,
              History,
            ][i];
            return (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => go(p)}
              >
                <Icon />
                {p}
              </button>
            );
          })}
        </nav>
        <section className="pinned">
          <h4>
            <Pin />
            Pinned
          </h4>
          {pinned.map((g) => (
            <button key={g.id} onClick={() => show(g)}>
              <div className="thumb">
                <Art game={g} />
              </div>
              <span>{g.title}</span>
            </button>
          ))}
          {!pinned.length && (
            <p>Pin a game from its details to keep it here.</p>
          )}
        </section>
        <footer>
          <button
            className={"detector " + (tracking ? "enabled" : "")}
            onClick={() => {
              setMenu(false);
              setModal("settings");
            }}
          >
            <Radio />
            <div>
              <strong>
                {!native
                  ? "Demo mode"
                  : tracking
                    ? "Detection on"
                    : "Detection off"}
              </strong>
              <small>
                {native
                  ? tracking
                    ? "Watching for games"
                    : "Tracking paused"
                  : "Sample library"}
              </small>
            </div>
            <ChevronRight />
          </button>
          <button
            onClick={() => {
              setMenu(false);
              setModal("settings");
            }}
          >
            <Settings />
            Settings<small>v1.0</small>
          </button>
        </footer>
      </aside>
      <main>
        <div className="wrap">
          <header>
            <button
              className="hamburger icon"
              aria-label="Navigation"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <h1>{page}</h1>
            <div
              className="search"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
              }}
            >
              <Search />
              <input
                aria-label="Search games"
                ref={search}
                placeholder="Search games..."
                value={query}
                onFocus={() => setFocus(true)}
                onChange={(e) => {
                  setFocus(true);
                  setQuery(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults[0]) {
                    e.preventDefault();
                    show(searchResults[0]);
                  }
                }}
              />
              {query ? (
                <button
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    search.current?.focus();
                  }}
                >
                  <X />
                </button>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
              {focused && (
                <div className="results">
                  {searchResults.slice(0, 8).map((g) => (
                    <button key={g.id} onClick={() => show(g)}>
                      <div className="thumb">
                        <Art game={g} />
                      </div>
                      {g.title}
                    </button>
                  ))}
                  {!searchResults.length && <p>No matching games</p>}
                </div>
              )}
            </div>
            <button
              className="primary add"
              aria-label="Add game"
              onClick={() => setModal("add")}
            >
              <Plus />
              <span>Add game</span>
            </button>
          </header>
          {error && <p role="alert">{error}</p>}
          {onDashboard && (
            <Hero
              games={played.length ? played : recent}
              sessions={sessions}
              now={now}
              select={show}
              add={() => setModal("add")}
            />
          )}
          {(onDashboard || page === "Statistics") && (
            <>
              <div className="heading activity">
                <h2>Play activity</h2>
                {filter}
              </div>
              <Cards sessions={filtered} range={range} now={now} />
            </>
          )}
          {onDashboard && (
            <>
              <div className="heading">
                <h2>{played.length ? "Recently played" : "Supported games"}</h2>
                <button className="link" onClick={() => go("Library")}>
                  View library
                  <ArrowRight />
                </button>
              </div>
              {played.length ? (
                <Grid
                  games={played.slice(0, 6)}
                  sessions={sessions}
                  select={show}
                  limited
                />
              ) : (
                <Grid
                  games={supported.slice(0, 6)}
                  sessions={[]}
                  select={show}
                  limited
                />
              )}
            </>
          )}
          {page === "Library" && (
            <>
              <div className="heading">
                <h2>
                  All games <small>{games.length}</small>
                </h2>
                <select
                  aria-label="Sort library"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  {["Last played", "Title", "Playtime"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <Grid games={sorted} sessions={sessions} select={show} />
              {!games.length && (
                <div className="empty">
                  <Gamepad2 />
                  Add a game or launch a supported title.
                </div>
              )}
              {suggestions.length > 0 && (
                <>
                  <div className="heading">
                    <h2>Supported games</h2>
                  </div>
                  <Grid games={suggestions} sessions={[]} select={show} />
                </>
              )}
            </>
          )}
          {page === "Statistics" && (
            <>
              <div className="heading">
                <h2>Most played</h2>
              </div>
              <div className="ranking">
                {ranked.map(({ game, seconds }) => (
                  <button key={game.id} onClick={() => show(game)}>
                    <div className="thumb">
                      <Art game={game} />
                    </div>
                    <b>{game.title}</b>
                    <div>
                      <span
                        style={{
                          width: (seconds / ranked[0].seconds) * 100 + "%",
                        }}
                      />
                    </div>
                    {duration(seconds)}
                  </button>
                ))}
              </div>
              {!ranked.length && <p>No playtime in this range.</p>}
            </>
          )}
          {page === "Sessions" && (
            <>
              <div className="heading activity">
                <h2>Session history</h2>
                {filter}
              </div>
              <Rows
                sessions={filtered}
                games={games}
                select={show}
                key={range}
              />
            </>
          )}
        </div>
      </main>
      {preview && (
        <Modal title={preview.title} close={() => setModal(null)}>
          <div className="detail">
            <div className="poster">
              <Art game={preview} />
            </div>
            <div>
              <b>Automatic detection supported</b>
              <p>{preview.exe}</p>
              <p>
                Playtrace recognizes this executable on Windows. Add it now or
                let it appear the first time you play.
              </p>
            </div>
          </div>
          <button
            className="primary"
            onClick={() => {
              setModal(null);
              update(
                addGame({
                  title: preview.title,
                  exe: preview.exe,
                  steam: preview.steam,
                  path: null,
                }),
              );
              go("Library");
            }}
          >
            <Plus /> Add to library
          </button>
        </Modal>
      )}
      {active && (
        <Modal title={active.title} close={() => setModal(null)}>
          <Details
            game={active}
            sessions={sessions}
            change={(g) => update(changeGame(g))}
          />
        </Modal>
      )}
      {modal === "add" && (
        <Modal title="Add game" close={() => setModal(null)}>
          <Add
            saved={() => {
              setModal(null);
              go("Library");
              void refresh();
            }}
          />
        </Modal>
      )}
      {modal === "settings" && (
        <Modal title="Settings" close={() => setModal(null)}>
          {switchTracking}
          <p>
            {native
              ? "While Playtrace is open, it checks running games every three seconds. Pausing ends active sessions. History is saved locally in SQLite."
              : "This browser preview uses sample sessions. Windows process detection and SQLite are available in the desktop app."}
          </p>
          <h3>Accent color</h3>
          <div className="colors">
            {colors.map((c, i) => (
              <button
                key={c}
                style={{ background: c }}
                aria-label={["Violet", "Blue", "Pink", "Teal", "Orange"][i]}
                aria-pressed={accent === c}
                onClick={() => setAccent(c)}
              >
                {c === accent && <Check />}
              </button>
            ))}
          </div>
          <p>Playtrace v1.0 · Artwork from Steam</p>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
