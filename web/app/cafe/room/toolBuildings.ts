import { BUILDING_SCALE, TOOL_BUILDING_SITES, TELEPHONE_POLE, TOOL_STREET, WEATHER_SUN_LOCAL } from "@/lib/cafe/layout";
import { BUILDING_VISITORS, cafeBuildingStand, type CafeBuildingId } from "@/lib/contracts/cafe";
import { Pen, placeScaled, type Block, type Vec3 } from "./block";
import { NEON, type ColourName } from "./colours";
import { socketPoint } from "@/lib/cafe/plugCord";
import { PLUG } from "@/lib/cafe/plugGlow";
import { streetDecor } from "./streetDecor";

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

function roundedSquare(b: Pen, y: number, size: number, z: number, depth: number, colour: ColourName) {
  const corner = size * 0.14;
  const fill = corner * 0.6;
  b.box([0, y, z], [size - corner * 2, size, depth], colour);
  b.box([0, y, z], [size, size - corner * 2, depth], colour);
  const reach = size / 2 - corner * 0.7;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box([sx * reach, y + sy * reach, z], [fill, fill, depth], colour);
}

function squareLogo(b: Pen, y: number) {
  const size = 1.15;
  const frame = b.accented("square");
  for (const x of [-0.3, 0.3]) b.box([x, (1.79 + y - size / 2) / 2 + 0.02, -0.08], [0.07, y - size / 2 - 1.79 + 0.08, 0.07], "dark");
  roundedSquare(frame, y, size, 0, 0.08, "dark");
  roundedSquare(b, y, size * 0.6, 0.045, 0.03, "white");
  roundedSquare(b, y, size * 0.27, 0.07, 0.03, "dark");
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
  squareLogo(b, 2.55);
  b.box([-0.62, 0.35, 0.82], [0.2, 0.7, 0.24], "dark");
  b.box([-0.62, 0.72, 0.82], [0.14, 0.04, 0.16], "screen");
  signBoard(b, "square", 1.95, 0.7, 1.79);
}

function globe(b: Pen, y: number, radius: number) {
  const slices = 7;
  const step = (radius * 2) / slices;
  for (let i = 0; i < slices; i++) {
    const h = -radius + step * (i + 0.5);
    const d = 2 * Math.sqrt(radius * radius - h * h);
    b.cyl([0, y + h, 0], [d, step, d], "teal");
  }
  b.cyl([0, y, 0], [radius * 2 + 0.04, 0.03, radius * 2 + 0.04], "white");
  b.box([0, y, 0], [0.03, radius * 2 + 0.03, radius * 2 - 0.1], "white");
  b.box([-0.1, y + 0.07, radius - 0.04], [0.18, 0.13, 0.05], "green");
  b.box([0.12, y - 0.09, radius - 0.05], [0.13, 0.16, 0.05], "green");
  b.cyl([0, y - radius - 0.06, 0], [0.26, 0.05, 0.26], "dark");
}

function dish(b: Pen, x: number, z: number) {
  b.cyl([x, 1.6, z], [0.06, 0.28, 0.06], "steel");
  b.box([x, 1.78, z + 0.05], [0.42, 0.05, 0.42], "white", -0.9, 0);
  b.box([x, 1.92, z + 0.17], [0.04, 0.04, 0.16], "steel", -0.9, 0);
}

function rack(b: Pen, x: number, leds: ColourName[]) {
  b.box([x, 0.72, 0.71], [0.5, 1.0, 0.04], "dark");
  b.box([x, 0.72, 0.74], [0.42, 0.92, 0.02], "labLine");
  leds.forEach((led, i) => {
    const y = 1.08 - i * 0.17;
    b.box([x, y, 0.755], [0.34, 0.1, 0.02], "dark");
    b.box([x - 0.06, y, 0.77], [0.18, 0.025, 0.02], "teal");
    b.box([x + 0.11, y, 0.77], [0.045, 0.045, 0.02], led);
  });
}

