import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCafeTimeline,
  cafeFrameAt,
  characterEvents,
  eventRole,
  handoffVisible,
  scoutSeats,
  walkProgress,
} from "../../lib/cafe/cafeTimeline.ts";
import { outlineSegments, wallPoint, WALL_MAP_OUTLINE_LIFT } from "../../lib/cafe/wallMap.ts";
import { BACK_WALL, FLOOR, MISSION_BOARD, WALL_MAP } from "../../lib/cafe/layout.ts";
import { MAP } from "../../lib/replay/map.ts";
import { buildTimeline } from "../../lib/replay/timeline.ts";
import { CAFE_LIMITS, CAFE_ROLES, CAFE_ROLE_LABELS, cafeHandoffText, cafeStaffLine } from "../../lib/contracts/cafe.ts";
import type { CafeCharacterFrame, CafeFrame, CafeTimeline } from "../../lib/contracts/cafe.ts";
import type { HandoffAgent, ReplayBundle, ReplayEvent, ReplayPin } from "../../lib/contracts/replay.ts";
import type { OpsEventType, MissionStatus } from "../../lib/contracts/ops.ts";

// ---- Helpers (demo data only) -----------------------------------------------------------------------------------
const T0 = Date.parse("2026-01-01T00:00:00.000Z");
type Ev = {
  ms: number;
  agent: string;
  type: OpsEventType;
  taskId?: string | null;
  from?: HandoffAgent | null;
  to?: HandoffAgent | null;
  summary?: string;
};
function bundleOf(evs: Ev[], o: { status?: MissionStatus; truncated?: boolean; pins?: ReplayPin[] } = {}): ReplayBundle {
  const events: ReplayEvent[] = evs.map((e, i) => ({
    id: String(i + 1),
    agent: e.agent,
    type: e.type,
    summary: e.summary ?? `Test: ${e.agent} ${e.type} ${i}`,
    createdAt: new Date(T0 + e.ms).toISOString(),
    taskId: e.taskId ?? null,
    ...(e.from !== undefined || e.to !== undefined ? { handoffFrom: e.from ?? null, handoffTo: e.to ?? null } : {}),
  }));
  return {
    mission: {
      id: "m", title: "Test: cafe", status: o.status ?? "done", isDemo: true,
      createdAt: new Date(T0).toISOString(), startedAt: null, finishedAt: null, costUsd: 0,
    },
    events,
    pins: o.pins ?? [],
    truncated: o.truncated ?? false,
    totalEvents: events.length,
  };
}
function build(b: ReplayBundle, speed = 1): CafeTimeline {
  return buildCafeTimeline(b, buildTimeline(b.events), speed);
}
const who = (f: CafeFrame, role: string): CafeCharacterFrame => f.characters.find((c) => c.role === role)!;
const states = (f: CafeFrame) => Object.fromEntries(f.characters.map((c) => [c.role, c.state]));

// The fixture from cafe-3d: a mission with two scouts, an error, the merge handoff and the analyst. Times in ms.
//  0 manager mission_started       6 scout B task_finished
//  1 scout A task_started          7 handoff scout -> manager (merge)
//  2 scout B task_started          8 handoff manager -> analyst
//  3 scout A finding               9 analyst task_started
//  4 scout B error                10 analyst task_finished
//  5 scout A task_finished        11 manager mission_finished
const FX_MS = [0, 1000, 2000, 3000, 4000, 6000, 8000, 10000, 11000, 12000, 13000, 14000];
const fixtureEvents: Ev[] = [
  { ms: FX_MS[0], agent: "manager", type: "mission_started" },
  { ms: FX_MS[1], agent: "scout", type: "task_started", taskId: "a" },
  { ms: FX_MS[2], agent: "scout", type: "task_started", taskId: "b" },
  { ms: FX_MS[3], agent: "scout", type: "finding", taskId: "a", summary: "Test: found lead A" },
  { ms: FX_MS[4], agent: "scout", type: "error", taskId: "b", summary: "Test: page timed out" },
  { ms: FX_MS[5], agent: "scout", type: "task_finished", taskId: "a" },
  { ms: FX_MS[6], agent: "scout", type: "task_finished", taskId: "b" },
  { ms: FX_MS[7], agent: "manager", type: "handoff", from: "scout", to: "manager", summary: "Test: merged leads" },
  { ms: FX_MS[8], agent: "manager", type: "handoff", from: "manager", to: "analyst", summary: "Test: leads to the analyst" },
  { ms: FX_MS[9], agent: "analyst", type: "task_started", taskId: "c" },
  { ms: FX_MS[10], agent: "analyst", type: "task_finished", taskId: "c" },
  { ms: FX_MS[11], agent: "manager", type: "mission_finished" },
];
const pin = (findingId: string, city: string | null, region: ReplayPin["region"], at: number, merged: number | null): ReplayPin => ({
  findingId, title: `Test pin ${findingId}`, city, region,
  atEventId: String(at + 1), mergedAwayAtEventId: merged === null ? null : String(merged + 1),
});
const fixturePins = [
  pin("p1", "Richmond", "richmond", 3, null), // at the finding
  pin("p2", "Charlottesville", "cville", 3, 7), // merged away at the merge handoff
  pin("p3", "Nowhere Town", null, 3, null), // no city, no region: off the map
];
const fixture = () => bundleOf(fixtureEvents, { pins: fixturePins });

