import test from "node:test";
import assert from "node:assert/strict";
import { pinsAt } from "../../lib/replay/pins.ts";

// Five events, one second apart: ids "10".."14", replayMs 0,1000,...,4000.
const tl = { eventIds: ["10", "11", "12", "13", "14"], replayMs: [0, 1000, 2000, 3000, 4000] };
const pin = (findingId: string, atEventId: string | null, mergedAwayAtEventId: string | null = null) => ({ findingId, atEventId, mergedAwayAtEventId });
const stateAt = (p: ReturnType<typeof pin>, t: number) => pinsAt([p], tl, t)[0].state;

test("pin: hidden before atEventId, shown at it", () => {
  const p = pin("a", "12");
  assert.equal(stateAt(p, 0), "hidden");
  assert.equal(stateAt(p, 1999), "hidden");
  assert.equal(stateAt(p, 2000), "shown");
  assert.equal(stateAt(p, 4000), "shown");
});

test("pin: faded at mergedAwayAtEventId, not before", () => {
  const p = pin("a", "11", "13");
  assert.equal(stateAt(p, 1000), "shown");
  assert.equal(stateAt(p, 2999), "shown");
  assert.equal(stateAt(p, 3000), "faded");
  assert.equal(stateAt(p, 4000), "faded");
});

test("pin: fade only after it is shown (merge event earlier than atEventId)", () => {
  const p = pin("a", "13", "11");
  assert.equal(stateAt(p, 1000), "hidden");
  assert.equal(stateAt(p, 2000), "hidden");
  assert.equal(stateAt(p, 3000), "faded");
});

test("pin: null or unknown atEventId shows only at the end", () => {
  for (const at of [null, "999"]) {
    const p = pin("a", at);
    assert.equal(stateAt(p, 0), "hidden");
    assert.equal(stateAt(p, 3999), "hidden");
    assert.equal(stateAt(p, 4000), "shown");
  }
});

test("pin: an unknown merge id never fades", () => {
  const p = pin("a", "10", "999");
  assert.equal(stateAt(p, 0), "shown");
  assert.equal(stateAt(p, 4000), "shown");
});

test("pins: order and duplicates preserved, no events at all", () => {
  const out = pinsAt([pin("b", "11"), pin("a", "10"), pin("b", "11")], tl, 1000);
  assert.deepEqual(out, [
    { findingId: "b", state: "shown" },
    { findingId: "a", state: "shown" },
    { findingId: "b", state: "shown" },
  ]);
  assert.deepEqual(pinsAt([], tl, 0), []);
  // empty timeline: nothing to wait for, so a pin is shown (shown >= total)
  const empty = { eventIds: [], replayMs: [] };
  assert.equal(pinsAt([pin("a", null)], empty, 0)[0].state, "shown");
});
