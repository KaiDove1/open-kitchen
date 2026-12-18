import test from "node:test";
import assert from "node:assert/strict";
import { doorOpenness } from "../../lib/cafe/cafeTimeline.ts";
import { DESKS, DOOR, FLOOR, MANAGER, WP_DOOR, WP_OUTSIDE } from "../../lib/cafe/layout.ts";
import { pathLength } from "../../lib/cafe/walk.ts";
import { CAFE_DOOR } from "../../lib/contracts/cafe.ts";
import type { CafeWalk } from "../../lib/contracts/cafe.ts";

// Step 12 follow-up: the door animation rule (doorOpenness). Pure maths on demo layout data.
const SPAN = 100_000; // a long walk, so 1 ms is a tiny fraction of a metre
const ROUTES = [{ role: "manager", seat: MANAGER.stand, route: MANAGER.route }, ...DESKS.map((d) => ({ role: d.role as string, seat: d.seat, route: d.route }))];
const info = (role: string) => {
  const r = ROUTES.find((x) => x.role === role)!;
  const path = [r.seat, ...r.route].map(([x, , z]) => ({ x, z }));
  return { L: pathLength(path), doorAt: pathLength(path.slice(0, -1)) + (WP_DOOR[0] + FLOOR.width / 2) };
};
const out = (): CafeWalk => ({ direction: "out", startMs: 0, endMs: SPAN });
const inn = (): CafeWalk => ({ direction: "in", startMs: 0, endMs: SPAN });
// the time at which an "out" walker is `metres` along the route
const outAt = (role: string, metres: number) => (metres / info(role).L) * SPAN;
// the time at which an "in" walker is `metres` along the route (progress = 1 - raw)
const inAt = (role: string, metres: number) => (1 - metres / info(role).L) * SPAN;
const ROLE = "manager";
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test("a null walk, a jump walk, p = 0, p = 1, no characters and an unknown role all give 0", () => {
  assert.equal(doorOpenness([{ role: ROLE, walk: null }], 5), 0);
  assert.equal(doorOpenness([], 5), 0);
  const jump: CafeWalk = { direction: "out", startMs: 1000, endMs: 1000 };
  for (const t of [0, 999, 1000, 1001, 5000]) assert.equal(doorOpenness([{ role: ROLE, walk: jump }], t), 0);
  const jumpIn: CafeWalk = { direction: "in", startMs: 1000, endMs: 1000 };
  for (const t of [0, 1000, 5000]) assert.equal(doorOpenness([{ role: ROLE, walk: jumpIn }], t), 0);
  assert.equal(doorOpenness([{ role: ROLE, walk: out() }], 0), 0);
  assert.equal(doorOpenness([{ role: ROLE, walk: out() }], SPAN), 0);
  assert.equal(doorOpenness([{ role: ROLE, walk: inn() }], 0), 0);
  assert.equal(doorOpenness([{ role: ROLE, walk: inn() }], SPAN), 0);
  assert.equal(doorOpenness([{ role: "nobody" as never, walk: out() }], SPAN / 2), 0);
});

test("it is 1 at the door plane for an out walk and for an in walk, for every role", () => {
  for (const r of ROUTES) {
    const d = info(r.role).doorAt;
    assert.equal(doorOpenness([{ role: r.role as never, walk: out() }], outAt(r.role, d)), 1, r.role);
    assert.equal(doorOpenness([{ role: r.role as never, walk: inn() }], inAt(r.role, d)), 1, r.role);
  }
});

test("it is 1 within 0.3 m, between 0 and 1 inside the ease band, 0 from 0.8 m on", () => {
  const { doorAt } = info(ROLE);
  const v = (m: number, w = out(), at = outAt) => doorOpenness([{ role: ROLE, walk: w }], at(ROLE, m));
  for (const sign of [-1, 1]) {
    near(v(doorAt + sign * 0.3 * 0.999), 1, 1e-3);
    assert.ok(v(doorAt + sign * 0.31) < 1);
    const mid = v(doorAt + sign * 0.55);
    assert.ok(mid > 0 && mid < 1, `mid ${mid}`);
    near(mid, 0.5, 1e-6); // smoothstep midpoint
    assert.ok(v(doorAt + sign * 0.79) > 0);
    // d = 0.8 is beyond the end of the walk on the outside side only if it passes L; compare with a small epsilon
    if (doorAt + sign * 0.8 > 0 && doorAt + sign * 0.8 < info(ROLE).L) assert.ok(v(doorAt + sign * 0.8) < 1e-9);
    if (doorAt + sign * 0.81 > 0 && doorAt + sign * 0.81 < info(ROLE).L) assert.equal(v(doorAt + sign * 0.81), 0);
  }
  // it falls steadily moving away from the door
  let last = 1;
  for (let m = 0.3; m <= 0.8; m += 0.05) {
    const x = v(doorAt - m);
    assert.ok(x <= last + 1e-12);
    last = x;
  }
  // the in walk gives the same values at the same distance
  near(v(doorAt + 0.55, inn(), inAt), 0.5, 1e-6);
});

test("with several walkers the largest value wins", () => {
  const a = { role: ROLE as never, walk: out() };
  const { doorAt } = info(ROLE);
  const other = DESKS[0].role as string;
  const b = { role: other as never, walk: out() };
  // at the time A is at the door, B is somewhere else (use a time where B is far from its door)
  const t = outAt(ROLE, doorAt);
  const va = doorOpenness([a], t);
  const vb = doorOpenness([b], t);
  assert.equal(va, 1);
  assert.equal(doorOpenness([a, b], t), Math.max(va, vb));
  assert.equal(doorOpenness([b, a], t), Math.max(va, vb));
  const t2 = outAt(ROLE, doorAt - 0.55);
  assert.equal(doorOpenness([a, b], t2), Math.max(doorOpenness([a], t2), doorOpenness([b], t2)));
});

test("it is pure: the same t gives the same value, in any order", () => {
  const ch = [{ role: ROLE as never, walk: out() }];
  const t = outAt(ROLE, info(ROLE).doorAt - 0.5);
  const first = doorOpenness(ch, t);
  doorOpenness(ch, 1); doorOpenness(ch, SPAN - 1);
  assert.equal(doorOpenness(ch, t), first);
  assert.equal(doorOpenness(ch, t, false), first);
});

test("reducedMotion gives only 0 or 1", () => {
  const ch = [{ role: ROLE as never, walk: out() }];
  const seen = new Set<number>();
  for (let t = 0; t <= SPAN; t += 37) seen.add(doorOpenness(ch, t, true));
  assert.deepEqual([...seen].sort(), [0, 1]);
  // matches "above 0" of the normal value
  for (let t = 0; t <= SPAN; t += 211) assert.equal(doorOpenness(ch, t, true), doorOpenness(ch, t) > 0 ? 1 : 0);
});

test("every route's last leg runs straight along -x at DOOR.z", () => {
  for (const r of ROUTES) {
    const last = r.route[r.route.length - 1];
    const prev = r.route[r.route.length - 2];
    assert.deepEqual(last, WP_OUTSIDE, r.role);
    assert.deepEqual(prev, WP_DOOR, r.role);
    assert.equal(last[2], DOOR.z, r.role);
    assert.equal(prev[2], DOOR.z, r.role);
    assert.ok(last[0] < prev[0], r.role);
  }
});

test("fullOpenMetres + easeMetres <= 0.8 (shut before an outgoing walker is hidden)", () => {
  assert.ok(CAFE_DOOR.fullOpenMetres + CAFE_DOOR.easeMetres <= 0.8 + 1e-12);
});