// ---- Shape ------------------------------------------------------------------------------------------------------

test("frames: n+1 frames, 10 characters in CAFE_ROLES order, same object for equal visible counts", () => {
  const cafe = build(fixture());
  assert.equal(cafe.frames.length, 13);
  assert.equal(cafe.eventRoles.length, 12);
  cafe.frames.forEach((f, k) => {
    assert.equal(f.shownCount, k);
    assert.deepEqual(f.characters.map((c) => c.role), [...CAFE_ROLES]);
    assert.equal(f.characters.length, 10);
  });
  // events at 1000 and 2000: the same count of shown events gives the very same frame object
  assert.equal(cafeFrameAt(cafe, 1000), cafeFrameAt(cafe, 1999));
  assert.notEqual(cafeFrameAt(cafe, 1999), cafeFrameAt(cafe, 2000));
  assert.equal(cafeFrameAt(cafe, 0).shownCount, 1);
  assert.equal(cafeFrameAt(cafe, 14000), cafe.frames[12]);
  assert.equal(cafeFrameAt(cafe, 999_999), cafe.frames[12]);
  // labels and agents come from the contract
  for (const c of cafe.frames[0].characters) assert.equal(c.label, CAFE_ROLE_LABELS[c.role]);
  assert.equal(who(cafe.frames[0], "scout_3").agent, "scout");
  assert.equal(who(cafe.frames[0], "manager").agent, "manager");
  // nothing has happened yet in frame 0: everyone idle and unseen
  assert.ok(cafe.frames[0].characters.every((c) => c.state === "idle" && !c.seen && c.walk === null && !c.errored));
});

test("empty bundle: one frame, no crash", () => {
  const cafe = build(bundleOf([]));
  assert.equal(cafe.frames.length, 1);
  assert.equal(cafe.busiestMs, 0);
  assert.equal(cafeFrameAt(cafe, 0), cafe.frames[0]);
});

test("a bad speed falls back to 1", () => {
  for (const s of [0, -5, NaN, Infinity]) assert.equal(build(fixture(), s).speed, s === Infinity ? 1 : 1);
});

// ---- Who an event belongs to ------------------------------------------------------------------------------------

test("scout numbering: first-seen task ids, null id is scout_1, 4th task is scout_3, owner and unknown have no character", () => {
  const evs: Ev[] = [
    { ms: 0, agent: "scout", type: "thought", taskId: null },
    { ms: 1, agent: "scout", type: "thought", taskId: "x" },
    { ms: 2, agent: "scout", type: "thought", taskId: "y" },
    { ms: 3, agent: "scout", type: "thought", taskId: "z" },
    { ms: 4, agent: "scout", type: "thought", taskId: "w" },
    { ms: 5, agent: "owner", type: "approval_decided" },
    { ms: 6, agent: "robot", type: "thought" },
  ];
  const b = bundleOf(evs);
  const seats = scoutSeats(b.events);
  assert.deepEqual([...seats], [["x", "scout_1"], ["y", "scout_2"], ["z", "scout_3"], ["w", "scout_3"]]);
  const roles = b.events.map((e) => eventRole(e, seats));
  assert.deepEqual(roles, ["scout_1", "scout_1", "scout_2", "scout_3", "scout_3", null, null]);
  const cafe = build(b);
  assert.deepEqual(cafe.eventRoles, [["scout_1"], ["scout_1"], ["scout_2"], ["scout_3"], ["scout_3"], [], []]);
  assert.equal(eventRole({ agent: "scout", taskId: "never-seen" }, new Map()), "scout_1");
  assert.equal(eventRole({ agent: "toString", taskId: null }, seats), null); // prototype names are not agents
  assert.equal(eventRole({ agent: "menu", taskId: null }, seats), "menu");
});

test("approval_requested sets the manager working, approval_decided (owner) sets it idle", () => {
  const b = bundleOf([
    { ms: 0, agent: "checker", type: "approval_requested" },
    { ms: 100, agent: "owner", type: "approval_decided" },
  ], { status: "waiting_approval" });
  const cafe = build(b);
  assert.equal(who(cafe.frames[1], "manager").state, "working");
  assert.equal(who(cafe.frames[2], "manager").state, "idle");
  assert.equal(cafe.frames[2].bubble?.role, "checker"); // owner has no character: bubble stays with the last character
  assert.deepEqual(cafe.eventRoles[1], []);
});

// ---- LEAVE ------------------------------------------------------------------------------------------------------

test("leave: scout goes away and walks out; walk length is min(2500 x speed, gap to its next change)", () => {
  const cafe = build(fixture(), 1);
  const f = cafe.frames[2]; // after scout A's task_started
  const s1 = who(f, "scout_1");
  assert.equal(s1.state, "away");
  assert.equal(s1.errored, false);
  assert.deepEqual(s1.walk, { direction: "out", startMs: 1000, endMs: 3500 }); // 2500 < 5000 (next change at 6000)
  assert.equal(walkProgress(s1.walk, 999), 0);
  assert.equal(walkProgress(s1.walk, 1000), 0);
  assert.equal(walkProgress(s1.walk, 2250), 0.5);
  assert.equal(walkProgress(s1.walk, 3500), 1);
  assert.equal(walkProgress(s1.walk, 99999), 1);
  // scout B left at 2000; next state change at 8000 (its error does not change state)
  assert.deepEqual(who(cafe.frames[3], "scout_2").walk, { direction: "out", startMs: 2000, endMs: 4500 });
});

