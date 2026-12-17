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
