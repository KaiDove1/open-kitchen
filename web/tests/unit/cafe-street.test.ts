import test from "node:test";
import assert from "node:assert/strict";
import { BUILDING_SCALE, TOOL_BUILDING_SITES, TOOL_STREET, WP_OUTSIDE, FLOOR, DOOR, TELEPHONE_POLE, TELEPHONE_POLE_HALF } from "../../lib/cafe/layout.ts";
import { BUILDING_VISITORS, CAFE_BUILDING_IDS, CAFE_DOCK, TOOL_BUILDINGS, cafeBuildingDock, cafeBuildingStand } from "../../lib/contracts/cafe.ts";
import type { CafeBuildingId, CafeRole } from "../../lib/contracts/cafe.ts";
import { legLength, legPath } from "../../lib/cafe/tripRoute.ts";
import { LINE_CAMERA, PIXEL_CAMERA } from "../../lib/cafe/cameraFrame.ts";
import { cafeBuildingAccent } from "../../lib/theme.ts";
import { LINE_STYLE } from "../../lib/cafe/lineStyle.ts";
import { loadRoomBlocks } from "../helpers/roomBlocks.ts";

const DOOR_WALK_LIMIT = 10;
const FAR_BUILDING: CafeBuildingId = "phone";
const FAR_BUILDING_WALK_LIMIT = 14;
const ids = Object.keys(TOOL_BUILDING_SITES) as CafeBuildingId[];
const visitorsOf = (id: CafeBuildingId) => BUILDING_VISITORS[id] ?? [];
const dockPoints = ids.flatMap((id) => Object.entries(TOOL_BUILDING_SITES[id].docks ?? {}).map(([role, at]) => ({ id, role: role as CafeRole, at: at! })));

function turnedFootprint(id: CafeBuildingId) {
  const site = TOOL_BUILDING_SITES[id];
  const [w, d] = site.footprint;
  const c = Math.abs(Math.cos(site.facing));
  const s = Math.abs(Math.sin(site.facing));
  const halfX = (w * s + d * c) / 2;
  const halfZ = (w * c + d * s) / 2;
  return { x0: site.at[0] - halfX, x1: site.at[0] + halfX, z0: site.at[2] - halfZ, z1: site.at[2] + halfZ };
}

function drawnFootprint(id: CafeBuildingId) {
  const f = turnedFootprint(id);
  const site = TOOL_BUILDING_SITES[id];
  return { z0: site.at[2] - (site.at[2] - f.z0) * BUILDING_SCALE, z1: site.at[2] + (f.z1 - site.at[2]) * BUILDING_SCALE };
}

test("street: every site faces +x and its turned footprint lies at x <= -11.2", () => {
  for (const id of ids) {
    assert.ok(Math.abs(TOOL_BUILDING_SITES[id].facing - Math.PI / 2) < 1e-9, id);
    assert.ok(turnedFootprint(id).x1 <= TOOL_STREET.frontX + 1e-9, id);
  }
});

test("street: footprints do not overlap and the drawn (scaled) buildings are at least 0.9 m apart along z", () => {
  const boxes = ids.map((id) => ({ id, ...drawnFootprint(id) })).sort((a, b) => a.z0 - b.z0);
  for (let i = 1; i < boxes.length; i++) {
    assert.ok(boxes[i].z0 - boxes[i - 1].z1 >= 0.9 - 1e-9, `${boxes[i - 1].id} and ${boxes[i].id}`);
  }
});

