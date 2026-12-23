import test from "node:test";
import assert from "node:assert/strict";
import { buildCafeTimeline, doorOpenness, walkProgress } from "../../lib/cafe/cafeTimeline.ts";
import { legLength, legPath, seatRoute } from "../../lib/cafe/tripRoute.ts";
import { legProgress, placementAt } from "../../lib/cafe/placement.ts";
import { TOOL_BUILDING_SITES, TOOL_STREET, WP_OUTSIDE } from "../../lib/cafe/layout.ts";
import { BUILDING_VISITORS, CAFE_TIMING, cafeBuildingDock } from "../../lib/contracts/cafe.ts";
import type { CafeBuildingId } from "../../lib/contracts/cafe.ts";
import { buildTimeline } from "../../lib/replay/timeline.ts";
import { cafeStaffLine } from "../../lib/contracts/cafe.ts";
import type { CafeCharacterFrame, CafeFrame, CafeTimeline } from "../../lib/contracts/cafe.ts";
import { REPLAY_LIMITS } from "../../lib/contracts/replay.ts";
import type { ReplayBundle, ReplayEvent, ReplayTool } from "../../lib/contracts/replay.ts";
import type { OpsEventType } from "../../lib/contracts/ops.ts";

const T0 = Date.parse("2026-01-01T00:00:00.000Z");
type Ev = { ms: number; agent: string; type: OpsEventType; taskId?: string | null; tool?: ReplayTool | null };

function build(evs: Ev[], speed = 1, status: "running" | "done" = "running"): CafeTimeline {
  const events: ReplayEvent[] = evs.map((e, i) => ({
    id: String(i + 1),
    agent: e.agent,
    type: e.type,
    summary: `Test: ${e.agent} ${e.type} ${i}`,
    createdAt: new Date(T0 + e.ms).toISOString(),
    taskId: e.taskId ?? null,
    tool: e.tool ?? null,
  }));
  const bundle: ReplayBundle = {
    mission: { id: "m", title: "Test: trips", status, isDemo: true, createdAt: new Date(T0).toISOString(), startedAt: null, finishedAt: null, costUsd: 0 },
    events,
    pins: [],
    truncated: false,
    totalEvents: events.length,
  };
  return buildCafeTimeline(bundle, buildTimeline(events), speed);
}

const who = (f: CafeFrame, role: string): CafeCharacterFrame => f.characters.find((c) => c.role === role)!;
const call = (ms: number, agent: string, tool: ReplayTool | null, taskId = "t"): Ev => ({ ms, agent, type: "tool_call", taskId, tool });
const result = (ms: number, agent: string, tool: ReplayTool | null, taskId = "t"): Ev => ({ ms, agent, type: "tool_result", taskId, tool });

test("a scout's destination is the web building, not the door", () => {
  const cafe = build([{ ms: 0, agent: "scout", type: "task_started", taskId: "a" }, { ms: 20000, agent: "manager", type: "thought" }]);
  const s = who(cafe.frames[1], "scout_1");
  assert.equal(s.state, "away");
  assert.equal(s.destination, "web");
  assert.deepEqual(s.leg, { from: "seat", to: "web", startMs: 0, endMs: 2500 });
  assert.deepEqual(s.walk, { direction: "out", startMs: 0, endMs: 2500 });
  assert.deepEqual(s.trip, ["web"]);
  assert.equal(cafeStaffLine(s), "Scout 1: Away (at the Web building)");
});

test("tools that map to no building move nobody", () => {
  const cafe = build([
    { ms: 0, agent: "menu", type: "task_started", taskId: "m" },
    call(1000, "menu", "save_menu_item", "m"),
    call(2000, "menu", "save_lead", "m"),
    call(3000, "analyst", null),
    call(4000, "analyst", "save_lead"),
  ]);
  const last = cafe.frames[5];
  assert.equal(who(last, "analyst").state, "idle");
  assert.equal(who(last, "analyst").leg, null);
  assert.equal(who(cafe.frames[3], "menu").leg, who(cafe.frames[1], "menu").leg);
  assert.deepEqual(who(last, "menu").trip, ["web"]);
});

test("a tool_call from an agent with no role moves nobody", () => {
  const cafe = build([call(0, "owner", "similar_past_events"), call(1000, "stranger", "similar_past_events")]);
  for (const frame of cafe.frames) {
    assert.ok(frame.characters.every((c) => c.state === "idle" && c.leg === null));
  }
});

test("only tool_call moves: a tool_result alone does not", () => {
  const cafe = build([result(0, "analyst", "similar_past_events"), call(1000, "analyst", "similar_past_events")]);
  assert.equal(who(cafe.frames[1], "analyst").state, "idle");
  assert.equal(who(cafe.frames[2], "analyst").state, "away");
  assert.equal(who(cafe.frames[2], "analyst").destination, "square");
});

