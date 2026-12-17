import { Pen } from "./block";
import type { ColourName } from "./colours";

// Small pieces, written once facing +z at the pen's own origin. Every function only adds blocks to the pen's list.

const TABLE_TOP_Y = 0.75; // every table top is 0.73 to 0.77 high

export function chair(p: Pen, seat: ColourName, frame: ColourName) {
  p.box([0, 0.46, 0], [0.42, 0.06, 0.42], seat);
  p.box([0, 0.74, -0.19], [0.42, 0.42, 0.05], frame);
  for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) p.box([sx, 0.22, sz], [0.04, 0.44, 0.04], frame);
}

export function shakers(p: Pen) {
  p.box([-0.08, 0.82, 0], [0.05, 0.1, 0.05], "white"); // salt
  p.box([0, 0.82, 0.04], [0.05, 0.1, 0.05], "dark"); // pepper
  p.box([0.08, 0.83, -0.02], [0.09, 0.12, 0.05], "steel"); // napkin box
}

export function smallPlant(p: Pen, y = 0.77) {
  p.cyl([0, y + 0.04, 0], [0.12, 0.08, 0.12], "pot");
  p.box([0, y + 0.14, 0], [0.12, 0.12, 0.12], "leaf");
  p.box([0.03, y + 0.2, 0], [0.08, 0.1, 0.08], "leaf2");
}

export function laptop(p: Pen) {
  p.box([0, 0.78, -0.03], [0.36, 0.025, 0.25], "steel");
  p.box([0, 0.9, 0.1], [0.36, 0.22, 0.02], "steelLight", 0.25);
  p.cyl([0.3, 0.81, 0.02], [0.07, 0.08, 0.07], "white"); // a cup
}

export function roundTable(p: Pen) {
  p.cyl([0, TABLE_TOP_Y, 0], [0.8, 0.04, 0.8], "wood");
  p.cyl([0, 0.37, 0], [0.07, 0.72, 0.07], "woodDark");
  p.cyl([0, 0.02, 0], [0.3, 0.04, 0.3], "woodDark");
}

export function squareTable(p: Pen, width: number, depth: number) {
  p.box([0, TABLE_TOP_Y, 0], [width, 0.04, depth], "wood");
  p.cyl([0, 0.37, 0], [0.07, 0.72, 0.07], "woodDark");
  p.box([0, 0.02, 0], [Math.min(0.4, width * 0.5), 0.04, 0.28], "woodDark");
}

// A potted plant: a pot, and leaves as leaning flat boxes around it. Big ones are taller.
export function plant(p: Pen, big: boolean) {
  const h = big ? 0.42 : 0.3;
  p.cyl([0, h / 2, 0], [big ? 0.42 : 0.32, h, big ? 0.42 : 0.32], big ? "pot" : "potGrey");
  const leaves = big ? 6 : 4;
  for (let i = 0; i < leaves; i++) {
    const q = p.at(0, 0, 0, (i * Math.PI * 2) / leaves);
    q.box([0, h + (big ? 0.34 : 0.22), 0.1], [0.16, big ? 0.7 : 0.45, 0.03], i % 2 ? "leaf2" : "leaf", 0.4);
  }
  p.box([0, h + 0.1, 0], [0.12, 0.2, 0.12], "leaf");
}

// A black pendant lamp on a cord from the beams.
export function pendant(p: Pen) {
  p.box([0, 2.33, 0], [0.02, 0.8, 0.02], "dark");
  p.cyl([0, 2.0, 0], [0.16, 0.1, 0.16], "dark");
  p.cyl([0, 1.92, 0], [0.42, 0.14, 0.42], "dark");
  p.cyl([0, 1.84, 0], [0.3, 0.03, 0.3], "glow");
}

// A tan leather booth against a wall: bench, tufted back, two arms. Back edge at the pen's z.
export function booth(p: Pen, width: number) {
  p.box([0, 0.22, 0.28], [width, 0.44, 0.56], "leather");
  p.box([0, 0.48, 0.3], [width - 0.1, 0.08, 0.46], "leatherDark");
  p.box([0, 0.8, 0.07], [width, 0.7, 0.14], "leather");
  for (let x = -width / 2 + 0.3; x < width / 2; x += 0.35) p.box([x, 0.8, 0.15], [0.02, 0.6, 0.02], "leatherDark");
  for (const s of [-1, 1]) p.box([s * (width / 2 - 0.06), 0.6, 0.3], [0.12, 0.34, 0.56], "leather");
}