function web(b: Pen) {
  const trim = b.accented("web");
  b.box([0, 0.7, 0], [1.76, 1.4, 1.4], "navy");
  b.box([0, 0.05, 0.4], [1.8, 0.1, 1.2], "kerb");
  b.box([0, 1.43, 0], [1.82, 0.06, 1.5], "white");
  trim.box([0, 1.43, 0.74], [1.82, 0.065, 0.04], NEON.web);
  for (const x of [-0.87, 0.87]) trim.box([x, 0.7, 0.72], [0.05, 1.4, 0.05], NEON.web);
  trim.box([0, 1.3, 0.72], [1.7, 0.035, 0.03], NEON.web);
  for (let i = 0; i < 9; i++) b.box([-0.7 + i * 0.175, 1.2, 0.72], [0.05, 0.05, 0.02], (["green", "teal", "green", "amber", "green"] as const)[i % 5]);
  door(b, "web", 0.72, 0.4, 1.0);
  rack(b, -0.62, ["green", "amber", "green", "green", "red"]);
  rack(b, 0.62, ["green", "green", "amber", "green", "green"]);
  b.box([0.78, 0.18, 0.95], [0.3, 0.14, 0.2], "paper");
  b.box([-0.78, 0.18, 0.95], [0.3, 0.14, 0.2], "steelLight");
  globe(b, 2.42, 0.34);
  b.cyl([0, 1.9, 0], [0.07, 0.9, 0.07], "steel");
  dish(b, 0.64, -0.3);
  b.box([-0.55, 1.58, -0.3], [0.5, 0.2, 0.4], "steelLight");
  b.box([-0.55, 1.58, -0.09], [0.4, 0.14, 0.03], "dark");
  signBoard(b, "web", 1.8, 0.75, 1.46);
}

function sun(b: Pen) {
  const { x, y, radius } = WEATHER_SUN_LOCAL;
  const d = radius * 2;
  const depth = 0.12;
  b.box([x, y, 0], [d * 0.7, d, depth], "amber");
  b.box([x, y, 0], [d, d * 0.7, depth], "amber");
  b.box([x, y, 0.01], [d * 0.84, d * 0.84, depth], "glow");
  b.box([x, y, 0.07], [d * 0.5, d * 0.5, 0.03], "lampGlass");
  const ray = radius + 0.17;
  const diagonal = ray * 0.72;
  for (const [dx, dy] of [[ray, 0], [-ray, 0], [0, ray], [0, -ray], [diagonal, diagonal], [-diagonal, diagonal], [diagonal, -diagonal], [-diagonal, -diagonal]]) {
    b.box([x + dx, y + dy, 0], [0.1, 0.1, 0.08], "amber");
  }
  b.box([x, y - radius - 0.5, -0.02], [0.07, 0.8, 0.07], "dark");
  b.box([x, y - radius - 0.04, -0.09], [0.22, 0.16, 0.1], "dark");
  b.box([x, 1.0, 0], [0.34, 0.06, 0.34], "dark");
}