test("the analyst walks to the Square building on a sales tool and back on task_finished", () => {
  const cafe = build([
    { ms: 0, agent: "analyst", type: "task_started", taskId: "c" },
    call(1000, "analyst", "sales_for_event", "c"),
    result(1500, "analyst", "sales_for_event", "c"),
    { ms: 6000, agent: "analyst", type: "task_finished", taskId: "c" },
    { ms: 12000, agent: "manager", type: "thought" },
  ]);
  assert.equal(who(cafe.frames[1], "analyst").state, "working");
  const there = who(cafe.frames[2], "analyst");
  assert.equal(there.state, "away");
  assert.equal(there.destination, "square");
  assert.deepEqual(there.leg, { from: "seat", to: "square", startMs: 1000, endMs: 3500 });
  assert.deepEqual(there.walk, { direction: "out", startMs: 1000, endMs: 3500 });
  assert.equal(cafeStaffLine(there), "Analyst: Away (at the Square building)");
  assert.equal(who(cafe.frames[3], "analyst").leg, there.leg);
  const back = who(cafe.frames[4], "analyst");
  assert.equal(back.state, "back_with_results");
  assert.equal(back.destination, null);
  assert.deepEqual(back.leg, { from: "square", to: "seat", startMs: 6000, endMs: 8500 });
  assert.deepEqual(back.walk, { direction: "in", startMs: 6000, endMs: 8500 });
  assert.equal(cafeStaffLine(back), "Analyst: Back with results");
});

test("weather and price tools map to the Weather and Square buildings", () => {
  const cafe = build([
    call(0, "forecaster", "weather_forecast", "f"),
    call(10000, "pricer", "price_history", "p"),
    call(20000, "pricer", "drink_costs", "p"),
  ]);
  assert.equal(who(cafe.frames[1], "forecaster").destination, "weather");
  assert.equal(who(cafe.frames[2], "pricer").destination, "square");
  assert.deepEqual(who(cafe.frames[3], "pricer").trip, ["square"]);
  assert.equal(who(cafe.frames[3], "pricer").leg, who(cafe.frames[2], "pricer").leg);
  assert.equal(cafeStaffLine(who(cafe.frames[1], "forecaster")), "Forecaster: Away (at the Weather building)");
});

test("one trip per task: distinct buildings in first-use order, no revisits, then home on task_finished", () => {
  const cafe = build([
    { ms: 0, agent: "scout", type: "task_started", taskId: "a" },
    call(10000, "scout", "web_search", "a"),
    call(20000, "scout", "calendar", "a"),
    call(30000, "scout", "web_fetch", "a"),
    call(40000, "scout", "calendar", "a"),
    call(50000, "scout", "similar_past_events", "a"),
    call(60000, "scout", "calendar", "a"),
    { ms: 70000, agent: "scout", type: "task_finished", taskId: "a" },
    { ms: 78000, agent: "manager", type: "thought" },
  ]);
  const f = (k: number) => who(cafe.frames[k], "scout_1");
  assert.deepEqual(f(1).trip, ["web"]);
  assert.equal(f(2).leg, f(1).leg);
  assert.deepEqual(f(3).trip, ["web", "calendar"]);
  assert.deepEqual(f(3).leg, { from: "web", to: "calendar", startMs: 20000, endMs: 22500 });
  assert.equal(f(3).walk, f(1).walk);
  assert.equal(f(4).leg, f(3).leg);
  assert.equal(f(5).leg, f(3).leg);
  assert.deepEqual(f(6).trip, ["web", "calendar", "square"]);
  assert.deepEqual(f(6).leg, { from: "calendar", to: "square", startMs: 50000, endMs: 52500 });
  assert.equal(f(7).leg, f(6).leg);
  const home = f(8);
  assert.equal(home.state, "back_with_results");
  assert.deepEqual(home.leg, { from: "square", to: "seat", startMs: 70000, endMs: 72500 });
  assert.equal(home.walk?.direction, "in");
  const legs = new Set(cafe.frames.map((fr) => who(fr, "scout_1").leg).filter(Boolean));
  assert.equal(legs.size, 4);
});

test("an agent that is away stays away while a handoff names it, and walks home at the mission end", () => {
  const cafe = build(
    [
      call(0, "analyst", "calendar", "c"),
      { ms: 5000, agent: "manager", type: "handoff" },
      { ms: 9000, agent: "manager", type: "mission_finished" },
    ],
    1,
    "done",
  );
  assert.equal(who(cafe.frames[2], "analyst").state, "away");
  const end = who(cafe.frames[3], "analyst");
  assert.equal(end.state, "back_with_results");
  assert.deepEqual(end.leg, { from: "calendar", to: "seat", startMs: 9000, endMs: 9000 });
});