test("street: the nine docks are at x -10.6, on the far sidewalk, outside every footprint, 0.8 m apart", () => {
  assert.ok(dockPoints.length >= 9);
  for (const id of ids) for (const role of visitorsOf(id)) assert.ok(TOOL_BUILDING_SITES[id].docks?.[role], `${role} has a dock at ${id}`);
  for (const d of dockPoints) {
    assert.equal(d.at[0], -10.6);
    assert.ok(d.at[0] >= TOOL_STREET.farWalk.x0 && d.at[0] <= TOOL_STREET.farWalk.x1);
    assert.ok(d.at[2] >= TOOL_STREET.farWalk.z0 && d.at[2] <= TOOL_STREET.farWalk.z1);
    for (const id of ids) {
      const f = turnedFootprint(id);
      const inside = d.at[0] > f.x0 && d.at[0] < f.x1 && d.at[2] > f.z0 && d.at[2] < f.z1;
      assert.ok(!inside, `${d.role} at ${d.id} inside ${id}`);
    }
  }
  for (let i = 0; i < dockPoints.length; i++) {
    for (let j = i + 1; j < dockPoints.length; j++) {
      const gap = Math.hypot(dockPoints[i].at[0] - dockPoints[j].at[0], dockPoints[i].at[2] - dockPoints[j].at[2]);
      assert.ok(gap >= CAFE_DOCK.minSpacingMetres - 1e-9, `${dockPoints[i].role}@${dockPoints[i].id} and ${dockPoints[j].role}@${dockPoints[j].id}: ${gap}`);
    }
  }
});

test("street: inside each building the visitors stand in descending z, and a dock sits in front of its own building", () => {
  for (const id of ids) {
    const zs = visitorsOf(id).map((role) => cafeBuildingDock(TOOL_BUILDING_SITES[id], role)[2]);
    for (let i = 1; i < zs.length; i++) assert.ok(zs[i] < zs[i - 1], id);
    const f = turnedFootprint(id);
    for (const z of zs) assert.ok(z >= f.z0 - 0.6 && z <= f.z1 + 0.6, `${id} dock z ${z}`);
  }
});

test("street: every path starts at the door and no later point is further east than x -6.3", () => {
  for (const id of ids) {
    const path = TOOL_BUILDING_SITES[id].path;
    assert.deepEqual([path[0][0], path[0][2]], [WP_OUTSIDE[0], WP_OUTSIDE[2]]);
    for (const p of path.slice(1)) assert.ok(p[0] <= -6.3, `${id} ${p}`);
  }
});

test("street: every sign is at least 1.8 m up and at or in front of its building's front", () => {
  for (const id of ids) {
    const site = TOOL_BUILDING_SITES[id];
    assert.ok(site.sign[1] >= CAFE_DOCK.minSignHeight, id);
    assert.ok(site.sign[0] >= turnedFootprint(id).x1 - 0.8 && site.sign[0] <= TOOL_STREET.frontX + 0.25, `${id} ${site.sign[0]}`);
  }
});

test("street: a role with no dock uses the last path point", () => {
  const site = TOOL_BUILDING_SITES.weather;
  assert.deepEqual(cafeBuildingDock(site, "checker"), cafeBuildingStand(site));
});

test("street: the walk from the door to any dock is at most 10 m (14 m to the far phone booth), and the point before it is on the walk line at the dock's z", () => {
  for (const d of dockPoints.filter((p) => visitorsOf(p.id).includes(p.role))) {
    const out = legPath(d.role, "seat", d.id);
    const fromDoor = legPath(d.role, "seat", d.id).slice(out.findIndex((p) => p.x === WP_OUTSIDE[0] && p.z === WP_OUTSIDE[2]));
    let length = 0;
    for (let i = 1; i < fromDoor.length; i++) length += Math.hypot(fromDoor[i].x - fromDoor[i - 1].x, fromDoor[i].z - fromDoor[i - 1].z);
    assert.ok(length <= (d.id === FAR_BUILDING ? FAR_BUILDING_WALK_LIMIT : DOOR_WALK_LIMIT), `${d.role} at ${d.id}: ${length}`);
    assert.ok(legLength(d.role, "seat", d.id) > length);
    const before = out.at(-2)!;
    assert.equal(before.x, TOOL_STREET.walkX);
    assert.ok(Math.abs(before.z - d.at[2]) < 1e-9);
    assert.equal(out.at(-1)!.x, d.at[0]);
  }
});

