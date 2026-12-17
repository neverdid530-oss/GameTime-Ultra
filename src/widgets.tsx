import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  CalendarDays,
  ArrowUpRight,
  Gamepad2,
  History,
  Layers,
  Pin,
  Radio,
  X,
  ArrowRight,
  Plus,
} from "lucide-react";
import { supported } from "./data";
import {
  ranges,
  stats,
  buckets,
  duration,
  total,
  type Range,
  type Game,
  type Session,
} from "./stats";

export function Art({ game, hero = false }: { game: Game; hero?: boolean }) {
  const [attempt, set] = useState(0);
  const kind = hero ? "library_hero" : "library_600x900";
  const local = supported.slice(0, 12).some((g) => g.steam === game.steam);
  const sources = [
    ...(local ? ["/art/" + game.steam + "-" + kind + ".jpg"] : []),
    "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
      game.steam +
      "/" +
      kind +
      ".jpg",
    "https://cdn.cloudflare.steamstatic.com/steam/apps/" +
      game.steam +
      "/" +
      kind +
      ".jpg",
  ];
  if (!game.steam || !sources[attempt])
    return (
      <div
        className="placeholder"
        style={{
          background:
            "linear-gradient(140deg,hsl(" +
            (215 + game.id * 21) +
            " 30% 32%),#191926)",
        }}
      >
        <Gamepad2 />
        {!hero && <strong>{game.title}</strong>}
      </div>
    );
  return (
    <img
      src={sources[attempt]}
      onError={() => set(attempt + 1)}
      alt=""
      draggable="false"
    />
  );
}
export function ago(time: number, now: number) {
  const diff = Math.max(0, Math.floor((now - time) / 60));
  if (diff < 1) return "Just now";
  if (diff < 60) return diff + "m ago";
  if (diff < 1440) return Math.floor(diff / 60) + "h ago";
  if (diff < 10080) return Math.floor(diff / 1440) + "d ago";
  return date(time);
}
export const date = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
export function Hero({
  games,
  sessions,
  now,
  select,
  add,
}: {
  games: Game[];
  sessions: Session[];
  now: number;
  select: (g: Game) => void;
  add: () => void;
}) {
  const [index, set] = useState(0);
  const slides = games.slice(0, 5),
    current = index % slides.length,
    game = slides[current];
  if (!game)
    return (
      <section className="hero welcome">
        <div className="heroArt">
          <Art game={supported[0]} hero />
        </div>
        <div className="heroText">
          <div className="eyebrow">
            <Radio size={17} /> PLAYTRACE V1.0
          </div>
          <h1>Start tracking your games</h1>
          <p>Open a supported game or add your own executable.</p>
          <button className="primary" onClick={add}>
            <Plus /> Add game
          </button>
        </div>
      </section>
    );
  const played = sessions.filter((s) => s.game === game.id);
  const latest = played[0];
  return (
    <section className="hero">
      <div className="heroArt">
        <Art game={game} key={game.id} hero />
      </div>
      <div className="heroText">
        <div className={"eyebrow " + (latest?.live ? "live" : "")}>
          {latest?.live ? (
            <>
              <Radio /> NOW PLAYING
            </>
          ) : latest ? (
            <>
              <History />
              {current === 0 ? "LAST PLAYED" : "RECENTLY PLAYED"}
            </>
          ) : (
            <>
              <Gamepad2 /> IN LIBRARY
            </>
          )}
        </div>
        <h1>{game.title}</h1>
        <div className="meta">
          <Clock3 />
          {duration(total(played))} played{" "}
          {latest && (
            <>
              <i />
              <CalendarDays />
              {latest.live ? "In session" : ago(latest.end, now)}
            </>
          )}
        </div>
        <button className="primary" onClick={() => select(game)}>
          View details <ArrowUpRight />
        </button>
      </div>
      {slides.length > 1 && (
        <div className="slidebar">
          <div>
            {slides.map((g, i) => (
              <button
                key={g.id}
                aria-label={"Show " + g.title}
                aria-pressed={current === i}
                onClick={() => set(i)}
              />
            ))}
          </div>
          <button
            aria-label="Previous game"
            onClick={() => set((current + slides.length - 1) % slides.length)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next game"
            onClick={() => set((current + 1) % slides.length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
export function Filters({
  range,
  pick,
}: {
  range: Range;
  pick: (r: Range) => void;
}) {
  return (
    <div className="filters" aria-label="Time range">
      {ranges.map((r) => (
        <button key={r} aria-pressed={range === r} onClick={() => pick(r)}>
          {r}
        </button>
      ))}
    </div>
  );
}

function Spark({ values, id }: { values: number[]; id: number }) {
  const max = Math.max(...values, 1);
  if (id === 1)
    return (
      <div className="bars">
        {values.map((v, i) => (
          <i key={i} style={{ height: Math.max(5, (v / max) * 100) + "%" }} />
        ))}
      </div>
    );
  const points = values.map((v, i) => [
    (i * 130) / (values.length - 1),
    44 - (v * 38) / max,
  ]);
  const line = points
    .map(([x, y], i) => {
      if (!i) return "M0 " + y;
      const [px, py] = points[i - 1],
        mid = (x + px) / 2;
      return "C" + mid + " " + py + " " + mid + " " + y + " " + x + " " + y;
    })
    .join("");
  return (
    <svg
      className="spark"
      viewBox="0 0 130 54"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={"fill" + id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".36" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={line + "V54H0Z"} fill={"url(#fill" + id + ")"} />
      <path
        d={line}
        stroke="currentColor"
        strokeWidth="2.3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Cards({
  sessions,
  range,
  now,
}: {
  sessions: Session[];
  range: Range;
  now: number;
}) {
  const values = stats(sessions),
    series = buckets(sessions, range, now);
  return (
    <div className="stats">
      {[Clock3, Gamepad2, Layers].map((Icon, i) => (
        <div key={i} className="stat">
          <div className="label">
            <Icon />
            {["Playtime", "Games played", "Sessions"][i]}
          </div>
          <strong>{i ? values[i] : duration(values[0])}</strong>
          <Spark values={series.map((b) => b.values[i])} id={i} />
        </div>
      ))}
    </div>
  );
}
export function Grid({
  games,
  sessions,
  select,
  limited = false,
}: {
  games: Game[];
  sessions: Session[];
  select: (g: Game) => void;
  limited?: boolean;
}) {
  return (
    <div className={"grid " + (limited ? "limited" : "")}>
      {games.map((g) => {
        const entries = sessions.filter((s) => s.game === g.id);
        return (
          <button className="tile" key={g.id} onClick={() => select(g)}>
            <div className="poster">
              <Art game={g} />
              {entries[0]?.live && <span className="onair">Live</span>}
            </div>
            <b>{g.title}</b>
            <small>
              {g.id < 0 ? (
                <>
                  <Radio />
                  Auto-detect
                </>
              ) : (
                <>
                  <Clock3 />
                  {duration(total(entries))}
                </>
              )}
            </small>
          </button>
        );
      })}
    </div>
  );
}
export function Rows({
  sessions,
  games,
  select,
}: {
  sessions: Session[];
  games: Game[];
  select?: (g: Game) => void;
}) {
  const [limit, set] = useState(25);
  if (!sessions.length)
    return <p className="muted">No sessions in this range.</p>;
  return (
    <div className="rows">
      {sessions.slice(0, limit).map((s, i) => {
        const game = games.find((g) => g.id === s.game)!;
        return (
          <button disabled={!select} key={i} onClick={() => select?.(game)}>
            <div className="thumb">
              <Art key={game.id} game={game} />
            </div>
            <b>{game.title}</b>
            <span>{date(s.start)}</span>
            <span>
              {time(s.start)} – {s.live ? <em>Live</em> : time(s.end)}
            </span>
            <strong>{duration(s.end - s.start)}</strong>
            {select && <ArrowRight />}
          </button>
        );
      })}
      {sessions.length > limit && (
        <button className="link" onClick={() => set(limit + 25)}>
          Show more
        </button>
      )}
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      onCancel={close}
      aria-label={title}
    >
      <div className="modal">
        <div className="heading">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Details({
  game,
  sessions,
  change,
}: {
  game: Game;
  sessions: Session[];
  change: (g: Game) => void;
}) {
  const played = sessions.filter((s) => s.game === game.id);
  return (
    <>
      <div className="detail">
        <div className="poster">
          <Art game={game} />
        </div>
        <div>
          <strong>{duration(total(played))}</strong> across {played.length}{" "}
          sessions<p>{game.path || game.exe}</p>
          <button
            className="secondary"
            onClick={() => change({ ...game, pinned: !game.pinned })}
          >
            <Pin />
            {game.pinned ? "Unpin game" : "Pin game"}
          </button>
        </div>
      </div>
      <button
        className="setting"
        role="switch"
        aria-checked={game.enabled}
        onClick={() => change({ ...game, enabled: !game.enabled })}
      >
        Track this game
        <span className="toggle" />
      </button>
      <h3>Session history</h3>
      <Rows games={[game]} sessions={played} />
    </>
  );
}
