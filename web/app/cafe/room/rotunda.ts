import type { Pen } from "./block";

const DRUM_RADIUS = 1.1;
const DRUM_HEIGHT = 1.25;
const COLUMN_HEIGHT = 1.0;
const PODIUM = 0.25;
const PORTICO_DEPTH = 0.7;
const COLUMNS = 6;

export const ROTUNDA = { x: -0.6, z: -10.0, lawnWidth: 3.6, lawnFront: -7.75, raise: 0.7, lawnBack: -12.4 } as const;

function dome(p: Pen, y: number) {
  const layers: [number, number][] = [[2.0, 0.22], [1.7, 0.2], [1.3, 0.2], [0.8, 0.18]];
  let top = y;
  for (const [diameter, height] of layers) {
    p.cyl([0, top + height / 2, 0], [diameter, height, diameter], "white");
    top += height;
  }
  p.cyl([0, top + 0.04, 0], [0.5, 0.08, 0.5], "white");
  p.cyl([0, top + 0.12, 0], [0.3, 0.08, 0.3], "glass");
}

function portico(p: Pen) {
  const front = DRUM_RADIUS;
  const end = front + PORTICO_DEPTH;
  p.box([0, PODIUM / 2, end / 2], [2.4, PODIUM, end], "kerb");
  p.cyl([0, PODIUM / 2, 0], [DRUM_RADIUS * 2 + 0.3, PODIUM, DRUM_RADIUS * 2 + 0.3], "kerb");
  for (let i = 0; i < COLUMNS; i++) {
    const x = -0.85 + (i * 1.7) / (COLUMNS - 1);
    p.cyl([x, PODIUM + COLUMN_HEIGHT / 2, end - 0.08], [0.1, COLUMN_HEIGHT, 0.1], "white");
  }
  const beamY = PODIUM + COLUMN_HEIGHT + 0.06;
  p.box([0, beamY, front + PORTICO_DEPTH / 2 - 0.07], [2.1, 0.12, PORTICO_DEPTH + 0.14], "white");
  const widths = [2.1, 1.7, 1.3, 0.9, 0.5];
  widths.forEach((w, k) => {
    const y = beamY + 0.11 + k * 0.1;
    p.box([0, y, front + PORTICO_DEPTH / 2 - 0.07], [w, 0.1, PORTICO_DEPTH + 0.14], "white");
    if (k < 4) p.box([0, y, end + 0.005], [w - 0.25, 0.1, 0.04], "cream");
  });
  for (let i = 0; i < 3; i++) {
    const depth = 0.12;
    const top = PODIUM - (i + 1) * 0.08;
    p.box([0, top / 2, end + 0.1 + i * depth + depth / 2], [2.4 + 0.2 * (i + 1), top, depth], "kerb");
  }
}

export function rotunda(p: Pen) {
  const r = p.at(ROTUNDA.x, ROTUNDA.raise, ROTUNDA.z);
  const x0 = ROTUNDA.x - ROTUNDA.lawnWidth / 2 - 0.4;
  const x1 = ROTUNDA.x + ROTUNDA.lawnWidth / 2 + 0.4;
  p.slab(x0, x1, -0.19, ROTUNDA.raise, ROTUNDA.lawnBack, ROTUNDA.lawnFront, "leaf2");
  r.cyl([0, PODIUM + DRUM_HEIGHT / 2, 0], [DRUM_RADIUS * 2, DRUM_HEIGHT, DRUM_RADIUS * 2], "brick");
  r.cyl([0, PODIUM + 0.5, 0], [DRUM_RADIUS * 2 + 0.06, 0.08, DRUM_RADIUS * 2 + 0.06], "white");
  r.cyl([0, PODIUM + DRUM_HEIGHT + 0.06, 0], [DRUM_RADIUS * 2 + 0.2, 0.12, DRUM_RADIUS * 2 + 0.2], "white");
  dome(r, PODIUM + DRUM_HEIGHT + 0.12);
  portico(r);
}
