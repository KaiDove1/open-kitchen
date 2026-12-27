import test from "node:test";
import assert from "node:assert/strict";
import { BUBBLE_AVOID_WEIGHT, BUBBLE_EDGE, BUBBLE_SIGN_CLEAR, BUBBLE_TOUCH, placeCafeBubble, type BubbleAvoid } from "../../lib/cafe/bubblePlace.ts";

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

const anchor = { head: { x: 200, y: 150 }, feet: { x: 200, y: 180 }, bubble, canvas, preferBelow: false };
const usual = { left: 150, top: 120, below: false };
const box = (left: number, top: number, width: number, height: number, weight = BUBBLE_AVOID_WEIGHT.sign): BubbleAvoid => ({ left, top, width, height, weight });
const signA = box(180, 130, 40, 10);
const signC = box(240, 190, 40, 10);
const covers = (place: { left: number; top: number }, b: BubbleAvoid) =>
  Math.min(place.left + bubble.width, b.left + b.width) - Math.max(place.left, b.left) > BUBBLE_TOUCH &&
  Math.min(place.top + bubble.height, b.top + b.height) - Math.max(place.top, b.top) > BUBBLE_TOUCH;

test("speech bubble keep-clear: the margin, touch and weight values", () => {
  assert.equal(BUBBLE_SIGN_CLEAR, 2);
  assert.equal(BUBBLE_TOUCH, 0.5);
  assert.deepEqual(BUBBLE_AVOID_WEIGHT, { sign: 100, wallMap: 100, robot: 10, board: 1 });
});

test("speech bubble keep-clear: no list, an empty list or a far box leave the usual place", () => {
  assert.deepEqual(placeCafeBubble(anchor), usual);
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [] }), usual);
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [box(10, 10, 20, 20)] }), usual);
});

test("speech bubble keep-clear: a sign at the usual place sends the bubble to the other side", () => {
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [signA] }), { left: 150, top: 186, below: true });
});

test("speech bubble keep-clear: a bubble that prefers to hang below goes above a sign under the feet", () => {
  assert.deepEqual(placeCafeBubble({ ...anchor, preferBelow: true, avoid: [box(180, 190, 40, 10)] }), usual);
});

test("speech bubble keep-clear: with both sides covered it takes the closest free spot", () => {
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [signA, signC] }), { left: 140, top: 186, below: true });
});

test("speech bubble keep-clear: an overlap of 0.5 px does not count, more does", () => {
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [box(180, 100, 40, 20.5)] }), usual);
  assert.notDeepEqual(placeCafeBubble({ ...anchor, avoid: [box(180, 100, 40, 20.6)] }), usual);
});

test("speech bubble keep-clear: when everything is covered alike it stays at the usual place", () => {
  assert.deepEqual(placeCafeBubble({ ...anchor, avoid: [box(0, 0, 400, 300)] }), usual);
});

test("speech bubble keep-clear: it covers the board before it covers a sign", () => {
  const board = box(0, 0, 400, 300, BUBBLE_AVOID_WEIGHT.board);
  assert.equal(covers(placeCafeBubble({ ...anchor, avoid: [board, signA] }), signA), false);
});

test("speech bubble keep-clear: with no free spot it takes the lightest overlap", () => {
  const heavy = box(0, 0, 400, 165);
  const light = box(0, 165, 400, 135, BUBBLE_AVOID_WEIGHT.board);
  const place = placeCafeBubble({ ...anchor, avoid: [heavy, light] });
  assert.ok(place.top >= 165 - BUBBLE_TOUCH, `top ${place.top}`);
});

test("speech bubble keep-clear: it never moves sideways by more than one bubble width", () => {
  const column = box(40, 0, 320, 300);
  const place = placeCafeBubble({ ...anchor, avoid: [column] });
  assert.ok(Math.abs(place.left - usual.left) <= bubble.width, `left ${place.left}`);
});

test("speech bubble keep-clear: stays inside the canvas and is never worse than the usual place", () => {
  const signs = [box(0, 0, 60, 20), box(150, 100, 60, 20), box(300, 180, 100, 20), box(60, 270, 80, 30)];
  const score = (place: { left: number; top: number }) =>
    signs.reduce((sum, b) => {
      if (!covers(place, b)) return sum;
      const across = Math.min(place.left + bubble.width, b.left + b.width) - Math.max(place.left, b.left);
      const down = Math.min(place.top + bubble.height, b.top + b.height) - Math.max(place.top, b.top);
      return sum + across * down * b.weight;
    }, 0);
  for (let x = -50; x <= 450; x += 19) {
    for (let y = -50; y <= 350; y += 13) {
      for (const preferBelow of [false, true]) {
        const request = { head: { x, y }, feet: { x, y: y + 30 }, bubble, canvas, preferBelow };
        const place = placeCafeBubble({ ...request, avoid: signs });
        const at = `anchor ${x},${y}`;
        assert.ok(place.left >= BUBBLE_EDGE && place.left + bubble.width <= canvas.width - BUBBLE_EDGE, `sideways: ${at}`);
        assert.ok(place.top >= BUBBLE_EDGE && place.top + bubble.height <= canvas.height - BUBBLE_EDGE, `up and down: ${at}`);
        assert.ok(score(place) <= score(placeCafeBubble(request)), `worse than usual: ${at}`);
      }
    }
  }
});
