import test from "node:test";
import assert from "node:assert/strict";
import { start, stats, ranges } from "./stats.js";
ranges.forEach((name, i) =>
  test(name, () => {
    assert.equal(
      start(i, new Date(2026, 11, 17, 15)),
      i === 5
        ? 0
        : new Date(2026, 11, 17 - [0, 6, 29, 89, 364][i]).getTime() / 1000,
    );
  }),
);
test("clip both ends and skip zero overlaps", () => {
  const [g] = stats(
    [
      {
        sessions: [
          [1, 5],
          [5, 12],
          [14, 22],
          [30, 40],
        ],
      },
    ],
    10,
    20,
  );
  assert.equal(g.time, 8);
  assert.equal(g.count, 2);
});
import { recommend } from "./stats.js";
const candidate = {
  title: "A",
  elapsed: 3600,
  goal: 1.5,
  sessions: [[1, 3601]],
};
test("prioritize achievable goals", () =>
  assert.equal(
    recommend([{ ...candidate, title: "B", goal: 9 }, candidate], 30)[0].title,
    "A",
  ));
test("exclude finished and running games", () =>
  assert.equal(
    recommend(
      [
        { ...candidate, done: true },
        { ...candidate, live: true },
      ],
      60,
    ).length,
    0,
  ));
test("prefer a session fitting the budget", () =>
  assert.equal(
    recommend([candidate, { ...candidate, title: "B", elapsed: 900 }], 15)[0]
      .title,
    "B",
  ));
import { filterLibrary, history, weekBuckets, duration } from "./stats.js";
const games = [
  {
    title: "A",
    time: 10,
    exe: "alpha.exe",
    sessions: [[100, 110]],
    favorite: true,
  },
  { title: "B", exe: "Beta.exe", time: 0, sessions: [] },
  { title: "C", exe: "Other.exe", time: 1, sessions: [[130, 131]], live: true },
];
test("filter by favorites, executable or running state", () => {
  assert.deepEqual(filterLibrary(games, "", "Favorites", "Name"), [games[0]]);
  assert.deepEqual(filterLibrary(games, "BETA", "All", "Name"), [games[1]]);
  assert.deepEqual(filterLibrary(games, "", "Running", "Name"), [games[2]]);
  assert.deepEqual(filterLibrary(games, "", "Not played", "Name"), [games[1]]);
});
test("sort by time or latest session without reordering input", () => {
  assert.equal(filterLibrary(games, "", "All", "Last played")[0].title, "C");
  assert.equal(filterLibrary(games, "", "All", "Playtime")[0].title, "A");
  assert.equal(games[0].title, "A");
});
test("session log boundaries", () => {
  assert.deepEqual(history(games, 105, 130), [
    { game: games[0], begin: 105, end: 110 },
  ]);
});
test("activity is split across local midnight", () => {
  const begin = new Date(2026, 11, 14, 23, 45).getTime() / 1000;
  assert.deepEqual(
    weekBuckets([{ begin, end: begin + 3000 }]),
    [900, 2100, 0, 0, 0, 0, 0],
  );
});
test("duration formatting", () => {
  assert.equal(duration(90120), "25h 2m");
  assert.equal(duration(25), "25s");
});
import { processRows, processTitle, memorySize } from "./process-list.js";
const tasks = [
  {
    exe: "chrome.exe",
    path: "C:/Browser/chrome.exe",
    cpu: 2,
    memory: 400,
    pids: [11, 41],
  },
  { exe: "Player.exe", path: null, cpu: 7, memory: 10, pids: [15] },
  {
    exe: "waves.exe",
    path: "D:/games/waves.exe",
    cpu: 6,
    memory: 300,
    pids: [16],
  },
];
const library = [{ title: "Wuthering Waves", exe: "Waves.EXE", app: false }];
test("process search covers paths, grouped PIDs and friendly names", () => {
  for (const text of ["41", "Google", "Browser", "CHROME.EXE"]) {
    const rows = processRows(tasks, library, text, "All", "memory", true);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, "Google Chrome");
  }
});
test("process matches a tracked filename regardless of case", () => {
  const [row] = processRows(
    tasks,
    library,
    "wuthering",
    "In library",
    "cpu",
    true,
  );
  assert.equal(row.match, library[0]);
  assert.equal(row.title, "Wuthering Waves");
});
test("new and protected executables can be sorted by CPU or PID", () => {
  const fresh = processRows(tasks, library, "", "New", "cpu", true);
  assert.equal(fresh.length, 2);
  assert.equal(fresh[0].exe, "Player.exe");
  assert.equal(fresh[0].path, null);
  assert.deepEqual(
    processRows(tasks, library, "", "All", "pid", false).map((p) => p.pids[0]),
    [11, 15, 16],
  );
});
test("default titles and units", () => {
  assert.equal(processTitle("cool_game-win64.EXE"), "Cool game win64");
  assert.equal(memorySize(26214400), "25.0 MB");
  assert.equal(memorySize(1073741824), "1.00 GB");
});