test("leg times follow the walk rule: shortened by the next change and by the end of the replay", () => {
  const cafe = build([call(0, "analyst", "calendar", "c"), call(1000, "analyst", "web_search", "c"), { ms: 1500, agent: "manager", type: "thought" }]);
  assert.deepEqual(who(cafe.frames[1], "analyst").leg, { from: "seat", to: "calendar", startMs: 0, endMs: 1000 });
  assert.deepEqual(who(cafe.frames[2], "analyst").leg, { from: "calendar", to: "web", startMs: 1000, endMs: 1500 });
  const fast = build([call(0, "analyst", "calendar", "c"), { ms: 9000, agent: "manager", type: "thought" }], 60);
  assert.equal(who(fast.frames[1], "analyst").leg?.endMs, 9000);
});

test("routes: every building path starts at the door and ends in front of its building", () => {
  for (const [id, site] of Object.entries(TOOL_BUILDING_SITES)) {
    assert.deepEqual([site.path[0][0], site.path[0][2]], [WP_OUTSIDE[0], WP_OUTSIDE[2]], id);
  }
  for (const role of ["manager", "scout_2", "checker"] as const) {
    const out = legPath(role, "seat", "web");
    const home = legPath(role, "web", "seat");
    assert.deepEqual(home, [...out].reverse());
    assert.deepEqual(out.slice(0, seatRoute(role).length), seatRoute(role));
    assert.ok(legLength(role, "seat", "web") > legLength(role, "seat", "square") - 5 - 1e-6);
  }
  const between = legPath("analyst", "web", "calendar");
  assert.ok(between.length >= 2);
  assert.ok(legLength("analyst", "web", "calendar") < legLength("analyst", "web", "seat") + legLength("analyst", "seat", "calendar"));
});

test("placement: at the seat, on the way, and visible at the building", () => {
  const cafe = build([call(0, "analyst", "calendar", "c"), { ms: 20000, agent: "manager", type: "thought" }]);
  const c = who(cafe.frames[1], "analyst");
  const seat = placementAt({ role: "analyst", leg: null }, 0);
  assert.equal(seat.atSeat, true);
  const start = placementAt(c, 0);
  assert.equal(start.atSeat, true);
  assert.equal(start.moving, false);
  assert.equal(start.x, seat.x);
  const mid = placementAt(c, 1250);
  assert.equal(mid.moving, true);
  assert.equal(mid.atSeat, false);
  const there = placementAt(c, 99999);
  assert.equal(there.moving, false);
  assert.equal(there.atSeat, false);
  const dock = cafeBuildingDock(TOOL_BUILDING_SITES.calendar, "analyst");
  assert.ok(Math.abs(there.x - dock[0]) < 1e-9 && Math.abs(there.z - dock[2]) < 1e-9);
  assert.equal(legProgress({ startMs: 5, endMs: 5 }, 4), 0);
  assert.equal(legProgress({ startMs: 5, endMs: 5 }, 5), 1);
});

test("door: opens as an agent bound for a building passes it, stays shut while it walks outside", () => {
  const cafe = build([call(0, "analyst", "calendar", "c"), { ms: 20000, agent: "manager", type: "thought" }]);
  const c = who(cafe.frames[1], "analyst");
  let opened = 0;
  for (let t = 0; t <= 2500; t += 25) if (doorOpenness([c], t) > 0) opened++;
  assert.ok(opened > 2);
  assert.equal(doorOpenness([c], 0), 0);
  assert.equal(doorOpenness([c], 2500), 0);
  assert.equal(doorOpenness([c], 20000), 0);
});

test("docks: every leg to a building ends at the role's dock and the next leg starts there", () => {
  for (const id of Object.keys(TOOL_BUILDING_SITES) as CafeBuildingId[]) {
    for (const role of BUILDING_VISITORS[id]) {
      const dock = cafeBuildingDock(TOOL_BUILDING_SITES[id], role);
      const out = legPath(role, "seat", id);
      assert.deepEqual(out.at(-1), { x: dock[0], z: dock[2] }, `${role} at ${id}`);
      assert.deepEqual(legPath(role, id, "seat")[0], out.at(-1));
      assert.deepEqual(legPath(role, id, id), [out.at(-1)]);
    }
  }
  const there = legPath("analyst", "square", "calendar");
  assert.deepEqual(there[0], { x: cafeBuildingDock(TOOL_BUILDING_SITES.square, "analyst")[0], z: cafeBuildingDock(TOOL_BUILDING_SITES.square, "analyst")[2] });
  assert.deepEqual(there.at(-1), { x: cafeBuildingDock(TOOL_BUILDING_SITES.calendar, "analyst")[0], z: cafeBuildingDock(TOOL_BUILDING_SITES.calendar, "analyst")[2] });
});

