import test from "node:test";
import assert from "node:assert/strict";
import { buildIdleDay, loopTime } from "../../lib/cafe/idleDay.ts";
import { cafeFrameAt } from "../../lib/cafe/cafeTimeline.ts";
import { agentSway } from "../../lib/cafe/idleMotion.ts";
import { placementAt } from "../../lib/cafe/placement.ts";

const day = buildIdleDay();
const at = (t: number, role: string) => {
  const c = cafeFrameAt(day.cafe, t).characters.find((x) => x.role === role)!;
  return { c, place: placementAt(c, t) };
};

test("idle day: scouts walk out to the web building and back, then sit again", () => {
  assert.equal(at(1500, "scout_1").c.destination, "web");
  assert.equal(at(3000, "scout_1").place.moving, true);
  assert.equal(at(10000, "scout_1").c.state, "away");
  assert.equal(at(20000, "scout_1").place.moving, true);
  assert.equal(at(day.loopMs - 1, "scout_1").c.state, "idle");
  assert.equal(at(day.loopMs - 1, "scout_1").place.atSeat, true);
});

test("idle day: analyst visits square then calendar, forecaster visits weather", () => {
  assert.deepEqual(at(16000, "analyst").c.trip, ["square", "calendar"]);
  assert.equal(at(10000, "forecaster").c.destination, "weather");
});

test("idle day: all four web visitors are out at the web building together", () => {
  const roles = ["scout_1", "scout_2", "scout_3", "menu"];
  for (const t of [11000, 14000, 17400]) {
    for (const role of roles) {
      const { c, place } = at(t, role);
      assert.equal(c.destination, "web");
      assert.equal(place.moving, false);
      assert.equal(place.atSeat, false);
    }
  }
  assert.equal(at(10000, "menu").place.moving, true);
  assert.equal(at(18000, "menu").place.moving, true);
  assert.deepEqual(at(20000, "pricer").c.trip, ["square"]);
});

test("idle day: others work at their desks and the loop covers every walk", () => {
  assert.equal(at(17500, "drafter").c.state, "working");
  assert.equal(at(17500, "pricer").c.state, "working");
  assert.ok(day.loopMs > day.cafe.durationMs);
  const last = cafeFrameAt(day.cafe, day.cafe.durationMs);
  assert.ok(last.characters.every((c) => c.state === "idle" || c.state === "back_with_results"));
});

test("loopTime wraps and never goes negative", () => {
  assert.equal(loopTime(31500, 31000), 500);
  assert.equal(loopTime(-500, 31000), 30500);
});

test("sway: walking lifts, working nods, idle stays small, all bounded", () => {
  let walkLift = 0;
  let nod = 0;
  let idle = 0;
  for (let s = 0; s < 20; s += 0.05) {
    walkLift = Math.max(walkLift, agentSway("away", true, s, 0).lift);
    nod = Math.max(nod, Math.abs(agentSway("working", false, s, 0).nod));
    const i = agentSway("idle", false, s, 0);
    idle = Math.max(idle, Math.abs(i.roll), Math.abs(i.lift));
  }
  assert.ok(walkLift > 0.03 && walkLift <= 0.05);
  assert.ok(nod > 0.03 && nod <= 0.05);
  assert.ok(idle > 0 && idle <= 0.02);
});
