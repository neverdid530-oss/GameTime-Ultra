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
