import test from "node:test";
import assert from "node:assert/strict";
import { COUNTER, DESKS, FLOOR, MANAGER, MATCHA_STATION, type Vec3 } from "../../lib/cafe/layout.ts";

type Rect = { x0: number; x1: number; z0: number; z1: number };

const BODY_RADIUS = 0.35;
const cart: Rect = {
  x0: MATCHA_STATION.at[0] - MATCHA_STATION.width / 2,
  x1: MATCHA_STATION.at[0] + MATCHA_STATION.width / 2,
  z0: MATCHA_STATION.at[2] - MATCHA_STATION.depth / 2,
  z1: MATCHA_STATION.at[2] + MATCHA_STATION.depth / 2,
};

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
const grow = (r: Rect, by: number): Rect => ({ x0: r.x0 - by, x1: r.x1 + by, z0: r.z0 - by, z1: r.z1 + by });

function segmentHitsRect(a: Vec3, b: Vec3, r: Rect) {
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const x = a[0] + (b[0] - a[0]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true;
  }
  return false;
}

function pathHitsRect(points: Vec3[], r: Rect) {
  return points.slice(1).some((p, i) => segmentHitsRect(points[i], p, r));
}

test("matcha cart: stands inside the room, on the floor", () => {
  assert.ok(cart.x0 >= -FLOOR.width / 2);
  assert.ok(cart.z0 >= -FLOOR.depth / 2);
  assert.equal(MATCHA_STATION.at[1], 0);
});

test("matcha cart: does not overlap the manager's spot", () => {
  const manager = grow({ x0: MANAGER.stand[0], x1: MANAGER.stand[0], z0: MANAGER.stand[2], z1: MANAGER.stand[2] }, BODY_RADIUS);
  assert.equal(overlaps(cart, manager), false);
});

test("matcha cart: no walk path crosses it, and walkers keep a body's width of room", () => {
  const paths: [string, Vec3[]][] = [
    ["manager", [MANAGER.stand, ...MANAGER.route]],
    ...DESKS.map((d): [string, Vec3[]] => [d.role, [d.seat, ...d.route]]),
  ];
  for (const [role, points] of paths) {
    assert.equal(pathHitsRect(points, cart), false, `${role} walks through the cart`);
    assert.equal(pathHitsRect(points, grow(cart, BODY_RADIUS * 0.5)), false, `${role} brushes the cart`);
  }
});

test("matcha cart: does not overlap the counter arms or the pastry case", () => {
  const { longArm, shortArm, pastryCase } = COUNTER;
  const rects: [string, Rect][] = [
    ["long arm", { x0: longArm.x - longArm.depth / 2, x1: longArm.x + longArm.depth / 2, z0: longArm.z0, z1: longArm.z1 }],
    ["short arm", { x0: shortArm.x0, x1: shortArm.x1, z0: shortArm.z - shortArm.depth / 2, z1: shortArm.z + shortArm.depth / 2 }],
    ["pastry case", { x0: pastryCase.x0, x1: pastryCase.x1, z0: pastryCase.z - pastryCase.depth / 2, z1: pastryCase.z + pastryCase.depth / 2 }],
  ];
  for (const [name, rect] of rects) assert.equal(overlaps(cart, rect), false, `cart overlaps the ${name}`);
});