import { achievements, milestoneSummary } from "./milestones.js";
import { setDisplay, playtime, navLabel, clock, number } from "./display.js";

test("35 tracker milestones, 7 per game, archived game history and no apps", () => {
  const { milestones, ladders } = achievements([
    { title: "A", archived: true, sessions: [[10, 3610]] },
    { title: "B", sessions: [] },
    { title: "Browser", app: true, sessions: [[0, 72000]] },
  ]);
  assert.equal(milestoneSummary(milestones).total, 35);
  assert.equal(milestoneSummary(ladders).total, 14);
  assert.equal(milestones[0].value, 1);
  assert.equal(milestones[2].value, 1);
  assert.equal(milestones[3].value, 1);
  assert.equal(milestoneSummary(ladders).earned[0].at, 3610);
  assert.equal(milestoneSummary(ladders).next[0].left, 4);
});
test("monthly progress uses local midnight and clips sessions at now", () => {
  const boundary = +new Date(2026, 11, 1) / 1000;
  const { milestones } = achievements(
    [{ title: "A", sessions: [[boundary - 7200, boundary + 7200]] }],
    new Date((boundary + 3600) * 1000),
  );
  assert.equal(milestones[0].value, 3);
  assert.equal(milestones[1].value, 1);
  assert.equal(milestones[1].levels[0].left, 9);
});
test("overlapping sessions earn an award at the instant their sum reaches 10 hours", () => {
  const { milestones } = achievements([
    { title: "A", sessions: [[0, 21600]] },
    { title: "B", sessions: [[0, 21600]] },
  ]);
  assert.equal(milestones[0].levels[0].at, 18000);
  assert.equal(milestones[0].levels[1].at, null);
});
test("formatting settings mask durations without modifying tracked time", () => {
  const game = { live: true, active_seconds: 128 };
  setDisplay({ days: true, language: "ms", region: "en-US", clock: "12-hour" });
  assert.equal(playtime(91800), "1d 1h 30m");
  assert.equal(navLabel("Games"), "Permainan");
  assert.equal(number(1234.5), "1,234.5");
  assert.match(clock(+new Date(2026, 11, 4, 15) / 1000), /PM/);
  setDisplay({ visibility: "Running only" });
  assert.equal(playtime(91800, game), "2m 8s");
  assert.equal(playtime(91800), "•••");
  assert.equal(playtime(91800, { live: true, active_seconds: null }), "•••");
  setDisplay({ visibility: "Hide all" });
  assert.equal(playtime(91800, game), "•••");
  setDisplay({});
  assert.equal(playtime(91800, game), "25h 30m");
});

