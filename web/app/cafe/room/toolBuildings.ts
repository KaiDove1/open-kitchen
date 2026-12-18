import { TOOL_BUILDING_SITES, TOOL_STREET } from "@/lib/cafe/layout";
import { BUILDING_VISITORS, cafeBuildingStand, type CafeBuildingId } from "@/lib/contracts/cafe";
import { Pen, placeScaled, type Block, type Vec3 } from "./block";
import type { ColourName } from "./colours";

const BUILDING_SCALE = 1.35;

const SIGN_BOARD: [number, number, number] = [0.9, 0.34, 0.06];

function signBoard(b: Pen, id: CafeBuildingId, y: number, z: number, roofTop: number) {
  const bottom = y - (SIGN_BOARD[1] + 0.1) / 2;
  if (bottom - roofTop > 0.02) {
    for (const x of [-0.36, 0.36]) b.box([x, (roofTop + bottom) / 2, z], [0.06, bottom - roofTop, 0.06], "dark");
  }
  b.accented(id).box([0, y, z], [SIGN_BOARD[0] + 0.1, SIGN_BOARD[1] + 0.1, SIGN_BOARD[2]], "dark");
  b.box([0, y, z + 0.03], SIGN_BOARD, "white");
}

function door(b: Pen, id: CafeBuildingId, z: number, width = 0.5, height = 1.1) {
  b.accented(id).box([0, height / 2, z], [width + 0.1, height + 0.05, 0.04], "dark");
  b.glassBox([0, height / 2, z + 0.02], [width, height, 0.03]);
}

function squareMark(b: Pen, y: number) {
  const z = 0.67;
  const half = 0.3;
  const bar = 0.06;
  const run = half * 2 - bar * 2;
  b.box([0, y + half, z], [run, bar, 0.03], "white");
  b.box([0, y - half, z], [run, bar, 0.03], "white");
  b.box([-half, y, z], [bar, run, 0.03], "white");
  b.box([half, y, z], [bar, run, 0.03], "white");
  b.box([0, y, z], [0.24, 0.24, 0.03], "white");
}

function square(b: Pen) {
  b.box([0, 0.85, 0], [1.6, 1.7, 1.3], "dark");
  b.accented("square").box([0, 1.74, 0], [1.76, 0.1, 1.46], "white");
  b.box([0, 0.04, 0.6], [1.7, 0.08, 0.5], "steelLight");
  door(b, "square", 0.66, 0.46, 0.95);
  for (const x of [-0.55, 0.55]) {
    b.box([x, 0.55, 0.66], [0.4, 0.7, 0.04], "white");
    b.glassBox([x, 0.55, 0.68], [0.34, 0.64, 0.03]);
  }
  squareMark(b, 1.37);
  b.box([-0.62, 0.35, 0.82], [0.2, 0.7, 0.24], "dark");
  b.box([-0.62, 0.72, 0.82], [0.14, 0.04, 0.16], "screen");
  signBoard(b, "square", 1.95, 0.7, 1.79);
}

function globe(b: Pen, y: number) {
  const radius = 0.42;
  for (let i = 0; i < 8; i++) {
    const h = -0.35 + i * 0.1;
    b.cyl([0, y + h, 0], [2 * Math.sqrt(radius * radius - h * h), 0.1, 2 * Math.sqrt(radius * radius - h * h)], "teal");
  }
  b.cyl([0, y, 0], [radius * 2 + 0.05, 0.03, radius * 2 + 0.05], "white");
  b.cyl([0, y + 0.22, 0], [radius * 2 - 0.2, 0.025, radius * 2 - 0.2], "white");
  b.cyl([0, y - 0.22, 0], [radius * 2 - 0.2, 0.025, radius * 2 - 0.2], "white");
  b.box([0, y, 0], [0.03, radius * 2 + 0.04, radius * 2 - 0.1], "white");
  b.box([-0.12, y + 0.08, 0.34], [0.22, 0.16, 0.06], "green");
  b.box([0.14, y - 0.1, 0.33], [0.16, 0.2, 0.06], "green");
  b.cyl([0, y - 0.5, 0], [0.12, 0.2, 0.12], "dark");
}