test("leave at 20x and 60x: the walk is capped by the gap, so it ends exactly when the scout comes back", () => {
  for (const speed of [20, 60]) {
    const cafe = build(fixture(), speed);
    assert.equal(cafe.speed, speed);
    assert.deepEqual(who(cafe.frames[2], "scout_1").walk, { direction: "out", startMs: 1000, endMs: 6000 }, `${speed}x`);
    assert.deepEqual(who(cafe.frames[3], "scout_2").walk, { direction: "out", startMs: 2000, endMs: 8000 }, `${speed}x`);
  }
});

test("leave: a shorter gap than the walk shortens the walk; a 0-length gap is a jump", () => {
  const short = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 5000, agent: "manager", type: "mission_finished" },
  ]), 1);
  const w = who(short.frames[1], "scout_1").walk!;
  assert.deepEqual(w, { direction: "out", startMs: 0, endMs: 1000 });
  assert.equal(walkProgress(w, 500), 0.5);

  const jump = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 0, agent: "scout", type: "task_finished", taskId: "a" },
  ]), 1);
  const j = who(jump.frames[1], "scout_1").walk!;
  assert.deepEqual(j, { direction: "out", startMs: 0, endMs: 0 });
  assert.equal(walkProgress(j, 0), 1); // an instant walk is a jump at its time
  assert.equal(who(jump.frames[1], "scout_1").state, "away");
  const back = who(jump.frames[2], "scout_1");
  assert.equal(back.state, "back_with_results");
  assert.deepEqual(back.walk, { direction: "in", startMs: 0, endMs: 0 });
  assert.equal(walkProgress(back.walk, 0), 0);
});

test("walkProgress with null, and an 'in' walk", () => {
  assert.equal(walkProgress(null, 5), 0);
  const inWalk = { direction: "in" as const, startMs: 1000, endMs: 3000 };
  assert.equal(walkProgress(inWalk, 0), 1);
  assert.equal(walkProgress(inWalk, 1000), 1);
  assert.equal(walkProgress(inWalk, 2000), 0.5);
  assert.equal(walkProgress(inWalk, 3000), 0);
  assert.equal(walkProgress(inWalk, 5000), 0);
});

test("menu agent goes outside too; other agents just work", () => {
  const cafe = build(bundleOf([
    { ms: 0, agent: "menu", type: "task_started", taskId: "m" },
    { ms: 1000, agent: "pricer", type: "task_started", taskId: "p" },
    { ms: 3000, agent: "menu", type: "task_finished", taskId: "m" },
    { ms: 4000, agent: "pricer", type: "task_finished", taskId: "p" },
  ]));
  assert.equal(who(cafe.frames[1], "menu").state, "away");
  assert.equal(who(cafe.frames[2], "pricer").state, "working");
  assert.equal(who(cafe.frames[2], "pricer").walk, null);
  assert.equal(who(cafe.frames[3], "menu").state, "back_with_results");
  assert.equal(who(cafe.frames[4], "pricer").state, "idle");
});

// ---- PINS -------------------------------------------------------------------------------------------------------

test("pins: hidden before the finding, shown at it, faded at the merge; seeking back hides again; off-map has no x/y", () => {
  const cafe = build(fixture());
  const at = (t: number) => cafeFrameAt(cafe, t).pins;
  const st = (t: number) => at(t).map((p) => p.state);
  assert.deepEqual(st(2999), ["hidden", "hidden", "hidden"]); // events 0..2 shown
  assert.deepEqual(st(3000), ["shown", "shown", "shown"]); // the finding is shown
  assert.deepEqual(st(9999), ["shown", "shown", "shown"]);
  assert.deepEqual(st(10000), ["shown", "faded", "shown"]); // merge handoff at 10000
  assert.deepEqual(st(14000), ["shown", "faded", "shown"]);
  // seek back
  assert.deepEqual(st(2000), ["hidden", "hidden", "hidden"]);
  assert.deepEqual(st(5000), ["shown", "shown", "shown"]);
  // placements and coordinates; same order as the bundle
  const pins = at(14000);
  assert.deepEqual(pins.map((p) => p.findingId), ["p1", "p2", "p3"]);
  assert.equal(pins[0].placement, "city");
  assert.ok(pins[0].x !== null && pins[0].y !== null);
  assert.equal(pins[1].placement, "city");
  assert.equal(pins[2].placement, "off_map");
  assert.equal(pins[2].x, null);
  assert.equal(pins[2].y, null);
  // frames before any pin change share one pins array (no needless rebuild)
  assert.equal(cafe.frames[0].pins, cafe.frames[1].pins);
});

