import {
  BACK_WALL, DOOR, DOORMAT, FLOOR, LEFT_WALL, MISSION_BOARD, SHELF_KINDS, TOOL_STREET, WALL, WALL_CLOCK, WALL_MAP, missionLampX, variant,
} from "@/lib/cafe/layout";
import { MISSION_STEP_IDS } from "@/lib/contracts/cafe";
import { Pen, type Block } from "./block";
import { clock, menuBoard, print, shelfOf, stringLights, windowPots } from "./decor";
import { sconceBulb, sconceShade } from "./furniture";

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
  p.box([centre, cy + h / 6, 0.012], [width, (h * 2) / 3, 0.024], "pane");
  p.box([centre, y0 + h / 6, 0.012], [width, h / 3, 0.024], "pane");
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

export function missionBoardFrame(p: Pen) {
  const { case: box, posts, lamp, strip, plateDepth } = MISSION_BOARD;
  const [x, y, z] = box.centre;
  const bottom = y - box.height / 2;
  const top = WALL.height + WALL.capHeight;
  const plateZ = z + box.depth / 2 + plateDepth / 2;
  for (const postX of posts.x) p.box([postX, (top + bottom) / 2, z], [posts.size, bottom - top, posts.size], "cap");
  p.box([x, y, z], [box.width, box.height, box.depth], "cap");
  p.box([x, y, z + box.depth / 2], [box.width - 0.1, box.height - 0.08, 0.01], "board");
  MISSION_STEP_IDS.forEach((_, i) => p.box([missionLampX(i), lamp.y, plateZ], [lamp.width, lamp.height, plateDepth], "ledOff"));
  p.box([strip.x, strip.y, plateZ], [strip.width, strip.height, plateDepth], "ledOff");
}

export function walls(p: Pen, shades: Pen, bulbs: Pen) {
  // Back wall (brick) and left wall (sage): solid boxes, dark caps, a brown rail, mortar lines, floor-level skirting.
  p.slab(X0 - T, X1, 0, H, Z0 - T, Z0, "brick");
  p.slab(X0 - T, X1, H, H + WALL.capHeight, Z0 - T - 0.02, Z0 + 0.02, "cap");
  for (let y = 0.25; y < H - 0.1; y += 0.25) p.slab(X0, X1, y, y + 0.025, Z0, Z0 + 0.012, "mortar");
  p.slab(X0, X1, 2.58, 2.72, Z0, Z0 + 0.14, "woodDark"); // rail along the wall

  // The left wall has a real doorway (z 0.55..1.45, up to DOOR.height); the leaf is drawn by buildDoorLeaf below.
  const dz0 = DOOR.z - DOOR.width / 2;
  const dz1 = DOOR.z + DOOR.width / 2;
  p.slab(X0 - T, X0, 0, H, Z0, dz0, "sage");
  p.slab(X0 - T, X0, 0, H, dz1, Z1, "sage");
  p.slab(X0 - T, X0, DOOR.height, H, dz0, dz1, "sage"); // lintel above the door
  p.slab(X0 - T - 0.02, X0 + 0.02, H, H + WALL.capHeight, Z0 + 0.02, Z1, "cap");
  p.slab(X0, X0 + 0.02, 0, 0.12, Z0, dz0, "sageDark"); // skirting, split at the doorway
  p.slab(X0, X0 + 0.02, 0, 0.12, dz1, Z1, "sageDark");
  // door frame: two jambs and a head, just outside the opening
  p.slab(X0 - T - 0.02, X0 + 0.02, 0, DOOR.height + 0.05, dz0 - 0.05, dz0, "cap");
  p.slab(X0 - T - 0.02, X0 + 0.02, 0, DOOR.height + 0.05, dz1, dz1 + 0.05, "cap");
  p.slab(X0 - T - 0.02, X0 + 0.02, DOOR.height, DOOR.height + 0.05, dz0, dz1, "cap");
  // dark lining on the sides and top of the doorway, so the wall's pale cut faces do not show as a grey sliver
  p.slab(X0 - T, X0, 0, DOOR.height, dz0, dz0 + 0.02, "cap");
  p.slab(X0 - T, X0, 0, DOOR.height, dz1 - 0.02, dz1, "cap");
  p.slab(X0 - T, X0, DOOR.height - 0.02, DOOR.height, dz0, dz1, "cap");
  p.slab(X0, X0 + 0.14, 2.58, 2.72, Z0, Z1, "woodDark");

  const back = p.at(0, 0, Z0, 0);
  BACK_WALL.windows.forEach(([a, b]) => windowFrame(back, (a + b) / 2, b - a, 0.9, 2.3));
  BACK_WALL.art.forEach((a) => artFrame(back, a.x, 1.6, a.w, a.h));
  mapFrame(back, WALL_MAP.centre[0], WALL_MAP.centre[1], WALL_MAP.width, WALL_MAP.height);
  missionBoardFrame(p);
  BACK_WALL.chalkboards.forEach((c) => chalkboard(back, c.x, c.y, c.w, c.h));
  BACK_WALL.windows.forEach(([a, b], i) => windowPots(back, (a + b) / 2, 0.9, i));
  BACK_WALL.shelves.forEach((s, i) => shelfOf(back, s.x, s.y, variant(SHELF_KINDS, i)));
  BACK_WALL.prints.forEach((a, i) => print(back, a.x, a.y, a.w, a.h, i + 1));
  menuBoard(back, BACK_WALL.menuBoard.x, BACK_WALL.menuBoard.y, BACK_WALL.menuBoard.w, BACK_WALL.menuBoard.h);
  const backShades = shades.at(0, 0, Z0, 0);
  const backBulbs = bulbs.at(0, 0, Z0, 0);
  BACK_WALL.sconces.forEach((c) => {
    sconceShade(backShades, c.x, c.y);
    sconceBulb(backBulbs, c.x, c.y);
  });
  BACK_WALL.stringLights.forEach((s) => stringLights(back, backBulbs, s.x0, s.x1, s.y, s.sag));
  for (const x of BACK_WALL.beams) p.slab(x - 0.1, x + 0.1, 2.5, 2.7, Z0, Z0 + 0.9, "woodDark");

  const left = p.at(X0, 0, 0, Math.PI / 2); // local x runs towards -z, local +z points into the room
  LEFT_WALL.windows.forEach(([a, b]) => windowFrame(left, -(a + b) / 2, b - a, a < 0 ? 1.35 : 0.5, 2.4));
  chalkboard(left, -LEFT_WALL.chalkboard.z, LEFT_WALL.chalkboard.y, LEFT_WALL.chalkboard.w, LEFT_WALL.chalkboard.h);
  LEFT_WALL.windows.forEach(([a, b], i) => windowPots(left, -(a + b) / 2, a < 0 ? 1.35 : 0.5, i + 2));
  LEFT_WALL.prints.forEach((a, i) => print(left, -a.z, a.y, a.w, a.h, i));
  clock(left, -WALL_CLOCK.z, WALL_CLOCK.y, WALL_CLOCK.size);
  const leftShades = shades.at(X0, 0, 0, Math.PI / 2);
  const leftBulbs = bulbs.at(X0, 0, 0, Math.PI / 2);
  LEFT_WALL.sconces.forEach((c) => {
    sconceShade(leftShades, -c.z, c.y);
    sconceBulb(leftBulbs, -c.z, c.y);
  });
  LEFT_WALL.stringLights.forEach((s) => stringLights(left, leftBulbs, -s.z0, -s.z1, s.y, s.sag));
  for (const z of LEFT_WALL.beams) p.slab(X0, X0 + 0.9, 2.5, 2.7, z - 0.1, z + 0.1, "woodDark");

  // Glass panel above the door (on the lintel). The door itself is the leaf (buildDoorLeaf), a separate hinged group.
  windowFrame(left, -DOOR.z, DOOR.width + 0.1, DOOR.height + 0.1, 2.55);
  p.slab(X0 + 0.02, X0 + 0.04, 0.05, 0.1, DOOR.z - 0.45, DOOR.z + 0.45, "dark"); // door sill

  // doormat
  p.slab(DOORMAT.x - DOORMAT.depth / 2, DOORMAT.x + DOORMAT.depth / 2, 0, 0.015, DOORMAT.z - DOORMAT.width / 2, DOORMAT.z + DOORMAT.width / 2, "mat");
}

