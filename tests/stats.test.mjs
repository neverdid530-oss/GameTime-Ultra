import { test } from "node:test";
import assert from "node:assert/strict";
import { ranges, fromTime, stats, clip, buckets, total } from "../src/stats.ts";
const seconds = (d) => d.getTime() / 1000;
const now = seconds(new Date(2026, 5, 15, 18));
const day = (n) => seconds(new Date(2026, 5, 15 - n));
const sessions = [
  { game: 1, start: day(0) - 60, end: day(0) + 120, live: false },
  { game: 1, start: day(0) + 3600, end: day(0) + 4200, live: false },
  { game: 2, start: day(1), end: day(0), live: false },
];
test("six local calendar ranges include today", () => {
  assert.deepEqual(
    ranges.map((r) => fromTime(r, now)),
    [day(0), day(6), day(29), day(89), seconds(new Date(2025, 5, 16)), 0],
  );
});
test("count only the part of a session in range and count each game once", () => {
  assert.deepEqual(stats(clip(sessions, day(0), now)), [720, 1, 2]);
  assert.deepEqual(stats(clip(sessions, day(1), now)), [
    720 + 60 + day(0) - day(1),
    2,
    3,
  ]);
});
test("chart bins preserve playtime across boundaries", () => {
  for (const range of ranges) {
    const data = clip(sessions, fromTime(range, now), now);
    assert.ok(
      Math.abs(
        buckets(data, range, now).reduce((n, b) => n + b.values[0], 0) -
          total(data),
      ) < 0.001,
    );
  }
});
test("empty history and live session at midnight", () => {
  assert.deepEqual(stats([]), [0, 0, 0]);
  assert.deepEqual(
    stats(
      clip([{ game: 1, start: day(0), end: day(0), live: true }], day(0), now),
    ),
    [0, 1, 1],
  );
});
test("leap day does not drop March 1 from the annual range", () => {
  assert.equal(
    fromTime("1 year", seconds(new Date(2028, 1, 29, 13))),
    seconds(new Date(2027, 2, 1)),
  );
});
