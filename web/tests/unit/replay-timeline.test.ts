import test from "node:test";
import assert from "node:assert/strict";
import { advance, buildTimeline, formatDuration, visibleCount } from "../../lib/replay/timeline.ts";
import { pinsAt } from "../../lib/replay/pins.ts";

const T0 = Date.parse("2026-01-01T00:00:00.000Z");
const evs = (secs: (number | string)[]) =>
  secs.map((s, i) => ({ id: String(i + 1), createdAt: typeof s === "string" ? s : new Date(T0 + s * 1000).toISOString() }));

test("timeline: a timestamp that goes backwards keeps the running maximum", () => {
  const tl = buildTimeline(evs([0, 5, 3, 100]));
  assert.deepEqual(tl.missionMs, [0, 5000, 5000, 100000]);
  assert.deepEqual(tl.eventIds, ["1", "2", "3", "4"]);
});

test("timeline: quiet stretches over 10 s are shortened to 10 s", () => {
  const tl = buildTimeline(evs([0, 5, 100]));
  assert.deepEqual(tl.replayMs, [0, 5000, 15000]);
  assert.equal(tl.durationMs, 15000);
  assert.equal(tl.realDurationMs, 100000);
  assert.equal(tl.skippedMs, 85000);
  assert.equal(tl.skippedMs, tl.realDurationMs - tl.durationMs);
});

test("timeline: a gap of exactly 10 s is not shortened, 10.001 s is", () => {
  assert.deepEqual(buildTimeline(evs([0, 10])).replayMs, [0, 10000]);
  assert.equal(buildTimeline(evs([0, 10])).skippedMs, 0);
  assert.deepEqual(buildTimeline(evs([0, 10.001])).replayMs, [0, 10000]);
  assert.equal(buildTimeline(evs([0, 10.001])).skippedMs, 1);
});

test("timeline: an unparseable createdAt counts as the previous time (gap 0)", () => {
  const tl = buildTimeline(evs([0, "not a date", 4]));
  assert.deepEqual(tl.missionMs, [0, 0, 4000]);
  assert.deepEqual(tl.replayMs, [0, 0, 4000]);
});

test("timeline: first event unparseable does not produce NaN", () => {
  const tl = buildTimeline(evs(["junk", 2, 3]));
  for (const v of [...tl.missionMs, ...tl.replayMs, tl.durationMs, tl.realDurationMs, tl.skippedMs]) assert.ok(Number.isFinite(v), String(v));
});

test("timeline: 0 and 1 events", () => {
  const none = buildTimeline([]);
  assert.deepEqual(none, { eventIds: [], replayMs: [], missionMs: [], durationMs: 0, realDurationMs: 0, skippedMs: 0 });
  const one = buildTimeline(evs([7]));
  assert.deepEqual(one.replayMs, [0]);
  assert.equal(one.durationMs, 0);
  assert.equal(one.realDurationMs, 0);
  assert.equal(one.skippedMs, 0);
  assert.equal(visibleCount(none, 0), 0);
  assert.equal(visibleCount(one, 0), 1);
});

test("visibleCount: boundaries and events that share a replayMs", () => {
  const tl = buildTimeline(evs([0, 5, 5, 8]));
  assert.deepEqual(tl.replayMs, [0, 5000, 5000, 8000]);
  assert.equal(visibleCount(tl, -1), 0);
  assert.equal(visibleCount(tl, 0), 1);
  assert.equal(visibleCount(tl, 4999), 1);
  assert.equal(visibleCount(tl, 5000), 3);
  assert.equal(visibleCount(tl, 7999), 3);
  assert.equal(visibleCount(tl, 8000), 4);
  assert.equal(visibleCount(tl, 1e9), 4);
  assert.equal(visibleCount(tl, Number.NaN), 0);
});

test("seeking back equals stepping forward with advance (same visibleCount and pinsAt)", () => {
  const tl = buildTimeline(evs([0, 2, 4, 6, 30, 31]));
  const pins = [
    { findingId: "a", atEventId: "2", mergedAwayAtEventId: "5" },
    { findingId: "b", atEventId: "4", mergedAwayAtEventId: null },
  ];
  const target = 4000;
  // forward from 0 in 100 ms frames at 1x, and at 20x in 5 ms frames: both land on 4000
  let t = 0;
  for (let i = 0; i < 40; i++) t = advance(t, 100, 1, tl.durationMs);
  let t20 = 0;
  for (let i = 0; i < 40; i++) t20 = advance(t20, 5, 20, tl.durationMs);
  // seek back from the end
  const back = Math.min(target, tl.durationMs);
  assert.equal(t, target);
  assert.equal(t20, target);
  assert.equal(visibleCount(tl, t), visibleCount(tl, back));
  assert.deepEqual(pinsAt(pins, tl, t), pinsAt(pins, tl, back));
  const end = advance(0, 1e9, 1, tl.durationMs);
  assert.equal(end, tl.durationMs);
  assert.equal(visibleCount(tl, end), 6);
  assert.ok(visibleCount(tl, back) < visibleCount(tl, end));
  assert.deepEqual(pinsAt(pins, tl, 0).map((p) => p.state), ["hidden", "hidden"]);
});

test("advance: clamps to 0..duration, NaN safe, speed multiplies", () => {
  assert.equal(advance(0, 100, 20, 10000), 2000);
  assert.equal(advance(0, 100, 1, 10000), 100);
  assert.equal(advance(9900, 100, 20, 10000), 10000);
  assert.equal(advance(100, -1000, 1, 10000), 0);
  assert.equal(advance(Number.NaN, 100, 1, 10000), 0);
  assert.equal(advance(500, Number.NaN, 1, 10000), 500);
  assert.equal(advance(500, 100, Number.NaN, 10000), 500);
  assert.equal(advance(500, 100, 1, -5), 0);
});

test("advance: a non-finite durationMs counts as 0", () => {
  assert.equal(advance(0, 0, 1, Number.NaN), 0);
  assert.equal(advance(500, 100, 1, Number.NaN), 0);
  assert.equal(advance(500, 100, 1, Number.POSITIVE_INFINITY), 0);
  assert.equal(advance(500, 100, 1, Number.NEGATIVE_INFINITY), 0);
});

test("formatDuration", () => {
  assert.equal(formatDuration(0), "0 s");
  assert.equal(formatDuration(999), "0 s");
  assert.equal(formatDuration(6000), "6 s");
  assert.equal(formatDuration(250_000), "4 min 10 s");
  assert.equal(formatDuration(240_000), "4 min");
  assert.equal(formatDuration(3_720_000), "1 h 2 min");
  assert.equal(formatDuration(3_600_000), "1 h");
  assert.equal(formatDuration(-5000), "0 s");
  assert.equal(formatDuration(Number.NaN), "0 s");
  assert.equal(formatDuration(Number.POSITIVE_INFINITY), "0 s");
});