test("docks: the way in reaches the walk line at the dock's z, so nobody passes the dock and comes back", () => {
  const out = legPath("scout_3", "seat", "web");
  const dock = out.at(-1)!;
  const turn = out.at(-2)!;
  assert.equal(turn.x, TOOL_STREET.walkX);
  assert.equal(turn.z, dock.z);
  assert.ok(turn.x > dock.x);
  const before = out.at(-3)!;
  assert.equal(before.x, TOOL_STREET.walkX);
});

test("docks: four visitors at one building stand at distinct, spaced points", () => {
  const points = BUILDING_VISITORS.web.map((role) => legPath(role, "seat", "web").at(-1)!);
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) assert.ok(Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z) >= 0.8 - 1e-9, `${i} ${j}`);
  }
});

test("docks: a role without a dock at a building uses the old stand and the walk still ends in front of it", () => {
  const out = legPath("checker", "seat", "weather");
  const stand = TOOL_BUILDING_SITES.weather.path.at(-1)!;
  assert.deepEqual(out.at(-1), { x: stand[0], z: stand[2] });
});

test("the manager walks to the phone booth on a telegram tool_call and back on its tool_result", () => {
  const cafe = build([
    { ms: 0, agent: "manager", type: "mission_started" },
    call(1000, "manager", "telegram"),
    result(1500, "manager", "telegram"),
    { ms: 9000, agent: "manager", type: "mission_finished" },
  ]);
  const there = who(cafe.frames[2], "manager");
  assert.equal(there.state, "away");
  assert.equal(there.destination, "phone");
  assert.deepEqual(legPath("manager", "seat", "phone").at(-1), { x: cafeBuildingDock(TOOL_BUILDING_SITES.phone, "manager")[0], z: cafeBuildingDock(TOOL_BUILDING_SITES.phone, "manager")[2] });
  const back = who(cafe.frames[3], "manager");
  assert.equal(back.state, "back_with_results");
  assert.equal(back.leg?.to, "seat");
  assert.equal(back.leg?.from, "phone");
  assert.equal(who(cafe.frames[4], "manager").state, "idle");
});

test("a manager still at the phone when the mission ends comes back", () => {
  const cafe = build([
    { ms: 0, agent: "manager", type: "mission_started" },
    call(1000, "manager", "telegram"),
    { ms: 3000, agent: "manager", type: "mission_finished" },
  ], 1, "done");
  assert.equal(who(cafe.frames[2], "manager").state, "away");
  assert.equal(who(cafe.frames[3], "manager").state, "back_with_results");
});

test("a telegram call 5 ms apart: the manager gets the full walk out, a pause at the booth, then the full walk back", () => {
  const cafe = build([
    { ms: 0, agent: "manager", type: "mission_started" },
    call(1000, "manager", "telegram"),
    result(1005, "manager", "telegram"),
    { ms: 1010, agent: "owner", type: "approval_decided" },
  ]);
  const out = who(cafe.frames[2], "manager").leg!;
  assert.equal(out.endMs - out.startMs, CAFE_TIMING.walkRealMs);
  const back = who(cafe.frames[3], "manager").leg!;
  assert.ok(back.startMs - out.endMs >= REPLAY_LIMITS.phonePauseMs);
  assert.equal(back.endMs - back.startMs, CAFE_TIMING.walkRealMs);
  assert.equal(who(cafe.frames[4], "manager").state, "idle");
});

test("a telegram pair as the last events: the replay is long enough to show both walks and ends with the manager inside", () => {
  const cafe = build([
    { ms: 0, agent: "manager", type: "mission_started" },
    call(1000, "manager", "telegram"),
    result(1005, "manager", "telegram"),
  ], 1, "done");
  const manager = who(cafe.frames[3], "manager");
  const out = who(cafe.frames[2], "manager").leg!;
  assert.equal(out.endMs - out.startMs, CAFE_TIMING.walkRealMs);
  assert.equal(manager.leg!.endMs - manager.leg!.startMs, CAFE_TIMING.walkRealMs);
  assert.equal(manager.leg!.endMs, cafe.durationMs);
  assert.equal(walkProgress(manager.walk, cafe.durationMs), 0);
  assert.equal(walkProgress(manager.walk, manager.leg!.startMs), 1);
});

test("the phone hold in the replay clock matches the cafe walk time", () => {
  assert.equal(REPLAY_LIMITS.phoneWalkMs, CAFE_TIMING.walkRealMs);
});