import { GOLD, MIDNIGHT, PINK, themeDefaults, themePalette } from "./themes.js";
test("Midnight Kawaii starts on a fresh install while older profiles keep their fallback", () => {
  assert.equal(themeDefaults({}), "Eclipse");
  assert.equal(themeDefaults({ preferences: "{}" }), "Dark");
  assert.equal(themeDefaults({ background: "data:image/webp" }), "Dusk");
  assert.equal(themeDefaults({ accent: "#ae4816" }), "Dusk");
});
test("Midnight color and image are independent of the legacy themes", () => {
  const night = themePalette(MIDNIGHT);
  assert.equal(night.defaultAccent, PINK);
  for (const theme of ["Dark", "Light", "Dusk"]) {
    const other = themePalette(theme);
    assert.equal(other.defaultAccent, GOLD);
    assert.notEqual(night.accentKey, other.accentKey);
    assert.notEqual(night.wallpaperKey, other.wallpaperKey);
    assert.equal(other.accentKey, "accent");
    assert.equal(other.wallpaperKey, "background");
  }
});

import { matchFiles } from "./process-list.js";
import {
  dayOf,
  midnight,
  iso,
  columns,
  journalDays,
  summarize,
  bounds,
} from "./history-model.js";
test("separate launch links and tracking by exact path for shared filenames", () => {
  const a = {
    title: "A",
    exe: "Game.exe",
    path: "C:/A/Launcher.exe",
    tracking_path: "C:/A/Game.exe",
    custom_tracking: true,
  };
  const b = { title: "B", exe: "Game.exe", path: "C:/B/Game.exe" };
  const match = matchFiles([a, b]);
  assert.equal(match("GAME.EXE", "c:\\a\\game.exe"), a);
  assert.equal(match("Game.exe", "C:/B/game.exe"), b);
  assert.equal(match("Launcher.exe", a.path), undefined);
  assert.equal(match("Game.exe", "D:/C/Game.exe"), undefined);
});
test("generic shipping executables stay separate from Wuthering Waves", () => {
  const wuwa = {
    title: "Wuthering Waves",
    exe: "Client-Win64-Shipping.exe",
    path: null,
  };
  const find = matchFiles([wuwa]);
  assert.equal(find(wuwa.exe, "C:/Games/NewWorld/" + wuwa.exe), undefined);
  assert.equal(find(wuwa.exe, "C:/Wuthering Waves/" + wuwa.exe), wuwa);
});
const date = dayOf(+new Date(2026, 11, 17, 8) / 1000);
test("calendar date picker includes local end day", () => {
  assert.equal(iso(date), "2026-12-17");
  assert.equal(midnight(date), +new Date(2026, 11, 17, 0) / 1000);
  assert.deepEqual(bounds("7 days", date, 0, []), [date - 6, date]);
  assert.deepEqual(bounds("This month", date, 0, []), [date - 16, date]);
  assert.deepEqual(bounds("Pick dates", date, 0, [date - 2, date]), [
    date - 2,
    date,
  ]);
});
test("daily bars split a session at local midnight without inflating count", () => {
  const t = midnight(date);
  const entries = [
    { title: "A", sessions: [[t - 120, t + 240]] },
    {
      title: "B",
      sessions: [
        [t + 360, t + 480],
        [t + 500, t + 600],
      ],
    },
  ];
  const data = summarize(entries, date - 1, date, t + 720);
  assert.equal(data.total, 580);
  assert.equal(data.log.length, 3);
  assert.equal(data.longest.seconds, 360);
  assert.equal(data.busiest.seconds, 460);
  assert.equal(data.days.get(date - 1).seconds, 120);
  assert.equal(data.best, 2);
  assert.equal(data.current, 2);
  assert.equal(data.roll, 2);
  assert.equal(data.rank[0].game.title, "A");
  const today = summarize(entries, date, date, t + 720);
  assert.equal(today.total, 460);
  assert.equal(today.log.length, 3);
  assert.equal(summarize(entries, date - 1, date - 1, t + 720).total, 120);
});
test("streaks break on skipped days and compressed bars preserve game totals", () => {
  const days = [0, 2, 3, 4, 7];
  const games = [
    {
      title: "A",
      sessions: days.map((day) => [
        midnight(date + day),
        midnight(date + day) + 100,
      ]),
    },
  ];
  const s = summarize(games, date, date + 10, midnight(date + 11));
  assert.equal(s.current, 0);
  assert.equal(s.best, 3);
  const bins = columns(s.days, date, date + 10, 3);
  assert.equal(bins.length, 3);
  assert.equal(
    bins.reduce((n, b) => n + (b.titles.get("A") || 0), 0),
    500,
  );
  assert.equal(summarize([], date, date, midnight(date + 1)).total, 0);
});

