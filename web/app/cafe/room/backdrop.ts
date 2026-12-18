import { FLOOR, WALL, variant } from "@/lib/cafe/layout";
import { Pen, type Block } from "./block";
import type { ColourName } from "./colours";
import { rotunda } from "./rotunda";

const X0 = -FLOOR.width / 2;
const X1 = FLOOR.width / 2;
const Z0 = -FLOOR.depth / 2;
const Z1 = FLOOR.depth / 2;
const T = WALL.thickness;

const FRONTS: ColourName[] = ["brick", "cream", "sageDark", "tileRed", "labGrey", "navy", "wood"];
const ROTUNDA_GAP = 3;
const AWNINGS: ColourName[] = ["red", "teal", "orange", "green", "mustard"];

type Facing = "east" | "south";

function building(p: Pen, face: Facing, a0: number, a1: number, depth: number, height: number, plane: number, i: number) {
  const w = a1 - a0;
  const mid = (a0 + a1) / 2;
  const wall = variant(FRONTS, i * 2 + 1);
  const turn = face === "east" ? Math.PI / 2 : 0;
  const base = face === "east" ? p.at(plane, 0, 0, turn) : p.at(0, 0, plane, turn);
  const along = (v: number) => (face === "east" ? -v : v);
  base.box([along(mid), height / 2, -depth / 2], [w, height, depth], wall);
  base.box([along(mid), height + 0.08, -depth / 2], [w + 0.1, 0.16, depth + 0.1], "cap");
  const cols = Math.max(2, Math.floor(w / 0.9));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < cols; c++) {
      const v = a0 + (w / cols) * (c + 0.5);
      const y = 1.6 + r * 0.9;
      if (y + 0.3 > height) continue;
      base.box([along(v), y, 0.012], [0.5, 0.55, 0.024], (c + r + i) % 4 === 0 ? "paper" : (c + r) % 2 ? "sky" : "glass");
      base.box([along(v), y, 0.03], [0.58, 0.04, 0.04], "cap");
      base.box([along(v), y - 0.3, 0.04], [0.62, 0.04, 0.08], "kerb");
    }
  }
  base.box([along(mid), 0.65, 0.012], [w * 0.5, 0.9, 0.024], "glass");
  base.box([along(mid), 1.12, 0.03], [w * 0.5 + 0.08, 0.05, 0.05], "cap");
  base.box([along(mid), 1.35, 0.2], [w * 0.55, 0.06, 0.4], variant(AWNINGS, i));
  base.box([along(mid), 1.28, 0.38], [w * 0.55, 0.12, 0.03], "white");
  base.box([along(a0 + 0.3), 0.5, 0.02], [0.45, 1.0, 0.04], "cap");
}

function tree(p: Pen, x: number, z: number, big: boolean, i: number) {
  const s = big ? 1.25 : 1;
  const t = p.at(x, 0, z);
  t.cyl([0, 0.7 * s, 0], [0.16, 1.4 * s, 0.16], "woodDark");
  t.box([0, 1.65 * s, 0], [1.1 * s, 0.7 * s, 1.1 * s], variant(["leaf", "leaf2", "leafDark"] as const, i));
  t.box([0, 2.15 * s, 0], [0.8 * s, 0.5 * s, 0.8 * s], variant(["leaf2", "leaf", "leafLight"] as const, i));
  t.box([0.3 * s, 1.5 * s, 0.25 * s], [0.5 * s, 0.4 * s, 0.5 * s], "leafDark");
  p.slab(x - 0.3, x + 0.3, -0.02, 0.01, z - 0.3, z + 0.3, "dark");
}

function streetLamp(p: Pen, bulbs: Pen, x: number, z: number) {
  p.cyl([x, 1.3, z], [0.06, 2.6, 0.06], "dark");
  p.box([x + 0.15, 2.55, z], [0.4, 0.05, 0.05], "dark");
  p.box([x + 0.32, 2.6, z], [0.2, 0.08, 0.14], "dark");
  bulbs.box([x + 0.32, 2.53, z], [0.14, 0.04, 0.1], "glow");
}

function bench(p: Pen, x: number, z: number) {
  p.box([x, 0.42, z], [0.45, 0.05, 1.2], "wood");
  p.box([x - 0.22, 0.7, z], [0.05, 0.4, 1.2], "wood");
  for (const dz of [-0.5, 0.5]) p.box([x, 0.2, z + dz], [0.4, 0.4, 0.05], "dark");
}

function car(p: Pen, x: number, z: number, colour: ColourName) {
  p.box([x, 0.45, z], [1.0, 0.5, 2.2], colour);
  p.box([x, 0.9, z + 0.1], [0.9, 0.4, 1.2], "glass");
  p.box([x, 1.12, z + 0.1], [0.95, 0.05, 1.25], colour);
  for (const dx of [-0.52, 0.52]) for (const dz of [-0.7, 0.8]) p.box([x + dx, 0.22, z + dz], [0.08, 0.36, 0.36], "dark");
  p.box([x, 0.4, z + 1.11], [0.7, 0.14, 0.02], "glow");
}

export function buildBackdrop(): { blocks: Block[]; bulbs: Block[] } {
  const p = new Pen();
  const bulbPen = new Pen();
  const farWest = X0 - 4.5;
  p.slab(farWest - 1.2, farWest, -0.2, -0.02, Z0 - 6, Z1 + 3, "kerb");
  p.slab(farWest - 1.2, X1 + 0.15, -0.2, -0.02, Z0 - 2.1, Z0 - T, "kerb");
  p.slab(farWest - 1.2, X1 + 0.15, -0.2, -0.04, Z0 - 4.3, Z0 - 2.1, "street");
  p.slab(farWest - 1.2, X1 + 0.15, -0.2, -0.02, Z0 - 5.3, Z0 - 4.3, "kerb");
  
  const west = [[-6.5, -3.6, 3.4], [-3.6, -1.1, 4.4], [-1.1, 1.2, 3.2], [1.2, 3.6, 4.8], [3.6, 6.2, 3.6]];
  west.forEach(([a, b, h], i) => building(p, "east", a, b, 1.6, h * 0.75, farWest - 1.2, i));
  const north = [[-10, -7, 4.2], [-7, -4.4, 5.4], [-4.4, -1.4, 3.8], [-1.4, 1.6, 5.0], [1.6, 4.4, 4.0], [4.4, 7, 5.6]];
  north.forEach(([a, b, h], i) => {
    if (i !== ROTUNDA_GAP) building(p, "south", a, b, 1.6, h * 0.72, Z0 - 5.3, i + 3);
  });
  rotunda(p);

  tree(p, X0 - 1.6, -2.3, true, 0);
  tree(p, X0 - 1.6, 2.9, false, 1);
  [-3.4, 3.8].forEach((x, i) => tree(p, x, Z0 - 1.2, false, i + 2));
  streetLamp(p, bulbPen, X0 - 0.6, -1.0);
  streetLamp(p, bulbPen, X0 - 0.6, 3.6);
  streetLamp(p, bulbPen, 1.8, Z0 - 0.7);
  bench(p, X0 - 1.0, -0.6);
  p.box([X0 - 1.3, 0.4, 3.4], [0.35, 0.8, 0.35], "red");
  car(p, farWest + 1.0, -1.6, "teal");
  car(p, farWest + 1.0, 2.6, "mustard");
  return { blocks: p.list, bulbs: bulbPen.list };
}
