import test from "node:test";
import assert from "node:assert/strict";
import { BUBBLE_EDGE, placeCafeBubble } from "../../lib/cafe/bubblePlace.ts";

const canvas = { width: 400, height: 300 };
const bubble = { width: 100, height: 30 };

const cases = [
  { name: "room above the head", x: 200, headY: 150, feetY: 180, preferBelow: false, left: 150, top: 120, below: false },
  { name: "pushed in from the left edge", x: 10, headY: 150, feetY: 180, preferBelow: false, left: 4, top: 120, below: false },
  { name: "pushed in from the right edge", x: 395, headY: 150, feetY: 180, preferBelow: false, left: 296, top: 120, below: false },
  { name: "flips under when the top is too close", x: 200, headY: 20, feetY: 60, preferBelow: false, left: 150, top: 66, below: true },
  { name: "hangs below when preferred", x: 200, headY: 150, feetY: 180, preferBelow: true, left: 150, top: 186, below: true },
  { name: "flips above when the bottom is too close", x: 200, headY: 240, feetY: 290, preferBelow: true, left: 150, top: 210, below: false },
  { name: "far past the top left corner", x: -500, headY: -500, feetY: -470, preferBelow: false, left: 4, top: 4, below: true },
  { name: "far past the bottom right corner", x: 900, headY: 900, feetY: 930, preferBelow: true, left: 296, top: 266, below: false },
];

for (const c of cases) {
  test(`speech bubble placement: ${c.name}`, () => {
    const place = placeCafeBubble({ head: { x: c.x, y: c.headY }, feet: { x: c.x, y: c.feetY }, bubble, canvas, preferBelow: c.preferBelow });
    assert.deepEqual(place, { left: c.left, top: c.top, below: c.below });
  });
}

test("speech bubble placement: centred on the feet when below and on the head when above", () => {
  const points = { head: { x: 120, y: 150 }, feet: { x: 260, y: 180 }, bubble, canvas };
  assert.equal(placeCafeBubble({ ...points, preferBelow: false }).left, 70);
  assert.equal(placeCafeBubble({ ...points, preferBelow: true }).left, 210);
});

test("speech bubble placement: stays inside the edges for any anchor, in a wide and a narrow canvas", () => {
  for (const room of [{ width: 1280, height: 600 }, { width: 358, height: 320 }]) {
    const size = { width: Math.min(320, room.width - 2 * BUBBLE_EDGE), height: 48 };
    for (let x = -200; x <= room.width + 200; x += 37) {
      for (let y = -200; y <= room.height + 200; y += 23) {
        for (const preferBelow of [false, true]) {
          const { left, top } = placeCafeBubble({ head: { x, y }, feet: { x, y: y + 40 }, bubble: size, canvas: room, preferBelow });
          const at = `${room.width}x${room.height}, anchor ${x},${y}`;
          assert.ok(left >= BUBBLE_EDGE && left + size.width <= room.width - BUBBLE_EDGE, `sideways: ${at}`);
          assert.ok(top >= BUBBLE_EDGE && top + size.height <= room.height - BUBBLE_EDGE, `up and down: ${at}`);
        }
      }
    }
  }
});