test("one-year selection agrees with the library across leap day", () => {
  const leapDate = new Date(2024, 1, 29, 12);
  const d = dayOf(leapDate.getTime() / 1000);
  assert.equal(midnight(bounds("1 year", d, 0, [])[0]), start(4, leapDate));
});
test("history measures actual seconds over local clock changes", () => {
  for (const day of [new Date(2026, 2, 8), new Date(2026, 10, 1)]) {
    const d = dayOf(+day / 1000),
      a = midnight(d),
      b = midnight(d + 1);
    const s = summarize(
      [{ title: "A", sessions: [[a - 30, b + 30]] }],
      d,
      d,
      b + 60,
    );
    assert.equal(s.days.size, 1);
    assert.equal(s.days.get(d).seconds, b - a);
  }
});

import {
  sen,
  spending,
  intensity,
  period,
  gameAccent,
  runningGame,
} from "./companion-model.js";
test("RM purchases count exact sen and reject negatives or fractions of a sen", () => {
  assert.equal(sen("130.4"), 13040);
  for (const bad of ["0", "NaN", "-1", "1.005", "1e8", ""])
    assert.equal(sen(bad), 0);
  const rows = [
    { title: "A", date: "2026-12-10", amount: sen("1.01") },
    { title: "A", date: "2026-11-01", amount: sen("2") },
    { title: "B", date: "2026-12-10", amount: sen("0.1") },
  ];
  assert.equal(spending(rows, "A", "2026-12").total, 101);
  assert.equal(spending(rows, "", "2026-12").total, 111);
  assert.equal(spending(rows, "A", "").total, 301);
});
test("recap periods and heatmap thresholds", () => {
  const [a, b] = period(2024, 2);
  assert.equal(b - a + 1, 29);
  assert.equal(iso(b), "2024-02-29");
  assert.equal(iso(period(2026)[1]), "2026-12-31");
  assert.deepEqual([0, 1, 1800, 3600, 10800].map(intensity), [0, 1, 2, 3, 4]);
});
test("dynamic theme follows newest live game regardless of sorting", () => {
  const a = { title: "A", live: true, active_seconds: 10 },
    b = { title: "B", live: true, active_seconds: 100 };
  assert.equal(runningGame([b, a]), a);
  assert.equal(runningGame([a, b]), a);
  assert.notEqual(gameAccent("A"), gameAccent("B"));
  assert.equal(
    runningGame([
      { ...a, archived: true },
      { ...b, live: false },
    ]),
    undefined,
  );
});