test("pins: a pin whose event is not in the bundle appears only at the end", () => {
  const b = bundleOf(
    [{ ms: 0, agent: "manager", type: "mission_started" }, { ms: 1000, agent: "manager", type: "thought" }],
    { pins: [{ findingId: "x", title: "Test x", city: "Richmond", region: null, atEventId: null, mergedAwayAtEventId: null }] },
  );
  const cafe = build(b);
  assert.equal(cafe.frames[1].pins[0].state, "hidden");
  assert.equal(cafe.frames[2].pins[0].state, "shown");
});

// ---- RETURN -----------------------------------------------------------------------------------------------------

test("return: an error keeps the scout away and errored; its own task_finished brings it back, errored kept", () => {
  const cafe = build(fixture(), 1);
  const afterError = who(cafe.frames[5], "scout_2"); // events 0..4 shown
  assert.equal(afterError.state, "away");
  assert.equal(afterError.errored, true);
  assert.equal(afterError.walk?.direction, "out");
  // scout A finishes (event 5): back with results, walking in
  const f6 = cafe.frames[6];
  const a = who(f6, "scout_1");
  assert.equal(a.state, "back_with_results");
  assert.equal(a.walk?.direction, "in");
  assert.equal(a.walk?.startMs, 6000);
  assert.equal(a.walk?.endMs, 8500); // 2500 at 1x; the merge handoff at 10000 does not cut it (D-041)
  assert.equal(who(f6, "scout_2").state, "away"); // B has not finished
  // scout B finishes (event 6): back, errored kept, full 2500 ms walk (the scouts-to-manager handoff at 10000 does not clip it)
  const b = who(cafe.frames[7], "scout_2");
  assert.equal(b.state, "back_with_results");
  assert.equal(b.errored, true);
  assert.deepEqual(b.walk, { direction: "in", startMs: 8000, endMs: 10500 });
  assert.equal(walkProgress(b.walk, 8000), 1);
  assert.equal(walkProgress(b.walk, 9250), 0.5);
  assert.equal(walkProgress(b.walk, 10500), 0);
  // someone who was never away is not marked back_with_results
  assert.equal(who(cafe.frames[7], "scout_3").state, "idle");
});

test("return: a new task_started clears errored, also while still away", () => {
  const cafe = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "error", taskId: "a" },
    { ms: 2000, agent: "scout", type: "task_started", taskId: "a" }, // restarts while still away
    { ms: 3000, agent: "scout", type: "error", taskId: "a" },
    { ms: 4000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 8000, agent: "scout", type: "task_started", taskId: "a" }, // a second trip
  ], { status: "running" }));
  assert.equal(who(cafe.frames[2], "scout_1").errored, true);
  const again = who(cafe.frames[3], "scout_1");
  assert.equal(again.errored, false);
  assert.equal(again.state, "away");
  assert.equal(again.walk, who(cafe.frames[2], "scout_1").walk); // it did not turn round and walk out a second time
  assert.equal(who(cafe.frames[4], "scout_1").errored, true);
  const home = who(cafe.frames[5], "scout_1");
  assert.equal(home.state, "back_with_results");
  assert.equal(home.errored, true);
  const out = who(cafe.frames[6], "scout_1");
  assert.equal(out.state, "away");
  assert.equal(out.errored, false);
  assert.deepEqual(out.walk?.direction, "out");
  assert.equal(out.walk?.startMs, 8000);
});

test("error on a character that is not away: idle with errored; a new task clears it", () => {
  const cafe = build(bundleOf([
    { ms: 0, agent: "analyst", type: "task_started", taskId: "c" },
    { ms: 1000, agent: "analyst", type: "error", taskId: "c" },
    { ms: 2000, agent: "analyst", type: "task_started", taskId: "c" },
  ], { status: "running" }));
  assert.equal(who(cafe.frames[1], "analyst").state, "working");
  const e = who(cafe.frames[2], "analyst");
  assert.equal(e.state, "idle");
  assert.equal(e.errored, true);
  assert.equal(who(cafe.frames[3], "analyst").errored, false);
  assert.equal(who(cafe.frames[3], "analyst").state, "working");
});

// ---- HANDOFF ----------------------------------------------------------------------------------------------------

test("handoff scout -> manager: a scout back with results stays so, the manager works", () => {
  const cafe = build(fixture(), 1);
  const f = cafe.frames[8]; // events 0..7 shown
  assert.ok(f.handoff);
  assert.equal(f.handoff.eventId, "8");
  assert.equal(f.handoff.from, "scout");
  assert.equal(f.handoff.to, "manager");
  assert.deepEqual(f.handoff.fromRoles, ["scout_1", "scout_2"]); // scout_3 never took part
  assert.deepEqual(f.handoff.toRoles, ["manager"]);
  assert.equal(f.handoff.startMs, 10000);
  assert.equal(f.handoff.untilMs, 12000);
  assert.equal(who(f, "scout_1").state, "back_with_results");
  assert.equal(who(f, "scout_2").state, "back_with_results");
  assert.equal(who(f, "scout_3").state, "idle");
  assert.equal(who(f, "manager").state, "working");
  assert.equal(cafeHandoffText(f.handoff), "Handoff: Scouts to Manager.");
  assert.deepEqual(cafe.eventRoles[7], ["manager", "scout_1", "scout_2"]); // own role first, then ends
});

