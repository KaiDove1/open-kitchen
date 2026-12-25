import test from "node:test";
import assert from "node:assert/strict";
import { screenDotPixels, screenDotWallClearance } from "../../lib/cafe/wallMap.ts";

test("the line art pin dot grows with the canvas width, from 4 px up to 9 px", () => {
  const cases = [[0, 4], [356, 4], [359, 4], [360, 5], [390, 5], [584, 8], [647, 8], [648, 9], [737, 9], [1280, 9]];
  for (const [width, pixels] of cases) assert.equal(screenDotPixels(width), pixels, `canvas ${width} px`);
});

test("a screen dot needs no clearance head on, and more at a steeper angle or a lower zoom", () => {
  assert.equal(screenDotWallClearance(1, 80, 10), 0);
  assert.equal(screenDotWallClearance(-1, 80, 10), 0);
  assert.ok(screenDotWallClearance(0.8, 80, 10) > 0);
  assert.ok(screenDotWallClearance(0.5, 80, 10) > screenDotWallClearance(0.8, 80, 10));
  assert.ok(screenDotWallClearance(0.8, 40, 10) > screenDotWallClearance(0.8, 80, 10));
  assert.equal(screenDotWallClearance(0, 80, 10), screenDotWallClearance(0.2, 80, 10));
});
