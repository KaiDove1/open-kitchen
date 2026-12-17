import test from "node:test";
import assert from "node:assert/strict";
import { cutPlanes, quantizeFront, parseFx, parseBpLook, BP_LOOKS, isAgentBlueprint, FX_STEPS, FX_MODES } from "../../lib/cafe/blueprint.ts";
import { pathLength, pointAlongPath, moveTowards } from "../../lib/cafe/walk.ts";
import { CHARACTER_STATES, STATE_LABEL } from "../../lib/cafe/characterState.ts";

test("isAgentBlueprint: busy states are blueprint; back is blueprint only until seated", () => {
  assert.equal(isAgentBlueprint("working", true), true);
  assert.equal(isAgentBlueprint("away", false), true);
  assert.equal(isAgentBlueprint("back_with_results", false), true);
  assert.equal(isAgentBlueprint("back_with_results", true), false);
  assert.equal(isAgentBlueprint("idle", false), false);
  assert.equal(isAgentBlueprint("idle", true), false);
});

test("parseFx: known values, null and junk fall back to scan", () => {
  for (const m of FX_MODES) assert.equal(parseFx(m), m);
  assert.equal(parseFx(null), "scan");
  assert.equal(parseFx("nonsense"), "scan");
  assert.equal(parseFx(""), "scan");
});

test("fx: scan is the default and first mode; sweep and off stay selectable", () => {
  assert.equal(FX_MODES[0], "scan");
  assert.equal(parseFx("sweep"), "sweep");
  assert.equal(parseFx("off"), "off");
});

test("parseBpLook: known values, null and junk fall back to real", () => {
  for (const m of BP_LOOKS) assert.equal(parseBpLook(m), m);
  assert.equal(parseBpLook(null), "real");
  assert.equal(parseBpLook("nonsense"), "real");
  assert.equal(parseBpLook(""), "real");
});

test("quantizeFront: clamps and rounds to steps", () => {
  assert.equal(quantizeFront(-1), 0);
  assert.equal(quantizeFront(2), 1);
  assert.equal(quantizeFront(0.5), 0.5);
  assert.equal(quantizeFront(0.51), Math.round(0.51 * FX_STEPS) / FX_STEPS);
  assert.equal(quantizeFront(0.01), 0);
});

const keeps = (p: { n: number[]; c: number }, x: number[]) => p.n[0] * x[0] + p.n[1] * x[1] + p.n[2] * x[2] + p.c >= 0;

test("cutPlanes scan to blueprint: below the line is blueprint, above is pixel", () => {
  const cut = cutPlanes("scan", 0.5, true, { x: 1, z: 2 });
  assert.equal(cut.pixelVisible, true);
  assert.deepEqual(cut.line, [1, 0.7, 2]);
  assert.equal(keeps(cut.blueprint, [1, 0.3, 2]), true);
  assert.equal(keeps(cut.blueprint, [1, 1.0, 2]), false);
  assert.equal(keeps(cut.pixel, [1, 1.0, 2]), true);
  assert.equal(keeps(cut.pixel, [1, 0.3, 2]), false);
});

test("cutPlanes scan to pixel swaps the sides", () => {
  const cut = cutPlanes("scan", 0.5, false, { x: 0, z: 0 });
  assert.equal(keeps(cut.pixel, [0, 0.3, 0]), true);
  assert.equal(keeps(cut.blueprint, [0, 1.0, 0]), true);
});

test("cutPlanes: pixel hides only when going to blueprint and finished", () => {
  assert.equal(cutPlanes("scan", 1, true, { x: 0, z: 0 }).pixelVisible, false);
  assert.equal(cutPlanes("scan", 1, false, { x: 0, z: 0 }).pixelVisible, true);
  assert.equal(cutPlanes("scan", 0.99, true, { x: 0, z: 0 }).pixelVisible, true);
});

test("cutPlanes sweep: line crosses the feet at front 0.5, and planes are unit and opposite", () => {
  const cut = cutPlanes("sweep", 0.5, true, { x: 3, z: 1 });
  assert.ok(Math.abs(cut.line[0] - 3) < 1e-9 && Math.abs(cut.line[2] - 1) < 1e-9);
  assert.ok(Math.abs(Math.hypot(...cut.pixel.n) - 1) < 1e-9);
  assert.deepEqual(cut.pixel.n.map((v) => -v), cut.blueprint.n.map((v) => v));
  assert.ok(Math.abs(cut.pixel.c + cut.blueprint.c) < 1e-9);
  assert.equal(keeps(cut.blueprint, [3, 0.5, 1]) || keeps(cut.pixel, [3, 0.5, 1]), true); // the line itself is kept by both
});

test("walk: pathLength, pointAlongPath, moveTowards", () => {
  const path = [{ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 4, z: 3 }];
  assert.equal(pathLength(path), 7);
  assert.equal(pathLength([]), 0);
  const p = pointAlongPath(path, 1.5);
  assert.deepEqual([p.x, p.z, p.heading], [0, 1.5, 0]);
  const q = pointAlongPath(path, 5);
  assert.deepEqual([q.x, q.z], [2, 3]);
  assert.ok(Math.abs(q.heading - Math.PI / 2) < 1e-9);
  const end = pointAlongPath(path, 99);
  assert.deepEqual([end.x, end.z], [4, 3]);
  assert.deepEqual([pointAlongPath(path, -5).x, pointAlongPath(path, -5).z], [0, 0]);
  assert.equal(moveTowards(0, 1, 0.3), 0.3);
  assert.equal(moveTowards(0.9, 1, 0.3), 1);
  assert.equal(moveTowards(1, 0, 0.4), 0.6);
  assert.equal(moveTowards(0.2, 0, 0.4), 0);
  assert.equal(moveTowards(0.5, 0.5, 1), 0.5);
});

test("characterState: four states, each has a label", () => {
  assert.deepEqual([...CHARACTER_STATES], ["idle", "working", "away", "back_with_results"]);
  for (const s of CHARACTER_STATES) assert.ok(STATE_LABEL[s].length > 0);
});