// The glass door leaf, in coordinates relative to the hinge (x 0 = the wall's inner face, z 0 = the back edge).
// The leaf runs from z 0 to DOOR.width. Door.tsx puts these blocks in a group and turns the group.
export function buildDoorLeaf(): Block[] {
  const pen = new Pen();
  const leaf = pen.at(0, 0, 0, Math.PI / 2); // local x runs towards -z, local +z points into the room
  const W = DOOR.width;
  const H = DOOR.height;
  const stile = 0.08; // dark frame bars, the same colour as the window frames
  const depth = 0.06;
  // Local x is -z, so a bar covering z a..b is centred at -(a+b)/2.
  const bar = (a: number, b: number, y0: number, y1: number) =>
    leaf.box([-(a + b) / 2, (y0 + y1) / 2, depth / 2], [b - a, y1 - y0, depth], "cap");
  bar(0, stile, 0, H); // hinge stile
  bar(W - stile, W, 0, H); // free-edge stile
  bar(stile, W - stile, H - 0.08, H); // top rail
  bar(stile, W - stile, 0, 0.3); // bottom rail (kick plate)
  bar(stile, W - stile, 1.0, 1.06); // middle rail
  // Panes between the bars: sky above the middle rail, the street below it.
  const pw = W - 2 * stile;
  leaf.box([-W / 2, 1.5, 0.02], [pw, H - 0.08 - 1.06, 0.03], "sky");
  leaf.box([-W / 2, 0.65, 0.02], [pw, 0.7, 0.03], "glass");
  leaf.box([-W / 2, 1.45, 0.07], [0.2, 0.14, 0.02], "paper"); // sign
  leaf.box([-(W - stile / 2), 1.0, 0.09], [0.04, 0.5, 0.04], "orange"); // handle on the free-edge stile
  return pen.list;
}

// The floor slab (when cafe-3d does not pass its own tiled floor), the brown base edge and the pavement outside.
export function floorAndEdges(p: Pen, withFloor: boolean) {
  if (withFloor) p.slab(X0, X1, -FLOOR.thickness, 0, Z0, Z1, "floor");
  p.slab(X0, X1 + 0.15, -0.2, 0, Z1, Z1 + 0.15, "rim"); // front edge
  p.slab(X1, X1 + 0.15, -0.2, 0, Z0, Z1, "rim"); // right edge
  p.slab(X0 - 2.2, X0 - T, -0.2, -0.02, Z0 - T, TOOL_STREET.z1, "kerb");
  p.slab(X0 - 4.5, X0 - 2.2, -0.2, -0.04, Z0 - T, TOOL_STREET.z1, "street");
}
