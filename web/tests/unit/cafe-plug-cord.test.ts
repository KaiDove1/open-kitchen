import test from "node:test";
import assert from "node:assert/strict";
import { cordControl, cordEnds, cordLength, cordPoint, socketPoint, stepCord, type CordPoint, type CordState } from "../../lib/cafe/plugCord.ts";
import { TOOL_STREET } from "../../lib/cafe/layout.ts";
import { PLUG } from "../../lib/cafe/plugGlow.ts";

const FACING = Math.PI / 2;
const DOCK: CordPoint = [TOOL_STREET.dockX, 0, 1.2];
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("the socket sits on the building facade, at socket height", () => {
  const socket = socketPoint(DOCK, FACING);
  near(socket[0], TOOL_STREET.frontX + PLUG.cord.facadeInset);
  near(socket[1], PLUG.cord.socketY);
  near(socket[2], DOCK[2]);
});

test("the cord starts at the socket and ends on the robot's back at chest height", () => {
  const { start, end } = cordEnds(DOCK, FACING, { x: DOCK[0], z: DOCK[2] });
  assert.deepEqual(start, socketPoint(DOCK, FACING));
  near(end[1], PLUG.cord.backY);
  near(end[0], DOCK[0] - PLUG.cord.backReach);
  near(end[2], DOCK[2]);
});

test("the curve passes through both ends and sags below the straight line", () => {
  const ends = cordEnds(DOCK, FACING, { x: DOCK[0], z: DOCK[2] });
  const control = cordControl(ends, FACING);
  assert.deepEqual(cordPoint(ends.start, control, ends.end, 0), ends.start);
  assert.deepEqual(cordPoint(ends.start, control, ends.end, 1), ends.end);
  const middle = cordPoint(ends.start, control, ends.end, 0.5);
  near(middle[1], (ends.start[1] + ends.end[1]) / 2 - PLUG.cord.sag);
  near(middle[0], (ends.start[0] + ends.end[0]) / 2 + PLUG.cord.out);
  near(middle[2], DOCK[2]);
  assert.ok(cordLength(ends.start, control, ends.end) > Math.hypot(...ends.start.map((v, i) => v - ends.end[i])));
});

test("the cord shoots out over its span, holds, then retracts", () => {
  const state: CordState = { building: null, extend: 0 };
  stepCord(state, "web", PLUG.cord.shootSeconds / 2, false);
  near(state.extend, 0.5);
  stepCord(state, "web", 1, false);
  assert.equal(state.extend, 1);
  stepCord(state, null, PLUG.cord.retractSeconds / 2, false);
  near(state.extend, 0.5);
  assert.equal(state.building, "web");
  stepCord(state, null, 1, false);
  assert.equal(state.extend, 0);
  assert.equal(state.building, null);
});

test("reduced motion makes the cord appear and vanish at once", () => {
  const state: CordState = { building: null, extend: 0 };
  stepCord(state, "square", 0.001, true);
  assert.equal(state.extend, 1);
  stepCord(state, null, 0.001, true);
  assert.equal(state.extend, 0);
});

test("moving to another building restarts the shoot", () => {
  const state: CordState = { building: "web", extend: 1 };
  stepCord(state, "square", 0.03, false);
  assert.equal(state.building, "square");
  assert.ok(state.extend < 0.2);
});