function dish(b: Pen, x: number, z: number) {
  b.cyl([x, 1.6, z], [0.06, 0.34, 0.06], "steel");
  b.box([x, 1.82, z + 0.05], [0.5, 0.06, 0.5], "white", -0.9, 0);
  b.box([x, 1.98, z + 0.2], [0.04, 0.04, 0.2], "steel", -0.9, 0);
  for (let i = 1; i <= 3; i++) {
    b.box([x, 1.98 + i * 0.1, z + 0.2 + i * 0.1], [0.12 + i * 0.1, 0.025, 0.025], "teal", -0.9, 0);
  }
}

function web(b: Pen) {
  b.box([0, 0.7, 0], [1.9, 1.4, 1.4], "navy");
  b.box([0, 0.05, 0.4], [1.9, 0.1, 1.2], "kerb");
  b.accented("web").box([0, 1.43, 0], [2.0, 0.06, 1.5], "white");
  b.box([0, 1.3, 0.71], [1.72, 0.12, 0.03], "white");
  [-0.75, -0.65, -0.55].forEach((x, i) => b.box([x, 1.3, 0.73], [0.06, 0.06, 0.02], (["red", "amber", "green"] as const)[i]));
  b.box([0.2, 1.3, 0.73], [0.9, 0.07, 0.02], "labGrey");
  door(b, "web", 0.72, 0.5, 1.15);
  for (const x of [-0.7, 0.7]) {
    b.box([x, 0.75, 0.71], [0.5, 0.6, 0.04], "dark");
    b.box([x, 0.75, 0.74], [0.42, 0.52, 0.02], "labLine");
    [0.93, 0.83, 0.73, 0.63].forEach((y, i) => b.box([x - 0.03 * (i % 2), y, 0.755], [0.3 - 0.06 * (i % 2), 0.04, 0.02], "teal"));
  }
  b.box([0.82, 0.4, 0.95], [0.3, 0.14, 0.2], "paper");
  b.box([0.82, 0.54, 0.95], [0.26, 0.14, 0.18], "red");
  globe(b, 2.0);
  dish(b, 0.72, -0.3);
  signBoard(b, "web", 1.8, 0.75, 1.46);
}

function weatherSymbol(b: Pen) {
  const sx = 0.18;
  const sy = 2.05;
  b.box([sx, sy, 0], [0.46, 0.3, 0.06], "glow");
  b.box([sx, sy, 0], [0.3, 0.46, 0.06], "glow");
  b.box([sx, sy, 0], [0.4, 0.4, 0.06], "glow");
  for (const [dx, dy] of [[0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33], [0.24, 0.24], [-0.24, 0.24], [0.24, -0.24], [-0.24, -0.24]]) {
    b.box([sx + dx, sy + dy, 0], [0.08, 0.08, 0.05], "amber");
  }
  b.box([-0.02, 1.77, 0.06], [0.62, 0.16, 0.08], "white");
  b.box([-0.12, 1.91, 0.06], [0.34, 0.2, 0.08], "white");
  b.box([0.12, 1.89, 0.06], [0.26, 0.18, 0.08], "white");
  b.box([-0.02, 1.68, 0.06], [0.62, 0.03, 0.08], "labGrey");
  for (const x of [-0.18, 0.18]) b.box([x, 1.24, 0], [0.06, 0.6, 0.06], "dark");
}