test("handoff scout -> manager: a scout that is working or idle goes idle as the sender", () => {
  // scout_1 comes back (task_finished), then an error makes it idle; the later handoff keeps it idle
  const idle = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 2000, agent: "scout", type: "error", taskId: "a" },
    { ms: 3000, agent: "manager", type: "handoff", from: "scout", to: "manager" },
  ], { status: "running" }));
  assert.equal(who(idle.frames[3], "scout_1").state, "idle");
  assert.equal(who(idle.frames[4], "scout_1").state, "idle");
  assert.equal(who(idle.frames[4], "manager").state, "working");
  // a working scout (handed work by the manager) goes idle when it is the sender
  const working = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 2000, agent: "scout", type: "error", taskId: "a" },
    { ms: 3000, agent: "manager", type: "handoff", from: "manager", to: "scout" },
    { ms: 4000, agent: "manager", type: "handoff", from: "scout", to: "manager" },
  ], { status: "running" }));
  assert.equal(who(working.frames[4], "scout_1").state, "working");
  assert.equal(who(working.frames[5], "scout_1").state, "idle");
});

test("handoff scout -> manager: back_with_results stays, walk-in is not clipped, idle at its next own change or the end", () => {
  // scout back at 1000, handoff naming it as sender at 1500, its next own change at 9000
  const cafe = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 1500, agent: "manager", type: "handoff", from: "scout", to: "manager" },
    { ms: 9000, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 12000, agent: "manager", type: "mission_finished" },
  ], { status: "done" }));
  const back = who(cafe.frames[2], "scout_1");
  assert.equal(back.state, "back_with_results");
  assert.deepEqual(back.walk, { direction: "in", startMs: 1000, endMs: 3500 }); // 2500 at 1x, not clipped to 1500
  const after = who(cafe.frames[3], "scout_1");
  assert.equal(after.state, "back_with_results"); // handoff did not change it
  assert.equal(after.walk, back.walk);
  assert.equal(who(cafe.frames[4], "scout_1").state, "away"); // own next change
  // with no later own change, it stays back until the mission end, then idle
  const c2 = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 1500, agent: "manager", type: "handoff", from: "scout", to: "manager" },
    { ms: 12000, agent: "manager", type: "mission_finished" },
  ], { status: "done" }));
  assert.equal(who(c2.frames[3], "scout_1").state, "back_with_results");
  assert.equal(who(c2.frames[3], "scout_1").walk?.endMs, 3500);
  assert.equal(who(c2.frames[4], "scout_1").state, "idle");
});

test("handoff manager -> analyst: manager idle, analyst working, line lasts 2000 x speed", () => {
  for (const speed of [1, 20, 60]) {
    const cafe = build(fixture(), speed);
    const f = cafe.frames[9]; // events 0..8 shown
    assert.ok(f.handoff);
    assert.equal(f.handoff.from, "manager");
    assert.equal(f.handoff.to, "analyst");
    assert.deepEqual(f.handoff.fromRoles, ["manager"]);
    assert.deepEqual(f.handoff.toRoles, ["analyst"]);
    assert.equal(f.handoff.startMs, 11000);
    assert.equal(f.handoff.untilMs, 11000 + 2000 * speed);
    assert.equal(who(f, "manager").state, "idle");
    assert.equal(who(f, "analyst").state, "working");
    assert.equal(cafeHandoffText(f.handoff), "Handoff: Manager to Analyst.");
    const h = f.handoff;
    assert.equal(handoffVisible(h, 10999), false);
    assert.equal(handoffVisible(h, 11000), true);
    assert.equal(handoffVisible(h, h.untilMs), true);
    assert.equal(handoffVisible(h, h.untilMs + 1), false);
  }
  assert.equal(handoffVisible(null, 5), false);
});

test("handoff: the newest handoff replaces the older one in the frame; before any handoff it is null", () => {
  const cafe = build(fixture());
  assert.equal(cafe.frames[7].handoff, null);
  assert.equal(cafe.frames[8].handoff?.eventId, "8");
  assert.equal(cafe.frames[9].handoff?.eventId, "9");
  assert.equal(cafe.frames[12].handoff?.eventId, "9"); // stays the newest one
});

test("handoff with null or missing names changes nothing", () => {
  for (const names of [{ from: null, to: null }, {}] as { from?: null; to?: null }[]) {
    const evs: Ev[] = [
      { ms: 0, agent: "analyst", type: "task_started", taskId: "c" },
      { ms: 1000, agent: "manager", type: "handoff", ...names },
    ];
    const cafe = build(bundleOf(evs, { status: "running" }));
    assert.equal(cafe.frames[2].handoff, null);
    assert.deepEqual(states(cafe.frames[2]), states(cafe.frames[1]));
    assert.deepEqual(cafe.eventRoles[1], ["manager"]); // only its own character
  }
  // one known end: the line exists, the unknown end reads "someone"
  const half = build(bundleOf([
    { ms: 0, agent: "analyst", type: "task_started", taskId: "c" },
    { ms: 1000, agent: "manager", type: "handoff", from: "analyst", to: null },
  ], { status: "running" }));
  const h = half.frames[2].handoff!;
  assert.deepEqual([h.from, h.to, h.fromRoles, h.toRoles], ["analyst", null, ["analyst"], []]);
  assert.equal(cafeHandoffText(h), "Handoff: Analyst to someone.");
  assert.equal(who(half.frames[2], "analyst").state, "idle");
});

