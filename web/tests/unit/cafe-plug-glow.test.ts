import test from "node:test";
import assert from "node:assert/strict";
import { CAFE_BUILDING_IDS } from "../../lib/contracts/cafe.ts";
import { cafeBuildingAccent } from "../../lib/theme.ts";
import { neonColour, plugBuilding, PLUG, trackPlug, type PlugTrack } from "../../lib/cafe/plugGlow.ts";

const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

test("a robot is plugged in only when away, standing, and at a building", () => {
  assert.equal(plugBuilding("away", false, "web"), "web");
  assert.equal(plugBuilding("away", true, "web"), null);
  assert.equal(plugBuilding("away", false, null), null);
  assert.equal(plugBuilding("working", false, "web"), null);
  assert.equal(plugBuilding("back_with_results", false, "square"), null);
  assert.equal(plugBuilding("idle", false, undefined), null);
});

test("the neon colour keeps the building's hue and is brighter than the accent", () => {
  for (const id of CAFE_BUILDING_IDS) {
    const neon = neonColour(id);
    assert.ok(/^#[0-9a-f]{6}$/.test(neon), id);
    assert.ok(gap(hue(neon), hue(cafeBuildingAccent[id])) <= 3, id);
  }
});

test("the plug pulse starts at 1, fades to 0, and restarts at another building", () => {
  const track: PlugTrack = { building: null, since: 0 };
  assert.equal(trackPlug(track, null, 1), 0);
  assert.equal(trackPlug(track, "web", 2), 1);
  assert.ok(trackPlug(track, "web", 2 + PLUG.pulseSeconds / 2) > 0.4);
  assert.equal(trackPlug(track, "web", 2 + PLUG.pulseSeconds), 0);
  assert.equal(trackPlug(track, "square", 5), 1);
  assert.equal(trackPlug(track, null, 6), 0);
});
