import { TOOL_BUILDING_SITES, TOOL_PAVING } from "@/lib/cafe/layout";
import type { CafeBuildingId } from "@/lib/contracts/cafe";
import { Pen, type Block } from "./block";

const SIGN_BOARD: [number, number, number] = [0.9, 0.34, 0.06];

function signBoard(b: Pen, y: number, z: number) {
  b.box([0, y, z], [SIGN_BOARD[0] + 0.1, SIGN_BOARD[1] + 0.1, SIGN_BOARD[2]], "dark");
  b.box([0, y, z + 0.03], SIGN_BOARD, "white");
}

function door(b: Pen, z: number, width = 0.5, height = 1.1) {
  b.box([0, height / 2, z], [width + 0.1, height + 0.05, 0.04], "dark");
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
  b.box([0, 1.74, 0], [1.76, 0.1, 1.46], "white");
  b.box([0, 0.04, 0.6], [1.7, 0.08, 0.5], "steelLight");
  door(b, 0.66, 0.46, 0.95);
  for (const x of [-0.55, 0.55]) {
    b.box([x, 0.55, 0.66], [0.4, 0.7, 0.04], "white");
    b.glassBox([x, 0.55, 0.68], [0.34, 0.64, 0.03]);
  }
  squareMark(b, 1.37);
  b.box([-0.62, 0.35, 0.82], [0.2, 0.7, 0.24], "dark");
  b.box([-0.62, 0.72, 0.82], [0.14, 0.04, 0.16], "screen");
  signBoard(b, 1.95, 0.7);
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
  b.box([0, 0.05, 0.4], [2.1, 0.1, 1.2], "kerb");
  b.box([0, 1.43, 0], [2.0, 0.06, 1.5], "white");
  b.box([0, 1.3, 0.71], [1.72, 0.12, 0.03], "white");
  [-0.75, -0.65, -0.55].forEach((x, i) => b.box([x, 1.3, 0.73], [0.06, 0.06, 0.02], (["red", "amber", "green"] as const)[i]));
  b.box([0.2, 1.3, 0.73], [0.9, 0.07, 0.02], "labGrey");
  door(b, 0.72, 0.5, 1.15);
  for (const x of [-0.7, 0.7]) {
    b.box([x, 0.75, 0.71], [0.5, 0.6, 0.04], "dark");
    b.box([x, 0.75, 0.74], [0.42, 0.52, 0.02], "labLine");
    [0.93, 0.83, 0.73, 0.63].forEach((y, i) => b.box([x - 0.03 * (i % 2), y, 0.755], [0.3 - 0.06 * (i % 2), 0.04, 0.02], "teal"));
  }
  b.box([0.95, 0.4, 0.95], [0.3, 0.14, 0.2], "paper");
  b.box([0.95, 0.54, 0.95], [0.26, 0.14, 0.18], "red");
  globe(b, 2.0);
  dish(b, 0.72, -0.3);
  signBoard(b, 1.62, 0.75);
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
  b.box([0, 0.94, 0], [1.1, 0.08, 1.1], "white");
  door(b, 0.52, 0.4, 0.8);
  b.box([0.3, 0.6, 0.52], [0.26, 0.26, 0.04], "dark");
  b.glassBox([0.3, 0.6, 0.54], [0.2, 0.2, 0.03]);
  b.box([0, 0.12, 0.62], [1.1, 0.04, 0.3], "kerb");
  weatherSymbol(b);
  b.cyl([-0.42, 1.64, -0.3], [0.04, 1.4, 0.04], "dark");
  b.box([-0.42, 2.38, -0.3], [0.5, 0.05, 0.05], "dark");
  b.box([-0.62, 2.4, -0.3], [0.12, 0.12, 0.04], "red");
  b.box([-0.2, 2.38, -0.3], [0.12, 0.04, 0.04], "dark");
  b.cyl([0.38, 1.1, -0.3], [0.05, 0.3, 0.05], "steel");
  b.box([0.38, 1.3, -0.25], [0.3, 0.05, 0.3], "white", -0.7, 0);
  b.box([-0.45, 1.15, 0.0], [0.1, 0.14, 0.1], "orange");
  signBoard(b, 1.15, 0.55);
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
  b.box([0, 1.02, 0], [1.4, 0.08, 1.3], "white");
  door(b.at(-0.33, 0, 0), 0.62, 0.4, 0.85);
  calendarPage(b, 0.38);
  b.box([0, 1.7, 0], [0.8, 1.3, 0.8], "cream");
  b.box([0, 2.36, 0], [0.92, 0.1, 0.92], "white");
  b.box([0, 2.5, 0], [0.7, 0.18, 0.7], "copper");
  b.box([0, 2.66, 0], [0.4, 0.14, 0.4], "copper");
  b.cyl([0, 2.8, 0], [0.04, 0.2, 0.04], "dark");
  clockFace(b, 1.8);
  signBoard(b, 1.18, 0.65);
}

const MAKERS: Record<CafeBuildingId, (b: Pen) => void> = { square, web, weather, calendar };

const ASPHALT_TOP = -0.015;
const LIP_TOP = 0.01;
const LIP = 0.08;

function street(p: Pen) {
  const { x0, x1, z0, z1, roadZ0, lane } = TOOL_PAVING;
  p.slab(x0, x1, -0.2, -0.02, z0, roadZ0, "kerb");
  p.slab(lane.x0, lane.x1, -0.2, ASPHALT_TOP, lane.z0, z1, "asphalt");
  p.slab(lane.x1, x1, -0.2, ASPHALT_TOP, roadZ0, z1, "asphalt");
  p.slab(lane.x1, x1, -0.2, LIP_TOP, roadZ0 - LIP, roadZ0, "steelLight");
  p.slab(lane.x0 - LIP, lane.x0, -0.2, LIP_TOP, lane.z0, z1 + LIP, "steelLight");
  p.slab(lane.x1, lane.x1 + LIP, -0.2, LIP_TOP, lane.z0, roadZ0 - LIP, "steelLight");
  p.slab(lane.x0, x1 + LIP, -0.2, LIP_TOP, z1, z1 + LIP, "steelLight");
  p.slab(x1, x1 + LIP, -0.2, LIP_TOP, roadZ0, z1, "steelLight");
  const lineZ = (roadZ0 + z1) / 2;
  for (let x = lane.x1 + 0.25; x + 0.35 < x1; x += 0.7) p.slab(x, x + 0.35, ASPHALT_TOP, ASPHALT_TOP + 0.006, lineZ - 0.03, lineZ + 0.03, "cream");
  for (let z = lane.z0 + 0.3; z + 0.3 < roadZ0; z += 0.6) p.slab(lane.x0 + 0.27, lane.x0 + 0.33, ASPHALT_TOP, ASPHALT_TOP + 0.006, z, z + 0.3, "cream");
}

export function buildToolBuildings(): Block[] {
  const p = new Pen();
  street(p);
  (Object.keys(MAKERS) as CafeBuildingId[]).forEach((id) => {
    const site = TOOL_BUILDING_SITES[id];
    MAKERS[id](p.at(site.at[0], 0, site.at[2], site.facing));
  });
  return p.list;
}
