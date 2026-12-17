import { BACK_WALL, DOOR, DOORMAT, FLOOR, LEFT_WALL, WALL, WALL_MAP } from "@/lib/cafe/layout";
import { Pen } from "./block";

const X0 = -FLOOR.width / 2; // -5.5, inner face of the left wall
const X1 = FLOOR.width / 2;
const Z0 = -FLOOR.depth / 2; // -3.5, inner face of the back wall
const Z1 = FLOOR.depth / 2;
const T = WALL.thickness;
const H = WALL.height;

// A window drawn on a wall face. The pen faces +z (into the room) with its origin on the wall face.
export function windowFrame(p: Pen, centre: number, width: number, y0: number, y1: number) {
  const h = y1 - y0;
  const cy = (y0 + y1) / 2;
  p.box([centre, cy + h / 6, 0.012], [width, (h * 2) / 3, 0.024], "sky");
  p.box([centre, y0 + h / 6, 0.012], [width, h / 3, 0.024], "glass"); // lower part: the street
  const bar = 0.06;
  p.box([centre, y1, 0.03], [width + bar, bar, 0.06], "cap");
  p.box([centre, y0, 0.03], [width + bar, bar, 0.06], "cap");
  for (const s of [-1, 1]) p.box([centre + (s * width) / 2, cy, 0.03], [bar, h, 0.06], "cap");
  p.box([centre, cy, 0.03], [0.04, h, 0.05], "cap");
  p.box([centre, y0 + h * 0.66, 0.03], [width, 0.04, 0.05], "cap");
  p.box([centre, y0 - 0.05, 0.08], [width + 0.14, 0.04, 0.16], "woodDark"); // sill
}

export function chalkboard(p: Pen, x: number, y: number, w: number, h: number) {
  p.box([x, y, 0.02], [w + 0.1, h + 0.1, 0.04], "woodDark");
  p.box([x, y, 0.045], [w, h, 0.02], "board");
  p.box([x, y + h * 0.34, 0.06], [w * 0.5, 0.06, 0.01], "chalk"); // MENU
  for (let i = 0; i < 4; i++) p.box([x - w * 0.1, y + h * 0.12 - i * h * 0.17, 0.06], [w * (0.5 + (i % 2) * 0.15), 0.035, 0.01], "chalk");
}

export function artFrame(p: Pen, x: number, y: number, w: number, h: number) {
  p.box([x, y, 0.02], [w + 0.1, h + 0.1, 0.04], "woodDark");
  p.box([x, y, 0.045], [w, h, 0.02], "paper");
  p.box([x - w * 0.15, y + h * 0.1, 0.06], [w * 0.4, h * 0.45, 0.01], "leaf");
  p.box([x + w * 0.2, y - h * 0.12, 0.06], [w * 0.3, h * 0.35, 0.01], "orange");
  p.box([x + w * 0.1, y + h * 0.25, 0.06], [w * 0.2, h * 0.2, 0.01], "red");
}

// The wall map: a wood frame and a blank paper (outline and pins are drawn by cafe-3d). Two boxes, same as artFrame.
export function mapFrame(p: Pen, x: number, y: number, w: number, h: number) {
  p.box([x, y, 0.02], [w + 0.12, h + 0.12, 0.04], "woodDark");
  p.box([x, y, 0.045], [w, h, 0.02], "paper");
}

// Wall shelf with jars (upper) or cups (lower).
export function shelf(p: Pen, x: number, y: number, jars: boolean) {
  p.box([x, y, 0.12], [0.8, 0.04, 0.24], "woodDark");
  for (let i = 0; i < 4; i++) {
    const cx = x - 0.28 + i * 0.19;
    if (jars) p.cyl([cx, y + 0.12, 0.12], [0.1, 0.2, 0.1], i % 2 ? "choc" : "pastry");
    else p.box([cx, y + 0.05, 0.12], [0.09, 0.07, 0.09], "white");
  }
}