function weather(b: Pen) {
  b.box([0, 0.45, 0], [1.0, 0.9, 1.0], "teal");
  b.accented("weather").box([0, 0.94, 0], [1.1, 0.08, 1.1], "white");
  door(b, "weather", 0.52, 0.4, 0.8);
  b.box([0.3, 0.6, 0.52], [0.26, 0.26, 0.04], "dark");
  b.glassBox([0.3, 0.6, 0.54], [0.2, 0.2, 0.03]);
  b.box([0, 0.12, 0.62], [1.1, 0.04, 0.3], "kerb");
  weatherSymbol(b);
  b.cyl([-0.42, 1.64, -0.3], [0.04, 1.4, 0.04], "dark");
  b.box([-0.38, 2.38, -0.3], [0.44, 0.05, 0.05], "dark");
  b.box([-0.54, 2.4, -0.3], [0.12, 0.12, 0.04], "red");
  b.box([-0.2, 2.38, -0.3], [0.12, 0.04, 0.04], "dark");
  b.cyl([0.38, 1.1, -0.3], [0.05, 0.3, 0.05], "steel");
  b.box([0.38, 1.3, -0.25], [0.3, 0.05, 0.3], "white", -0.7, 0);
  b.box([-0.45, 1.15, 0.0], [0.1, 0.14, 0.1], "orange");
  signBoard(b, "weather", 1.8, 0.55, 0.98);
}

function clockFace(b: Pen, y: number) {
  b.box([0, y, 0.42], [0.66, 0.66, 0.04], "dark");
  b.box([0, y, 0.44], [0.58, 0.58, 0.03], "white");
  for (const [dx, dy] of [[0, 0.24], [0.24, 0], [0, -0.24], [-0.24, 0]]) b.box([dx, y + dy, 0.46], [0.05, 0.08, 0.02], "dark");
  b.box([0, y + 0.1, 0.47], [0.04, 0.22, 0.02], "dark");
  b.box([0.08, y, 0.48], [0.18, 0.04, 0.02], "dark");
  b.box([0, y, 0.49], [0.07, 0.07, 0.02], "red");
}

function calendarPage(b: Pen, x: number) {
  b.box([x, 0.52, 0.62], [0.52, 0.64, 0.03], "dark");
  b.box([x, 0.5, 0.64], [0.46, 0.56, 0.03], "white");
  b.box([x, 0.72, 0.66], [0.46, 0.12, 0.03], "red");
  for (const dx of [-0.14, 0.14]) b.box([x + dx, 0.8, 0.68], [0.04, 0.08, 0.04], "dark");
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const today = r === 1 && c === 1;
      b.box([x + (c - 1) * 0.13, 0.57 - r * 0.12, 0.665], [0.08, 0.07, 0.02], today ? "red" : "dark");
    }
  }
  b.box([x + 0.2, 0.2, 0.66], [0.12, 0.1, 0.03], "labGrey", 0, 0.5);
}

function calendar(b: Pen) {
  b.box([0, 0.5, 0], [1.3, 1.0, 1.2], "navy");
  b.accented("calendar").box([0, 1.02, 0], [1.4, 0.08, 1.3], "white");
  door(b.at(-0.33, 0, 0), "calendar", 0.62, 0.4, 0.85);
  calendarPage(b, 0.38);
  b.box([0, 1.8, 0], [0.8, 1.5, 0.8], "cream");
  b.box([0, 2.56, 0], [0.92, 0.1, 0.92], "white");
  b.box([0, 2.7, 0], [0.7, 0.18, 0.7], "copper");
  b.box([0, 2.86, 0], [0.4, 0.14, 0.4], "copper");
  b.cyl([0, 3.0, 0], [0.04, 0.2, 0.04], "dark");
  clockFace(b, 2.05);
  signBoard(b, "calendar", 1.4, 0.65, 1.06);
}

const PHONE_AT = { x: -11.8, z: -4.5 };