import {
  identity,
  memories,
  stateOf,
  restoreStorage,
} from "./profile-model.js";
test("profile respects archive, finished titles, genre and excludes apps", () => {
  const games = [
    {
      title: "A",
      genre: "RPG",
      archived: true,
      sessions: [[0, 3600]],
      done: true,
    },
    { title: "B", app: true, sessions: [[0, 10000]] },
  ];
  const p = identity(games);
  assert.equal(p.xp, 160);
  assert.equal(p.finished, 1);
  assert.deepEqual(p.genres, [["RPG", 1]]);
  assert.equal(stateOf(games[0]), "Completed");
  assert.equal(stateOf({ sessions: [] }), "Backlog");
});
test("memories show first sessions, records and reached anniversaries", () => {
  const a = +new Date(2024, 3, 8, 12) / 1000;
  const game = {
    sessions: [
      [a + 86400, a + 86500],
      [a, a + 20],
    ],
  };
  const m = memories([game], +new Date(2026, 3, 9) / 1000);
  assert.deepEqual(
    m.map((x) => x.kind),
    ["2 year anniversary", "Longest session", "First session"],
  );
  assert.equal(m[1].seconds, 100);
});
test("backup rollback protects spending if restoring settings fails", () => {
  class Store {
    getItem(k) {
      return this[k];
    }
    setItem(k, v) {
      if (v === "too large") throw Error();
      this[k] = v;
    }
    clear() {
      for (const k of Object.keys(this)) delete this[k];
    }
  }
  const s = new Store();
  s["purchases.v1"] = "[1]";
  assert.throws(() => restoreStorage(s, { art: "too large" }));
  assert.equal(s["purchases.v1"], "[1]");
  const undo = restoreStorage(s, { "purchases.v1": "[2]" });
  assert.equal(s["purchases.v1"], "[2]");
  undo();
  assert.equal(s["purchases.v1"], "[1]");
});
import { activity } from "./ultimate.js";
test("overview clips overlap and nested intervals once", () => {
  assert.equal(
    activity(
      [
        {
          sessions: [
            [0, 12],
            [20, 40],
          ],
        },
        {
          sessions: [
            [6, 18],
            [9, 10],
          ],
        },
      ],
      5,
      30,
    ),
    23,
  );
});
test("streak crosses midnight and resets on missing day", () => {
  const day = (n) => +new Date(2026, 2, n) / 1000;
  const { milestones } = achievements(
    [
      {
        title: "X",
        sessions: [
          [day(1) + 9, day(4)],
          [day(5), day(6)],
        ],
      },
    ],
    new Date(2026, 2, 10),
  );
  assert.equal(milestones.at(-1).value, 3);
  assert.equal(milestones.at(-1).levels[0].at, day(3));
});
import {events,moveItem,nextEvent,shift} from './planner.js'
const plan={id:'one',date:'2026-12-18',start:'23:30',end:'00:15',repeat:'Daily',days:[1,5],skip:[],done:[]}
test('planner shows a cross-midnight task while it is running',()=>{
 const event=nextEvent([plan],+new Date('2026-12-19T00:05'))
 assert.equal(event.day,plan.date)
 assert.equal(event.until-event.from,45*60000)
})
test('rescheduling a recurring task preserves the rest of its series',()=>{
 const list=moveItem([plan],plan.id,plan.date,'2026-12-20','new')
 assert.equal(events(list,plan.date).length,0)
 assert.equal(events(list,'2026-12-19').length,1)
 assert.equal(events(list,'2026-12-20').length,2)
 assert.equal(events(list,'2026-12-21').length,1)
})
test('completion is per date and monthly tasks skip impossible dates',()=>{
 assert.equal(events([{...plan,done:[plan.date]}],'2026-12-19')[0].checked,false)
 const monthly={...plan,date:'2026-01-31',repeat:'Monthly'}
 assert.equal(nextEvent([monthly],+new Date('2026-02-01T10:00')).day,'2026-03-31')
})
test('weekday choices respect local dates',()=>{
 assert.equal(shift('2026-12-31',1),'2027-01-01')
 assert.equal(nextEvent([{...plan,repeat:'Weekdays'}],+new Date('2026-12-19T12:00')).day,'2026-12-21')
})

import { sessionToday } from "./companion-model.js";
test("current session excludes previous launches and stops when closed", () => {
  const now = midnight(date) + 7200;
  const game = { live: true, active_seconds: 60, sessions: [[now-62, now-2], [now-600, now-120]] };
  assert.equal(sessionToday(game, now), 62);
  assert.equal(sessionToday({...game, live:false}, now), 0);
  assert.equal(sessionToday({...game, active_seconds:0}, now), 0);
});
test("current session resets at local midnight during an overnight run", () => {
  const t = midnight(date);
  const game = { live:true, active_seconds:600, sessions:[[t-600, t]] };
  assert.equal(sessionToday(game,t), 0);
  assert.equal(sessionToday(game,t+4), 4);
});