export function walls(p: Pen) {
  // Back wall (brick) and left wall (sage): solid boxes, dark caps, a brown rail, mortar lines, floor-level skirting.
  p.slab(X0 - T, X1, 0, H, Z0 - T, Z0, "brick");
  p.slab(X0 - T, X1, H, H + WALL.capHeight, Z0 - T - 0.02, Z0 + 0.02, "cap");
  for (let y = 0.25; y < H - 0.1; y += 0.25) p.slab(X0, X1, y, y + 0.025, Z0, Z0 + 0.012, "mortar");
  p.slab(X0, X1, 2.58, 2.72, Z0, Z0 + 0.14, "woodDark"); // rail along the wall

  p.slab(X0 - T, X0, 0, H, Z0, Z1, "sage");
  p.slab(X0 - T - 0.02, X0 + 0.02, H, H + WALL.capHeight, Z0 + 0.02, Z1, "cap");
  p.slab(X0, X0 + 0.02, 0, 0.12, Z0, Z1, "sageDark"); // skirting
  p.slab(X0, X0 + 0.14, 2.58, 2.72, Z0, Z1, "woodDark");

  const back = p.at(0, 0, Z0, 0);
  BACK_WALL.windows.forEach(([a, b]) => windowFrame(back, (a + b) / 2, b - a, 0.9, 2.3));
  BACK_WALL.art.forEach((a) => artFrame(back, a.x, 1.6, a.w, a.h));
  mapFrame(back, WALL_MAP.centre[0], WALL_MAP.centre[1], WALL_MAP.width, WALL_MAP.height);
  BACK_WALL.chalkboards.forEach((c) => chalkboard(back, c.x, c.y, c.w, c.h));
  BACK_WALL.shelves.forEach((s, i) => shelf(back, s.x, s.y, i >= 2));
  for (const x of BACK_WALL.beams) p.slab(x - 0.1, x + 0.1, 2.5, 2.7, Z0, Z0 + 0.9, "woodDark");

  const left = p.at(X0, 0, 0, Math.PI / 2); // local x runs towards -z, local +z points into the room
  LEFT_WALL.windows.forEach(([a, b]) => windowFrame(left, -(a + b) / 2, b - a, a < 0 ? 1.35 : 0.5, 2.4));
  chalkboard(left, -LEFT_WALL.chalkboard.z, LEFT_WALL.chalkboard.y, LEFT_WALL.chalkboard.w, LEFT_WALL.chalkboard.h);
  for (const z of LEFT_WALL.beams) p.slab(X0, X0 + 0.9, 2.5, 2.7, z - 0.1, z + 0.1, "woodDark");

  // Glass front door in the left wall, with a glass panel above it, and a handle and a sign.
  windowFrame(left, -DOOR.z, DOOR.width + 0.1, 0.05, DOOR.height);
  windowFrame(left, -DOOR.z, DOOR.width + 0.1, DOOR.height + 0.1, 2.55);
  left.box([-DOOR.z + 0.3, 1.0, 0.09], [0.04, 0.5, 0.04], "steelLight");
  left.box([-DOOR.z, 1.45, 0.07], [0.2, 0.14, 0.02], "paper");
  p.slab(X0 + 0.02, X0 + 0.04, 0.05, 0.1, DOOR.z - 0.45, DOOR.z + 0.45, "dark"); // door sill

  // doormat
  p.slab(DOORMAT.x - DOORMAT.depth / 2, DOORMAT.x + DOORMAT.depth / 2, 0, 0.015, DOORMAT.z - DOORMAT.width / 2, DOORMAT.z + DOORMAT.width / 2, "mat");
}

// The floor slab (when cafe-3d does not pass its own tiled floor), the brown base edge and the pavement outside.
export function floorAndEdges(p: Pen, withFloor: boolean) {
  if (withFloor) p.slab(X0, X1, -FLOOR.thickness, 0, Z0, Z1, "floor");
  p.slab(X0, X1 + 0.15, -0.2, 0, Z1, Z1 + 0.15, "rim"); // front edge
  p.slab(X1, X1 + 0.15, -0.2, 0, Z0, Z1, "rim"); // right edge
  p.slab(X0 - 2.2, X0 - T, -0.2, -0.02, Z0 - T, Z1 + 0.15, "kerb"); // pavement
  p.slab(X0 - 4.5, X0 - 2.2, -0.2, -0.04, Z0 - T, Z1 + 0.15, "street"); // road
}
