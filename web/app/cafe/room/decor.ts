import { COUNTER, COUNTER_HERBS, RUG, UMBRELLA_STAND, variant, type ShelfKind } from "@/lib/cafe/layout";
import { Pen } from "./block";
import type { ColourName } from "./colours";
import { tablePlant } from "./furniture";

const SPINES: ColourName[] = ["red", "navy", "teal", "mustard", "paper", "sage", "terracotta", "lilac"];

export function shelfOf(p: Pen, x: number, y: number, kind: ShelfKind) {
  p.box([x, y, 0.12], [0.8, 0.04, 0.24], "woodDark");
  p.box([x - 0.3, y - 0.06, 0.03], [0.03, 0.08, 0.05], "dark");
  p.box([x + 0.3, y - 0.06, 0.03], [0.03, 0.08, 0.05], "dark");
  if (kind === "cups") {
    for (let i = 0; i < 4; i++) {
      const cx = x - 0.28 + i * 0.19;
      p.box([cx, y + 0.05, 0.12], [0.09, 0.07, 0.09], variant(["white", "teal", "cream", "white"] as const, i));
      if (i % 2) p.box([cx, y + 0.11, 0.12], [0.08, 0.05, 0.08], "white");
    }
    p.cyl([x + 0.3, y + 0.12, 0.1], [0.09, 0.2, 0.09], "terracotta");
  } else if (kind === "beans") {
    for (let i = 0; i < 3; i++) {
      const cx = x - 0.25 + i * 0.17;
      p.cyl([cx, y + 0.1, 0.12], [0.11, 0.18, 0.11], i % 2 ? "choc" : "pastry");
      p.cyl([cx, y + 0.21, 0.12], [0.12, 0.03, 0.12], "dark");
    }
    p.box([x + 0.27, y + 0.12, 0.12], [0.12, 0.22, 0.06], "cream");
    p.box([x + 0.27, y + 0.14, 0.152], [0.07, 0.06, 0.01], "red");
  } else if (kind === "books") {
    for (let i = 0; i < 7; i++) {
      const h = 0.18 + ((i * 5) % 4) * 0.025;
      p.box([x - 0.32 + i * 0.06, y + 0.02 + h / 2, 0.12], [0.045, h, 0.16], variant(SPINES, i * 3));
    }
    p.box([x + 0.15, y + 0.04, 0.12], [0.2, 0.04, 0.16], "paper");
    p.box([x + 0.15, y + 0.08, 0.12], [0.18, 0.04, 0.15], "navy");
    tablePlant(p.at(x + 0.28, 0, 0.12), "succulent", y + 0.02);
  } else {
    for (let i = 0; i < 4; i++) {
      const cx = x - 0.28 + i * 0.19;
      const h = 0.14 + (i % 2) * 0.08;
      p.cyl([cx, y + 0.02 + h / 2, 0.12], [0.1, h, 0.1], variant(["pastry", "cream", "sageLight", "choc"] as const, i));
      p.cyl([cx, y + 0.04 + h, 0.12], [0.11, 0.03, 0.11], "steelLight");
    }
  }
}

export function menuBoard(p: Pen, x: number, y: number, w: number, h: number) {
  p.box([x - w * 0.3, y + h / 2 + 0.12, 0.03], [0.015, 0.24, 0.015], "dark");
  p.box([x + w * 0.3, y + h / 2 + 0.12, 0.03], [0.015, 0.24, 0.015], "dark");
  p.box([x, y, 0.03], [w + 0.08, h + 0.08, 0.04], "wood");
  p.box([x, y, 0.055], [w, h, 0.02], "board");
  p.box([x, y + h * 0.36, 0.07], [w * 0.6, 0.05, 0.01], "orange");
  for (let i = 0; i < 5; i++) {
    p.box([x - w * 0.12, y + h * 0.2 - i * h * 0.14, 0.07], [w * (0.4 + (i % 3) * 0.1), 0.03, 0.01], "chalk");
    p.box([x + w * 0.32, y + h * 0.2 - i * h * 0.14, 0.07], [w * 0.14, 0.03, 0.01], "chalk");
  }
}

export function clock(p: Pen, z: number, y: number, size: number) {
  p.box([z, y, 0.03], [size + 0.06, size + 0.06, 0.05], "woodDark");
  p.box([z, y, 0.058], [size, size, 0.01], "paper");
  for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) p.box([z + dx * size * 0.4, y + dy * size * 0.4, 0.068], [0.025, 0.025, 0.01], "dark");
  p.box([z, y + size * 0.15, 0.07], [0.02, size * 0.34, 0.01], "dark");
  p.box([z + size * 0.12, y, 0.072], [size * 0.28, 0.02, 0.01], "red");
}

const PRINT_SETS: ColourName[][] = [["leaf", "orange", "red"], ["navy", "cream", "teal"], ["pink", "mustard", "sage"], ["terracotta", "sky", "leafDark"]];