test("street: a building-to-building leg never comes within 0.8 m of the door plane", () => {
  const doorPlaneX = -FLOOR.width / 2;
  for (const a of ids) {
    for (const b of ids) {
      if (a === b) continue;
      for (const role of visitorsOf(a)) {
        for (const p of legPath(role, a, b)) assert.ok(Math.abs(p.x - doorPlaneX) >= 0.8, `${role} ${a}->${b} at ${p.x}`);
      }
    }
  }
  assert.ok(DOOR.z > TOOL_STREET.z0 && DOOR.z < TOOL_STREET.z1);
});

function crossingHeight(from: readonly [number, number, number], towards: readonly [number, number, number]) {
  const t = (-FLOOR.width / 2 - from[0]) / (towards[0] - from[0]);
  return { y: from[1] + t * (towards[1] - from[1]), z: from[2] + t * (towards[2] - from[2]) };
}

test("sight lines: from every dock both default cameras clear the left wall or miss the room", () => {
  const wallTop = 2.86;
  const roomZ = FLOOR.depth / 2;
  for (const d of dockPoints) {
    const feet: [number, number, number] = [d.at[0], 0, d.at[2]];
    const pixel = crossingHeight(feet, PIXEL_CAMERA.position);
    const lineCam = crossingHeight(feet, [feet[0] + LINE_CAMERA.offset[0], feet[1] + LINE_CAMERA.offset[1], feet[2] + LINE_CAMERA.offset[2]]);
    for (const [name, hit] of [["pixel", pixel], ["line", lineCam]] as const) {
      const clear = hit.y > wallTop || hit.z < -3.65 || hit.z > roomZ;
      assert.ok(clear, `${name} camera: ${d.role}@${d.id} crosses at y ${hit.y.toFixed(2)} z ${hit.z.toFixed(2)}`);
    }
  }
});