test("handoff naming 'scout' before any scout appeared means scout_1", () => {
  const cafe = build(bundleOf([{ ms: 0, agent: "manager", type: "handoff", from: "manager", to: "scout" }], { status: "running" }));
  assert.deepEqual(cafe.frames[1].handoff?.toRoles, ["scout_1"]);
  assert.equal(who(cafe.frames[1], "scout_1").state, "working");
});

test("an away scout stays away through events and handoffs that name it", () => {
  const cafe = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "thought", taskId: "a" },
    { ms: 2000, agent: "scout", type: "tool_call", taskId: "a" },
    { ms: 3000, agent: "manager", type: "handoff", from: "scout", to: "manager" },
    { ms: 4000, agent: "manager", type: "handoff", from: "manager", to: "scout" },
    { ms: 5000, agent: "scout", type: "task_finished", taskId: "a" },
  ], { status: "running" }));
  for (let k = 1; k <= 5; k++) assert.equal(who(cafe.frames[k], "scout_1").state, "away", `after ${k} events`);
  assert.equal(who(cafe.frames[4], "manager").state, "working"); // the handoff did change the manager
  assert.equal(who(cafe.frames[6], "scout_1").state, "back_with_results");
});

// ---- MISSION END ------------------------------------------------------------------------------------------------

test("mission end: mission_finished brings everyone in and sets missionEnded", () => {
  const cafe = build(fixture());
  assert.equal(cafe.frames[11].missionEnded, false);
  const end = cafe.frames[12];
  assert.equal(end.missionEnded, true);
  assert.ok(end.characters.every((c) => c.state === "idle"));
  // an away scout with no task_finished comes back with results at the end, errored kept
  const away = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "scout", type: "error", taskId: "a" },
    { ms: 4000, agent: "manager", type: "mission_finished" },
  ]));
  assert.equal(away.frames[2].missionEnded, false);
  const s = who(away.frames[3], "scout_1");
  assert.equal(away.frames[3].missionEnded, true);
  assert.equal(s.state, "back_with_results");
  assert.equal(s.errored, true);
  assert.equal(s.walk?.direction, "in");
  assert.equal(s.walk?.startMs, 4000);
  assert.equal(who(away.frames[3], "manager").state, "idle");
});

test("mission end: without mission_finished the last event ends a finished, complete bundle", () => {
  const evs: Ev[] = [
    { ms: 0, agent: "manager", type: "mission_started" },
    { ms: 1000, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 2000, agent: "scout", type: "thought", taskId: "a" },
  ];
  for (const status of ["done", "failed", "cancelled"] as MissionStatus[]) {
    const cafe = build(bundleOf(evs, { status }));
    assert.equal(cafe.frames[2].missionEnded, false, status);
    assert.equal(cafe.frames[3].missionEnded, true, status);
    assert.equal(who(cafe.frames[3], "scout_1").state, "back_with_results", status);
    assert.equal(who(cafe.frames[3], "manager").state, "idle", status);
  }
});

test("mission end: truncated or still running bundles never end", () => {
  const evs: Ev[] = [
    { ms: 0, agent: "manager", type: "mission_started" },
    { ms: 1000, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 2000, agent: "scout", type: "thought", taskId: "a" },
  ];
  for (const [status, truncated] of [["done", true], ["running", false], ["queued", false], ["waiting_approval", false], ["running", true]] as [MissionStatus, boolean][]) {
    const cafe = build(bundleOf(evs, { status, truncated }));
    assert.ok(cafe.frames.every((f) => !f.missionEnded), `${status} truncated=${truncated}`);
    assert.equal(who(cafe.frames[3], "scout_1").state, "away");
  }
  // a mission_finished event ends it even when the bundle is truncated or not finished
  const withEvent = build(bundleOf([...evs, { ms: 3000, agent: "manager", type: "mission_finished" }], { status: "running", truncated: true }));
  assert.equal(withEvent.frames[4].missionEnded, true);
});

test("walks never run past the end of the replay", () => {
  for (const speed of [1, 20, 60]) {
    // out walk with no later change: ends at durationMs
    const cafe = build(bundleOf([
      { ms: 0, agent: "manager", type: "mission_started" },
      { ms: 1000, agent: "scout", type: "task_started", taskId: "a" },
      { ms: 1500, agent: "scout", type: "thought", taskId: "a" },
    ], { status: "running" }), speed);
    const w = who(cafe.frames[3], "scout_1").walk!;
    assert.equal(w.endMs, cafe.durationMs, `${speed}x`);
    assert.ok(w.endMs >= w.startMs);
    // every walk of the fixture ends by durationMs and never before it starts
    const fx = build(fixture(), speed);
    for (const f of fx.frames) for (const c of f.characters) if (c.walk) {
      assert.ok(c.walk.endMs <= fx.durationMs, `${c.role} ${speed}x`);
      assert.ok(c.walk.endMs >= c.walk.startMs);
    }
  }
  // return at the mission's end is a jump at the end
  const end = build(bundleOf([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    { ms: 1000, agent: "manager", type: "mission_finished" },
  ]), 1);
  assert.deepEqual(who(end.frames[2], "scout_1").walk, { direction: "in", startMs: 1000, endMs: 1000 });
  assert.equal(end.durationMs, 1000);
});

