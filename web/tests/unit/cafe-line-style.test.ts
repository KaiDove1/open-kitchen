import test from "node:test";
import assert from "node:assert/strict";
import { COLOURS } from "../../app/cafe/room/colours.ts";
import type { ColourName } from "../../app/cafe/room/colours.ts";
import { LINE_STYLE, lineColourTone, lineMaterialOf, lineTone } from "../../lib/cafe/lineStyle.ts";
import { cafeBuildingAccent } from "../../lib/theme.ts";

const spread = (c: readonly number[]) => Math.max(...c) - Math.min(...c);

test("colour tones stay soft: no material is more than gently tinted from its grey", () => {
  for (const name of Object.keys(COLOURS) as ColourName[]) {
    const grey = lineTone(name);
    const colour = lineColourTone(name);
    assert.ok(spread(colour) < 0.45, `${name} too saturated`);
    assert.ok(colour.every((c) => c >= 0 && c <= 1), name);
    assert.ok(Math.abs(colour[0] + colour[1] + colour[2] - (grey[0] + grey[1] + grey[2])) < 1.2, name);
  }
});

test("the main materials each get a group, and wood, plants and floor differ in hue", () => {
  assert.equal(lineMaterialOf("wood"), "wood");
  assert.equal(lineMaterialOf("leaf"), "plants");
  assert.equal(lineMaterialOf("floor"), "floor");
  assert.equal(lineMaterialOf("steel"), "metal");
  assert.equal(lineMaterialOf("brick"), "brick");
  const wood = lineColourTone("wood");
  const plant = lineColourTone("leaf");
  assert.ok(wood[0] > wood[2]);
  assert.ok(plant[1] > plant[0]);
});

test("an accent pulls a tone towards the building's accent colour", () => {
  const plain = lineColourTone("dark");
  const web = lineColourTone("dark", "web");
  const square = lineColourTone("dark", "square");
  assert.ok(web[1] > web[0] && web[1] > web[2]);
  assert.ok(square[2] > square[0]);
  assert.notDeepEqual(web, plain);
  assert.ok(cafeBuildingAccent.web.startsWith("#"));
});

test("depth numbers are small and inside sensible ranges", () => {
  const d = LINE_STYLE.depth;
  assert.ok(d.contactDark > 0 && d.contactDark <= 0.35);
  assert.ok(d.undersideDark > 0 && d.undersideDark <= 0.3);
  assert.ok(d.groundShadow.opacity > 0 && d.groundShadow.opacity <= 0.4);
  assert.ok(d.groundShadow.y > 0 && d.groundShadow.y < d.floorGrid.y);
  assert.ok(d.agentShadow.y > d.floorGrid.y);
});