test("street: nothing taller than 0.3 m stands on the west road or the front sidewalk", async () => {
  const { tools, backdrop } = await loadRoomBlocks();
  const road = TOOL_STREET.road;
  const overhang = 0.1;
  const bad: string[] = [];
  for (const [name, list] of [["tools", tools], ["backdrop", backdrop]] as const) {
    for (const b of list) {
      const top = b.at[1] + b.size[1] / 2;
      if (top <= 0.3 || b.glass && b.at[1] - b.size[1] / 2 > 0.3) continue;
      if (Math.abs(b.at[0] - TELEPHONE_POLE.x) <= TELEPHONE_POLE_HALF.x && Math.abs(b.at[2] - TELEPHONE_POLE.z) <= TELEPHONE_POLE_HALF.z) continue;
      const c = Math.abs(Math.cos(b.turn));
      const s = Math.abs(Math.sin(b.turn));
      const hx = (b.size[0] * c + b.size[2] * s) / 2;
      const hz = (b.size[0] * s + b.size[2] * c) / 2;
      const onRoad = b.at[0] + hx > road.x0 + overhang && b.at[0] - hx < road.x1 - overhang && b.at[2] + hz > TOOL_STREET.z0 && b.at[2] - hz < TOOL_STREET.z1;
      const onFront = b.at[2] - hz < TOOL_STREET.frontWalk.z1 && b.at[2] + hz > TOOL_STREET.frontWalk.z0 && b.at[0] + hx > road.x1 && b.at[0] - hx < TOOL_STREET.frontWalk.x1 && b.at[2] - hz > TOOL_STREET.frontWalk.z0 - 0.0001;
      if (onRoad || onFront) bad.push(`${name} ${b.colour} at ${b.at.map((v) => v.toFixed(2))} top ${top.toFixed(2)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("street: the four buildings carry accent tags on their blocks", async () => {
  const { tools } = await loadRoomBlocks();
  for (const id of ids) assert.ok(tools.filter((b) => b.accent === id).length >= 3, id);
});

test("phone: a fifth building for the manager, with one dock at its slot, standing clear of every other dock", () => {
  assert.equal(CAFE_BUILDING_IDS.length, 5);
  assert.deepEqual(BUILDING_VISITORS.phone, ["manager"]);
  assert.equal(TOOL_BUILDINGS.telegram, "phone");
  const site = TOOL_BUILDING_SITES.phone;
  assert.ok(Math.abs(site.facing - Math.PI / 2) < 1e-9);
  const f = turnedFootprint("phone");
  assert.ok(f.x1 <= TOOL_STREET.frontX + 1e-9);
  assert.ok(f.z1 <= TOOL_STREET.farWalk.z1);
  assert.ok(drawnFootprint("phone").z0 - drawnFootprint("calendar").z1 >= 0.9 - 1e-9);
  assert.deepEqual(Object.keys(site.docks ?? {}), ["manager"]);
  assert.ok(site.height <= 3.1);
  assert.ok(site.sign[1] >= CAFE_DOCK.minSignHeight);
  assert.ok(site.sign[0] <= TOOL_STREET.frontX + 0.25);
  const stand = cafeBuildingStand(site);
  assert.equal(stand[0], TOOL_STREET.dockX);
  assert.ok(stand[0] >= TOOL_STREET.farWalk.x0 && stand[0] <= TOOL_STREET.farWalk.x1);
  assert.ok(stand[2] >= TOOL_STREET.z0 && stand[2] <= TOOL_STREET.z1);
  for (const id of ids) {
    const box = turnedFootprint(id);
    assert.ok(!(stand[0] > box.x0 && stand[0] < box.x1 && stand[2] > box.z0 && stand[2] < box.z1), id);
  }
  for (const d of dockPoints.filter((p) => p.id !== "phone")) assert.ok(Math.hypot(d.at[0] - stand[0], d.at[2] - stand[2]) >= 0.8 - 1e-9, `${d.role}@${d.id}`);
  assert.deepEqual(cafeBuildingDock(site, "manager"), stand);
  for (const role of ["analyst", "scout_1", "checker"] as const) assert.deepEqual(cafeBuildingDock(site, role), stand);
  assert.ok(stand[2] > drawnFootprint("calendar").z1);
});

test("phone: the accent is at least 30 degrees of hue from the working accent and the night accent", () => {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  };
  const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  for (const id of CAFE_BUILDING_IDS) {
    assert.ok(gap(hue(cafeBuildingAccent[id]), hue(LINE_STYLE.accent)) >= 30, id);
    assert.ok(gap(hue(cafeBuildingAccent[id]), hue(LINE_STYLE.night.accent)) >= 30, id);
  }
});

test("phone: no tall backdrop block blocks the line camera's view of the stand", async () => {
  const { backdrop } = await loadRoomBlocks();
  const stand = cafeBuildingStand(TOOL_BUILDING_SITES.phone);
  const hits = backdrop.filter((b) => {
    if (b.size[1] <= 1 || b.at[1] - b.size[1] / 2 > 3) return false;
    for (let t = 0; t <= 1; t += 0.02) {
      const x = -10 + t * 4.5;
      const k = (x - stand[0]) / LINE_CAMERA.offset[0];
      const y = 0.3 + k * LINE_CAMERA.offset[1];
      const z = stand[2] + k * LINE_CAMERA.offset[2];
      if (Math.abs(x - b.at[0]) < b.size[0] / 2 && Math.abs(z - b.at[2]) < b.size[2] / 2 && y > b.at[1] - b.size[1] / 2 && y < b.at[1] + b.size[1] / 2) return true;
    }
    return false;
  });
  assert.deepEqual(hits.map((b) => `${b.colour} ${b.at}`), []);
});