// ---- Bubble, panel events, busiest moment -----------------------------------------------------------------------

test("bubble: newest event of any character; error flag; owner events leave it alone", () => {
  const cafe = build(fixture());
  assert.equal(cafe.frames[0].bubble, null);
  assert.deepEqual(cafe.frames[4].bubble, { role: "scout_1", eventId: "4", text: "Test: found lead A", error: false });
  assert.deepEqual(cafe.frames[5].bubble, { role: "scout_2", eventId: "5", text: "Test: page timed out", error: true });
  assert.equal(cafe.frames[8].bubble?.role, "manager"); // the handoff event belongs to the manager
  const withOwner = build(bundleOf([
    { ms: 0, agent: "manager", type: "mission_started", summary: "Test: started" },
    { ms: 1000, agent: "owner", type: "approval_decided", summary: "Test: owner decided" },
  ], { status: "waiting_approval" }));
  assert.equal(withOwner.frames[2].bubble?.text, "Test: started");
});

test("characterEvents: newest first, includes handoffs naming the role, honours shownCount", () => {
  const b = fixture();
  const cafe = build(b);
  const ids = (role: Parameters<typeof characterEvents>[2], k: number) => characterEvents(cafe, b.events, role, k).map((e) => e.id);
  assert.deepEqual(ids("scout_1", 12), ["8", "6", "4", "2"]); // task A: started, finding, finished, plus the merge handoff
  assert.deepEqual(ids("scout_2", 12), ["8", "7", "5", "3"]);
  assert.deepEqual(ids("scout_3", 12), []);
  assert.deepEqual(ids("manager", 12), ["12", "9", "8", "1"]);
  assert.deepEqual(ids("analyst", 12), ["11", "10", "9"]);
  assert.deepEqual(ids("manager", 9), ["9", "8", "1"]); // only the first 9 events are shown
  assert.deepEqual(ids("scout_1", 3), ["2"]);
  assert.deepEqual(ids("manager", 0), []);
  assert.deepEqual(ids("analyst", 0), []);
  // a shownCount larger than the data does not read past the end
  assert.deepEqual(ids("analyst", 999), ["11", "10", "9"]);
  // each returned item is the bundle's own event object
  assert.equal(characterEvents(cafe, b.events, "analyst", 12)[0], b.events[10]);
});

test("characterEvents: at most 20 events", () => {
  const evs: Ev[] = Array.from({ length: 30 }, (_, i) => ({ ms: i * 100, agent: "manager", type: "thought" as const }));
  const b = bundleOf(evs, { status: "running" });
  const cafe = build(b);
  const out = characterEvents(cafe, b.events, "manager", 30);
  assert.equal(CAFE_LIMITS.panelEvents, 20);
  assert.equal(out.length, 20);
  assert.equal(out[0].id, "30");
  assert.equal(out[19].id, "11");
});

test("busiestMs: the first event time after which the most characters are not idle", () => {
  const cafe = build(fixture());
  // after event 2 (scout B leaves): manager working, scout 1 and 2 away = 3 busy, the most it ever gets
  assert.equal(cafe.busiestMs, 2000);
  assert.equal(build(bundleOf([])).busiestMs, 0);
  const idleOnly = build(bundleOf([{ ms: 5000, agent: "robot", type: "thought" }], { status: "running" }));
  assert.equal(idleOnly.busiestMs, 0);
});

test("staff line text for the moments the browser test checks", () => {
  const cafe = build(fixture());
  assert.equal(cafeStaffLine(who(cafe.frames[2], "scout_1")), "Scout 1: Away (at the Web building)");
  assert.equal(cafeStaffLine(who(cafe.frames[6], "scout_1")), "Scout 1: Back with results");
  assert.equal(cafeStaffLine(who(cafe.frames[7], "scout_2")), "Scout 2: Back with results (stopped with an error)");
  assert.equal(cafeStaffLine(who(cafe.frames[0], "checker")), "Checker: Idle (not in this mission yet)");
});

// ---- The "done when" of step 12 ---------------------------------------------------------------------------------