function weatherSymbol(b: Pen) {
  sun(b);
  b.box([-0.2, 1.74, 0.1], [0.56, 0.14, 0.08], "white");
  b.box([-0.28, 1.86, 0.1], [0.3, 0.18, 0.08], "white");
  b.box([-0.08, 1.84, 0.1], [0.22, 0.16, 0.08], "white");
  b.box([-0.2, 1.66, 0.1], [0.56, 0.03, 0.08], "labGrey");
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

const PHONE_AT = { x: -11.8, z: TOOL_BUILDING_SITES.phone.at[2] };

function phone(b: Pen) {
  const k = BUILDING_SCALE;
  const a = b.accented("phone");
  const at = (wx: number, y: number, wz: number): Vec3 => [-(wz - PHONE_AT.z) / k, y / k, (wx - PHONE_AT.x) / k];
  const box = (pen: Pen, wx: number, y: number, wz: number, sx: number, sy: number, sz: number, colour: ColourName, tilt = 0, roll = 0) =>
    pen.box(at(wx, y, wz), [sz / k, sy / k, sx / k], colour, tilt, roll);
  const glass = (wx: number, y: number, wz: number, sx: number, sy: number, sz: number) =>
    b.glassBox(at(wx, y, wz), [sz / k, sy / k, sx / k]);

  const boothZ = PHONE_AT.z + 0.35;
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

  signBoard(b.at(-0.55 / k, 0, 0), "phone", 2.45 / k, (-11.15 - PHONE_AT.x) / k, 2.3 / k);
}

const CAFE_WALL_X = -5.55;
const CABLE_HEIGHTS = [2.7, 2.65, 2.64, 2.69, 2.78];

function telephonePole(p: Pen) {
  const a = p.accented("phone");
  const { x, z } = TELEPHONE_POLE;
  p.box([x, 0.07, z], [0.36, 0.14, 0.36], "steelLight");
  p.cyl([x, 0.9, z], [0.22, 1.5, 0.22], "steel");
  p.cyl([x, 2.25, z], [0.14, 1.3, 0.14], "steelLight");
  p.cyl([x, 2.95, z], [0.05, 0.1, 0.05], "steel");
  a.cyl([x, 1.2, z], [0.3, 0.12, 0.3], "signal");
  a.cyl([x, 2.2, z], [0.2, 0.12, 0.2], "signal");
  p.box([x, 2.7, z], [0.08, 0.08, 0.6], "dark");
  for (const dz of [-0.26, 0, 0.26]) a.box([x, 2.79, z + dz], [0.08, 0.1, 0.08], "signal");
  a.box([x - 0.05, 2.97, z], [0.42, 0.03, 0.42], "signal", -0.45);
  a.box([x - 0.18, 3.05, z], [0.06, 0.06, 0.06], "signal");
  for (const dz of [-0.26, 0.26]) {
    const steps = CABLE_HEIGHTS.length - 1;
    for (let i = 0; i < steps; i++) {
      const x0 = x + ((CAFE_WALL_X - x) * i) / steps;
      const x1 = x + ((CAFE_WALL_X - x) * (i + 1)) / steps;
      const rise = CABLE_HEIGHTS[i + 1] - CABLE_HEIGHTS[i];
      const run = x1 - x0;
      p.box([(x0 + x1) / 2, (CABLE_HEIGHTS[i] + CABLE_HEIGHTS[i + 1]) / 2, z + dz], [Math.hypot(run, rise), 0.025, 0.025], "dark", 0, Math.atan2(rise, run));
    }
  }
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
  const neon = NEON[id];
  const edge = 0.02;
  const lipTop = 0.03;
  d.box([0, 0, 0], [PAD.width, PAD.base * 2, PAD.depth], "dark");
  a.box([0, (PAD.base + PAD.inset) / 2, 0], [PAD.width - PAD.ring * 2, PAD.inset - PAD.base, PAD.depth - PAD.ring * 2], "labLine");
  const lipY = (PAD.base + lipTop) / 2;
  const lipH = lipTop - PAD.base;
  for (const s of [-1, 1]) {
    a.box([s * (PAD.width / 2 - edge / 2), lipY, 0], [edge, lipH, PAD.depth], neon);
    a.box([0, lipY, s * (PAD.depth / 2 - edge / 2)], [PAD.width - edge * 2, lipH, edge], neon);
  }
  d.box([0, 0.015, 0.16], [0.12, 0.03, 0.05], "glow");
  const pz = -POST_BEHIND;
  d.box([0, 0.05, pz], [0.26, 0.1, 0.2], "steel");
  d.box([0, 0.52, pz], [0.14, 0.84, 0.12], "dark");
  a.box([0, 0.97, pz], [0.22, 0.1, 0.18], neon);
  for (const s of [-1, 1]) a.box([s * 0.05, 0.52, pz + 0.065], [0.02, 0.7, 0.02], neon);
  d.box([0, 0.76, pz + 0.065], [0.07, 0.07, 0.02], "green");
  a.box([0, 0.52, pz + 0.07], [0.12, 0.12, 0.03], neon);
  d.box([0, 0.52, pz + 0.09], [0.04, 0.04, 0.02], "dark");
  a.box([0.12, 0.52, pz + 0.11], [0.2, 0.025, 0.025], neon);
  a.box([0.21, 0.35, pz + 0.11], [0.025, 0.34, 0.025], neon);
  a.box([0.21, 0.17, pz + 0.17], [0.06, 0.06, 0.1], neon);
}

const SOCKET = { plate: 0.18, depth: 0.03, inset: 0.1 };

function socket(p: Pen, id: CafeBuildingId, dock: Vec3, facing: number) {
  const a = p.accented(id);
  const [px, y, z] = socketPoint(dock, facing);
  const x = px - PLUG.cord.facadeInset;
  a.box([x + SOCKET.depth / 2, y, z], [SOCKET.depth, SOCKET.plate, SOCKET.plate], "dark");
  a.box([x + SOCKET.depth + 0.005, y, z], [0.01, SOCKET.inset, SOCKET.inset], NEON[id]);
}

export function buildToolBuildings(): Block[] {
  const p = new Pen();
  street(p);
  telephonePole(p);
  streetDecor(p);
  (Object.keys(MAKERS) as CafeBuildingId[]).forEach((id) => {
    const site = TOOL_BUILDING_SITES[id];
    const scratch = new Pen();
    MAKERS[id](scratch);
    p.list.push(...placeScaled(scratch.list, BUILDING_SCALE, site.at as Vec3, site.facing));
    for (const point of Object.values(site.docks ?? {})) {
      dock(p, id, point[0], point[2], site.facing);
      socket(p, id, point as Vec3, site.facing);
    }
    if (BUILDING_VISITORS[id].length === 0) {
      const stand = cafeBuildingStand(site);
      dock(p, id, stand[0], stand[2], site.facing);
    }
  });
  return p.list;
}
