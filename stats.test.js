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