function phone(b: Pen) {
  const k = BUILDING_SCALE;
  const a = b.accented("phone");
  const at = (wx: number, y: number, wz: number): Vec3 => [-(wz - PHONE_AT.z) / k, y / k, (wx - PHONE_AT.x) / k];
  const box = (pen: Pen, wx: number, y: number, wz: number, sx: number, sy: number, sz: number, colour: ColourName, tilt = 0, roll = 0) =>
    pen.box(at(wx, y, wz), [sz / k, sy / k, sx / k], colour, tilt, roll);
  const cyl = (pen: Pen, wx: number, y: number, wz: number, d: number, h: number, colour: ColourName) =>
    pen.cyl(at(wx, y, wz), [d / k, h / k, d / k], colour);
  const glass = (wx: number, y: number, wz: number, sx: number, sy: number, sz: number) =>
    b.glassBox(at(wx, y, wz), [sz / k, sy / k, sx / k]);

  const poleX = -11.4;
  const poleZ = -5.0;
  box(b, poleX, 0.07, poleZ, 0.36, 0.14, 0.36, "steelLight");
  cyl(b, poleX, 0.9, poleZ, 0.22, 1.5, "steel");
  cyl(b, poleX, 2.25, poleZ, 0.14, 1.3, "steelLight");
  cyl(b, poleX, 2.95, poleZ, 0.05, 0.1, "steel");
  cyl(a, poleX, 1.2, poleZ, 0.3, 0.12, "signal");
  cyl(a, poleX, 2.2, poleZ, 0.2, 0.12, "signal");
  box(b, poleX, 2.7, poleZ, 0.08, 0.08, 0.6, "dark");
  for (const dz of [-0.26, 0, 0.26]) box(a, poleX, 2.79, poleZ + dz, 0.08, 0.1, 0.08, "signal");
  box(a, poleX + 0.05, 2.97, poleZ, 0.42, 0.03, 0.42, "signal", 0.45);
  box(a, poleX + 0.18, 3.05, poleZ, 0.06, 0.06, 0.06, "signal");

  const roofCorner = { x: -12.0, z: -3.35 };
  const cableHeights = [2.7, 2.64, 2.58, 2.52, 2.4];
  for (const startZ of [-5.3, -4.7]) {
    const point = (i: number) => {
      const t = i / (cableHeights.length - 1);
      return { x: poleX + (roofCorner.x - poleX) * t, y: cableHeights[i], z: startZ + (roofCorner.z - startZ) * t };
    };
    for (let i = 0; i < cableHeights.length - 1; i++) {
      const p0 = point(i);
      const p1 = point(i + 1);
      const run = Math.hypot(p1.z - p0.z, p1.x - p0.x);
      const rise = p1.y - p0.y;
      const length = Math.hypot(run, rise);
      box(b, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2, 0.025, 0.025, length, "dark", 0, Math.atan2(rise, run));
    }
  }

  const boothZ = -4.15;
  const x0 = -12.1;
  const x1 = -11.2;
  const z0 = boothZ - 0.45;
  const z1 = boothZ + 0.45;
  box(b, (x0 + x1) / 2, 0.025, boothZ, 0.9, 0.05, 0.9, "dark");
  for (const x of [x0 + 0.03, x1 - 0.03]) {
    for (const z of [z0 + 0.03, z1 - 0.03]) box(x === x1 - 0.03 ? a : b, x, 1.1, z, 0.06, 2.2, 0.06, x === x1 - 0.03 ? "signal" : "dark");
  }
  glass(x0 + 0.02, 1.1, boothZ, 0.03, 2.1, 0.84);
  glass((x0 + x1) / 2, 1.1, z0 + 0.02, 0.84, 2.1, 0.03);
  glass((x0 + x1) / 2, 1.1, z1 - 0.02, 0.84, 2.1, 0.03);
  box(b, (x0 + x1) / 2, 2.25, boothZ, 0.98, 0.1, 0.98, "dark");
  box(a, x1 - 0.015, 2.12, boothZ, 0.04, 0.1, 0.9, "signal");
  box(a, x1 - 0.015, 2.12, boothZ, 0.045, 0.03, 0.7, "glow");
  box(a, x1 - 0.015, 1.0, z0 + 0.03, 0.03, 2.0, 0.04, "signal");
  box(a, x1 - 0.015, 1.0, z1 - 0.03, 0.03, 2.0, 0.04, "signal");
  box(b, x0 + 0.08, 1.45, boothZ, 0.06, 0.2, 0.1, "steelLight");
  box(b, x0 + 0.12, 1.5, boothZ, 0.05, 0.28, 0.07, "dark");
  box(b, x0 + 0.1, 1.18, boothZ + 0.2, 0.03, 0.3, 0.26, "dark");
  box(a, x0 + 0.12, 1.18, boothZ + 0.2, 0.02, 0.24, 0.2, "signal");
  box(b, x0 + 0.12, 0.35, boothZ - 0.25, 0.14, 0.7, 0.14, "steel");

  signBoard(b.at(-(-3.95 - PHONE_AT.z) / k, 0, 0), "phone", 2.45 / k, (-11.15 - PHONE_AT.x) / k, 2.3 / k);
}