export function print(p: Pen, x: number, y: number, w: number, h: number, i: number) {
  const [a, b, c] = variant(PRINT_SETS, i);
  p.box([x, y, 0.02], [w + 0.07, h + 0.07, 0.04], i % 2 ? "dark" : "woodDark");
  p.box([x, y, 0.045], [w, h, 0.02], "paper");
  p.box([x - w * 0.15, y + h * 0.12, 0.058], [w * 0.5, h * 0.4, 0.01], a);
  p.box([x + w * 0.2, y - h * 0.15, 0.058], [w * 0.4, h * 0.3, 0.01], b);
  p.box([x + w * 0.1, y + h * 0.28, 0.062], [w * 0.2, h * 0.16, 0.01], c);
}

export function windowPots(p: Pen, centre: number, y: number, i: number) {
  p.box([centre, y + 0.03, 0.1], [0.5, 0.08, 0.1], "woodDark");
  for (let k = 0; k < 4; k++) {
    const cx = centre - 0.18 + k * 0.12;
    if ((i + k) % 3 === 0) p.box([cx, y + 0.12, 0.1], [0.07, 0.1, 0.07], "pink");
    else if ((i + k) % 3 === 1) p.box([cx, y + 0.12, 0.1], [0.07, 0.1, 0.07], "leafLight");
    else p.box([cx, y + 0.12, 0.1], [0.07, 0.1, 0.07], "mustard");
    p.box([cx, y + 0.075, 0.1], [0.025, 0.04, 0.025], "leaf");
  }
}

export function stringLights(wire: Pen, bulbs: Pen, x0: number, x1: number, y: number, sag: number) {
  const n = 9;
  for (let i = 0; i <= n * 2; i++) {
    const t = i / (n * 2);
    const x = x0 + (x1 - x0) * t;
    const yy = y - sag * 4 * t * (1 - t);
    if (i % 2 === 0) bulbs.box([x, yy - 0.04, 0.05], [0.04, 0.06, 0.04], variant(["glow", "orange", "glow", "pink"] as const, i / 2));
    else wire.box([x, yy, 0.04], [Math.abs(x1 - x0) / (n * 2) + 0.01, 0.012, 0.012], "dark");
  }
}

export function rug(p: Pen) {
  const { x, z, width: w, depth: d } = RUG;
  p.box([x, 0.01, z], [w, 0.016, d], "navy");
  p.box([x, 0.019, z], [w - 0.2, 0.016, d - 0.2], "cream");
  p.box([x, 0.027, z], [w - 0.4, 0.016, d - 0.4], "terracotta");
  for (let i = 0; i < 5; i++) p.box([x - w / 2 + 0.5 + i * ((w - 1) / 4), 0.036, z], [0.1, 0.012, d - 0.6], i % 2 ? "mustard" : "navy");
  p.box([x, 0.036, z], [w - 0.6, 0.012, 0.08], "cream");
}

export function umbrellaStand(p: Pen) {
  const s = p.at(UMBRELLA_STAND.x, 0, UMBRELLA_STAND.z);
  s.cyl([0, 0.25, 0], [0.26, 0.5, 0.26], "dark");
  s.cyl([0, 0.5, 0], [0.22, 0.02, 0.22], "steel");
  const set: [number, number, ColourName][] = [[-0.05, -0.02, "red"], [0.04, 0.03, "navy"], [0.0, -0.06, "mustard"]];
  set.forEach(([x, z, c], i) => {
    s.cyl([x, 0.72 + i * 0.04, z], [0.025, 0.5, 0.025], "woodDark");
    s.box([x, 0.98 + i * 0.04, z], [0.06, 0.08, 0.06], c);
  });
  s.box([0.1, 0.62, 0.0], [0.03, 0.3, 0.03], "steel");
}

export function counterExtras(p: Pen) {
  const { pastryCase: pc } = COUNTER;
  const top = pc.height;
  const cx = (pc.x0 + pc.x1) / 2;
  p.cyl([cx - 0.3, top + 0.05, pc.z], [0.3, 0.1, 0.3], "cream");
  p.glassCyl([cx - 0.3, top + 0.17, pc.z], [0.28, 0.16, 0.28]);
  p.cyl([cx - 0.3, top + 0.15, pc.z], [0.2, 0.08, 0.2], "pink");
  p.glassCyl([cx + 0.45, top + 0.1, pc.z], [0.12, 0.2, 0.12]);
  p.cyl([cx + 0.45, top + 0.05, pc.z], [0.1, 0.08, 0.1], "mustard");
  p.box([cx + 0.1, top + 0.12, pc.z - 0.15], [0.14, 0.2, 0.04], "dark");
  p.box([cx + 0.1, top + 0.12, pc.z - 0.128], [0.1, 0.14, 0.01], "chalk");
  COUNTER_HERBS.forEach(([x, z], i) => tablePlant(p.at(x, 0, z), variant(["herb", "succulent"] as const, i), COUNTER.height));
}