import {breakdown} from "./ultimate.js";
test("split overlaps across chart boundaries and preserve total",()=>{
 const {rank,buckets}=breakdown([{title:"A",sessions:[[0,30]]},{title:"B",sessions:[[10,20]]}],[5,15,25])
 assert.deepEqual(rank,[["A",15],["B",5]])
 assert.deepEqual(buckets.map(b=>b.get("A")),[7.5,7.5])
})
test("one thousand games have deterministic shared activity",()=>{
 const games=Array.from({length:1000},(_,i)=>({title:String(i),sessions:[[0,1000]]}))
 assert.equal(breakdown(games,[0,1000]).rank[999][1],1)
})

import { renameTitle, displayTitle } from "./titles.js";
test("rename and restore keep original tracking key and metadata", () => {
 const original={cover:"art",goal:30,done:true};
 const data=new Map([["game:ABC",JSON.stringify(original)]]);
 const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const games=[{title:"ABC"},{title:"Other",alias:"Busy"}];
 for(const value of [" ","other"," BUSY "])assert.throws(()=>renameTitle(storage,games,"ABC",value));
 renameTitle(storage,games,"ABC"," New name ");
 assert.equal(displayTitle({...games[0],...JSON.parse(data.get("game:ABC"))}),"New name");
 renameTitle(storage,games,"ABC","ABC");
 assert.deepEqual(JSON.parse(data.get("game:ABC")),original);
 assert.equal(data.size,1);
});

test("Silver Palace search distinguishes existing client and launcher, including aliases",()=>{
 const samples=["SilverPalaceClient-Win64-Shipping.exe","SilverPalaceClient.exe"].map((exe,i)=>({exe,pids:[i],memory:2-i,cpu:0,path:"D:/Games/"+exe}));
 const apps=samples.map(p=>({...p,title:p.exe,app:true,alias:"Custom "+p.pids[0]}))
 const rows=processRows(samples,apps,"silver palace","All","memory",true)
 assert.equal(rows.length,2)
 assert.equal(rows[0].match,apps[0])
 assert.equal(rows[1].match,apps[1])
 assert.equal(processTitle(samples[0].exe),"Silver Palace")
 assert.equal(processTitle(samples[1].exe),"Silver Palace launcher")
})

import { scenes } from "./themes.js";
test("illustrated themes keep separate artwork and colors", () => {
  const palettes = Object.keys(scenes).map(themePalette);
  assert.equal(palettes.length, 7);
  for (const key of ["accentKey","wallpaperKey"]) {
    assert.equal(new Set(palettes.map(p => p[key])).size, 7);
    for (const name of ["Dark","Eclipse","Neko Midnight","Neko Cloud"])
      assert.ok(!palettes.some(p=>p[key]===themePalette(name)[key]));
  }
});

import { timerLabel } from "./titles.js";
test("launcher path is never displayed as the automatic timer", () => {
  const game={launcher:true,tracking_path:"launcher.exe",automatic_client:"client-win64-shipping.exe"};
  assert.equal(timerLabel(game),"Launcher excluded · Waiting for client-win64-shipping.exe");
  const live={...game,live:true,matched_client:"D:/WuWa/Client-Win64-Shipping.exe"};
  assert.equal(timerLabel(live),"Tracking · "+live.matched_client);
  assert.equal(timerLabel(live,true),"Paused");
  assert.equal(timerLabel({...game,custom_tracking:true,tracking_path:"Other.exe"}),"Waiting for Other.exe");
});

test("journal splits a live overnight session without inflating count",()=>{
  const today=dayOf(Date.now()/1000), split=midnight(today);
  const game={title:"Example",live:true,active_seconds:1800,sessions:[[split-600,split+1200]]};
  const data=summarize([game],today-1,today,split+1200);
  const days=journalDays(data.log,today);
  assert.equal(data.log.length,1);
  assert.deepEqual(days.map(group=>[group.seconds,group.rows[0].live]),[[1200,true],[600,false]]);
  assert.equal(data.total,1800);
});

test("reset titles stay in the library without a timer or active process badge",()=>{
  const game={title:"Silver Palace",tracking_reset:true,exe:"Game.exe",tracking_path:null};
  assert.match(timerLabel(game,false),/^Off/);
  assert.ok(!matchFiles([game])("Game.exe","D:/Game.exe"));
});