const MAKERS: Record<CafeBuildingId, (b: Pen) => void> = { square, web, weather, calendar, phone };

const ASPHALT_TOP = -0.015;
const ROAD_TOP = -0.04;
const STRIPE = 0.006;
const ZEBRA = { stripes: 3, width: 0.2 };

function street(p: Pen) {
  const { nearWalk, road, frontWalk, crossing, lane } = TOOL_STREET;
  p.slab(nearWalk.x1, frontWalk.x1, -0.2, -0.02, frontWalk.z0, frontWalk.z1, "kerb");
  p.slab(nearWalk.x0, nearWalk.x1, -0.2, ASPHALT_TOP, lane.z0, lane.z1, "asphalt");
  const gap = (crossing.z1 - crossing.z0 - ZEBRA.stripes * ZEBRA.width) / (ZEBRA.stripes - 1);
  for (let i = 0; i < ZEBRA.stripes; i++) {
    const z = crossing.z0 + i * (ZEBRA.width + gap);
    p.slab(road.x0, road.x1, ROAD_TOP, ROAD_TOP + STRIPE, z, z + ZEBRA.width, "cream");
  }
}

const PAD = { width: 0.56, depth: 0.5, base: 0.02, inset: 0.028, ring: 0.06 };
const POST_BEHIND = 0.22;

function dock(p: Pen, id: CafeBuildingId, x: number, z: number, facing: number) {
  const d = p.at(x, 0, z, facing);
  const a = d.accented(id);
  d.box([0, 0, 0], [PAD.width, PAD.base * 2, PAD.depth], "dark");
  a.box([0, (PAD.base + PAD.inset) / 2, 0], [PAD.width - PAD.ring * 2, PAD.inset - PAD.base, PAD.depth - PAD.ring * 2], "labLine");
  d.box([0, 0.015, 0.16], [0.12, 0.03, 0.05], "glow");
  const pz = -POST_BEHIND;
  d.box([0, 0.05, pz], [0.26, 0.1, 0.2], "steel");
  d.box([0, 0.52, pz], [0.14, 0.84, 0.12], "dark");
  a.box([0, 0.97, pz], [0.2, 0.08, 0.16], "steelLight");
  d.box([0, 0.76, pz + 0.065], [0.07, 0.07, 0.02], "green");
  d.box([0, 0.52, pz + 0.07], [0.1, 0.1, 0.03], "steelLight");
  d.box([0, 0.52, pz + 0.09], [0.035, 0.035, 0.02], "dark");
  d.box([0.12, 0.52, pz + 0.11], [0.2, 0.025, 0.025], "steel");
  d.box([0.21, 0.35, pz + 0.11], [0.025, 0.34, 0.025], "steel");
  d.box([0.21, 0.17, pz + 0.17], [0.06, 0.06, 0.1], "dark");
}

export function buildToolBuildings(): Block[] {
  const p = new Pen();
  street(p);
  (Object.keys(MAKERS) as CafeBuildingId[]).forEach((id) => {
    const site = TOOL_BUILDING_SITES[id];
    const scratch = new Pen();
    MAKERS[id](scratch);
    p.list.push(...placeScaled(scratch.list, BUILDING_SCALE, site.at as Vec3, site.facing));
    for (const point of Object.values(site.docks ?? {})) dock(p, id, point[0], point[2], site.facing);
    if (BUILDING_VISITORS[id].length === 0) {
      const stand = cafeBuildingStand(site);
      dock(p, id, stand[0], stand[2], site.facing);
    }
  });
  return p.list;
}