test("done when: scout leaves, pins appear, scout returns, manager hands off to analyst", () => {
  const cafe = build(fixture(), 1);
  const at = (t: number) => cafeFrameAt(cafe, t);

  // 1. the scout leaves: away, walking out, then outside the door
  const leave = at(1000);
  assert.equal(who(leave, "scout_1").state, "away");
  assert.equal(who(leave, "scout_1").walk?.direction, "out");
  assert.ok(walkProgress(who(leave, "scout_1").walk, 1000 + 1250) > 0);
  assert.equal(who(at(3500), "scout_1").state, "away");

  // 2. pins appear: none before the finding, shown at it
  assert.ok(at(2999).pins.every((p) => p.state === "hidden"));
  assert.ok(at(3000).pins.every((p) => p.state === "shown"));

  // 3. the scout returns with results
  const back = at(6000);
  assert.equal(who(back, "scout_1").state, "back_with_results");
  assert.equal(who(back, "scout_1").walk?.direction, "in");
  assert.equal(walkProgress(who(back, "scout_1").walk, 6000), 1);
  assert.equal(walkProgress(who(back, "scout_1").walk, 8500), 0);

  // 4. the manager hands the leads to the analyst
  const hand = at(11000);
  assert.equal(hand.handoff?.from, "manager");
  assert.equal(hand.handoff?.to, "analyst");
  assert.equal(handoffVisible(hand.handoff, 11500), true);
  assert.equal(who(hand, "manager").state, "idle");
  assert.equal(who(hand, "analyst").state, "working");
  assert.equal(cafeHandoffText(hand.handoff!), "Handoff: Manager to Analyst.");

  // and the whole replay ends with everyone idle
  assert.ok(at(14000).characters.every((c) => c.state === "idle"));
});

// ---- Wall map ---------------------------------------------------------------------------------------------------

test("wallPoint: the map corners land on the paper's corners", () => {
  const [cx, cy, cz] = WALL_MAP.centre;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  const tl = wallPoint(0, 0);
  near(tl[0], cx - WALL_MAP.width / 2);
  near(tl[1], cy + WALL_MAP.height / 2);
  near(tl[2], cz);
  const br = wallPoint(MAP.width, MAP.height, 0.01);
  near(br[0], cx + WALL_MAP.width / 2);
  near(br[1], cy - WALL_MAP.height / 2);
  near(br[2], cz + 0.01);
  const mid = wallPoint(MAP.width / 2, MAP.height / 2);
  near(mid[0], cx);
  near(mid[1], cy);
  // the paper keeps the replay map's aspect ratio
  near(WALL_MAP.width / WALL_MAP.height, MAP.width / MAP.height);
});

test("outlineSegments: whole segments, every point on the paper, lifted a little in front of it", () => {
  const seg = outlineSegments();
  assert.ok(seg instanceof Float32Array);
  assert.ok(seg.length > 0);
  assert.equal(seg.length % 6, 0); // two points of three numbers per segment
  const [cx, cy, cz] = WALL_MAP.centre;
  const eps = 1e-4;
  for (let i = 0; i < seg.length; i += 3) {
    assert.ok(seg[i] >= cx - WALL_MAP.width / 2 - eps && seg[i] <= cx + WALL_MAP.width / 2 + eps, `x ${seg[i]}`);
    assert.ok(seg[i + 1] >= cy - WALL_MAP.height / 2 - eps && seg[i + 1] <= cy + WALL_MAP.height / 2 + eps, `y ${seg[i + 1]}`);
    assert.ok(Math.abs(seg[i + 2] - (cz + WALL_MAP_OUTLINE_LIFT)) < eps, `z ${seg[i + 2]}`);
  }
  // closed rings: every segment's end is the next segment's start, wrapping inside a ring
  let joined = 0;
  for (let i = 0; i + 6 < seg.length; i += 6) if (seg[i + 3] === seg[i + 6] && seg[i + 4] === seg[i + 7]) joined++;
  assert.ok(joined > 0);
});

test("WALL_MAP hangs on the back wall, clear of the windows, beams, art, boards, shelves, menu board and mission board", () => {
  const [cx, cy] = WALL_MAP.centre;
  const frame = 0.06; // mapFrame adds 0.12 to width and height
  const x0 = cx - WALL_MAP.width / 2 - frame;
  const x1 = cx + WALL_MAP.width / 2 + frame;
  const y0 = cy - WALL_MAP.height / 2 - frame;
  const y1 = cy + WALL_MAP.height / 2 + frame;
  assert.equal(WALL_MAP.wall, "back");
  assert.ok(y0 > 0.9 && y1 < 2.5, `y ${y0}..${y1}`); // above the counter-height, below the beams
  for (const [a, b] of BACK_WALL.windows) assert.ok(x1 <= a || x0 >= b, `window ${a}..${b} vs map ${x0}..${x1}`);
  for (const a of BACK_WALL.art) assert.ok(x1 <= a.x - a.w / 2 || x0 >= a.x + a.w / 2, "art");
  for (const c of BACK_WALL.chalkboards) assert.ok(x1 <= c.x - c.w / 2 || x0 >= c.x + c.w / 2, "chalkboard");
  for (const s of BACK_WALL.shelves) assert.ok(x1 <= s.x - 0.4 || x0 >= s.x + 0.4, "shelf");
  const menu = BACK_WALL.menuBoard;
  assert.ok(x1 <= menu.x - menu.w / 2 || x0 >= menu.x + menu.w / 2, "menu board");
  for (const p of BACK_WALL.prints) assert.ok(x1 <= p.x - p.w / 2 || x0 >= p.x + p.w / 2, "print");
  assert.ok(x0 >= -FLOOR.width / 2 && x1 <= FLOOR.width / 2, `x ${x0}..${x1}`);
  assert.ok(y1 < MISSION_BOARD.case.centre[1] - MISSION_BOARD.case.height / 2, "mission board");
  // the beams (x 1.0 is one) are a slab at y 2.5..2.7; the map's top edge y1 is checked against 2.5 above
});
