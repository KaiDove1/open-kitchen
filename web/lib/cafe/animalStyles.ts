import type { Part, Shape, Vec } from "@/lib/cafe/characterStyles";

const INK = "#15101c";
const PI = Math.PI;

type SpeciesKey = "fox" | "bear" | "cat" | "rabbit" | "owl" | "raccoon" | "otter" | "dog" | "panda" | "frog";
type EyeKind = "dot" | "pixel" | "button" | "sparkle" | "googly" | "glow" | "brow";
type Pal = { top: string; bottom: string; apron: string; accent: string; shoe: string };

type Species = {
  fur: string;
  light: string;
  dark: string;
  ear: "point" | "round" | "long" | "floppy" | "tuft" | "small" | "bulge";
  earTall?: number;
  earC?: string;
  earInner: string;
  snout: "tiny" | "short" | "long" | "beak" | "mouth" | "wide";
  snoutLen?: number;
  nose: string;
  tail: "bush" | "long" | "puff" | "stub" | "ringed" | "thick" | "wag" | "feather" | "none";
  tailTip?: string;
  mark?: "mask" | "eyepatch" | "disc" | "cheek" | "patch" | "stripe";
  markC?: string;
  pawC?: string;
  hs: [number, number];
  bs: number;
};

const SPECIES: Record<SpeciesKey, Species> = {
  fox: { fur: "#e8742e", light: "#f8ead6", dark: "#3a2418", ear: "point", earTall: 1.15, earInner: "#3a2418", snout: "long", snoutLen: 1.1, nose: "#1a1a1a", tail: "bush", tailTip: "#f8ead6", mark: "cheek", markC: "#f8ead6", hs: [0.95, 0.92], bs: 0.95 },
  bear: { fur: "#8a5a3b", light: "#d2a97c", dark: "#3a2415", ear: "round", earInner: "#d2a97c", snout: "short", nose: "#1a1010", tail: "stub", hs: [1.08, 1], bs: 1.18 },
  cat: { fur: "#9aa5b1", light: "#e9edf2", dark: "#4a5260", ear: "point", earTall: 0.9, earInner: "#f4a6b8", snout: "tiny", nose: "#f08aa0", tail: "long", tailTip: "#4a5260", mark: "stripe", markC: "#68727f", hs: [1, 0.94], bs: 0.9 },
  rabbit: { fur: "#efe9e0", light: "#ffffff", dark: "#8a7f78", ear: "long", earInner: "#f4b6c2", snout: "tiny", nose: "#f08aa0", tail: "puff", hs: [0.92, 0.98], bs: 0.92 },
  owl: { fur: "#8b6b4a", light: "#ead9b4", dark: "#4a3320", ear: "tuft", earInner: "#4a3320", snout: "beak", nose: "#f2b632", tail: "feather", mark: "disc", markC: "#ead9b4", hs: [1.1, 1.02], bs: 1 },
  raccoon: { fur: "#7e848e", light: "#e8eaec", dark: "#2a2d33", ear: "round", earInner: "#e8eaec", snout: "short", nose: "#111111", tail: "ringed", tailTip: "#2a2d33", mark: "mask", markC: "#2a2d33", hs: [1.05, 0.95], bs: 1.05 },
  otter: { fur: "#7a5238", light: "#e0c7a4", dark: "#3a2415", ear: "small", earInner: "#3a2415", snout: "wide", nose: "#1a1010", tail: "thick", hs: [1, 0.92], bs: 0.95 },
  dog: { fur: "#d9a566", light: "#f7e6c8", dark: "#7a4a22", ear: "floppy", earInner: "#7a4a22", snout: "long", snoutLen: 0.8, nose: "#111111", tail: "wag", tailTip: "#f7e6c8", mark: "patch", markC: "#7a4a22", hs: [1, 1], bs: 1 },
  panda: { fur: "#f4f4f2", light: "#ffffff", dark: "#202026", ear: "round", earC: "#202026", earInner: "#202026", snout: "short", nose: "#111111", tail: "stub", mark: "eyepatch", markC: "#202026", pawC: "#202026", hs: [1.12, 1.02], bs: 1.15 },
  frog: { fur: "#6fbf5a", light: "#e8f2b0", dark: "#2f6b2f", ear: "bulge", earInner: "#2f6b2f", snout: "mouth", nose: "#2f6b2f", tail: "none", hs: [1.2, 0.8], bs: 1 },
};

type Look = {
  blob: "s" | "b" | "d" | "k";
  head: "s" | "b" | "bi" | "d";
  body: Shape;
  leg: Shape;
  arm: Shape;
  hw: number;
  hh: number;
  hd: number;
  bw: number;
  bh: number;
  bd: number;
  legH: number;
  legW: number;
  armW: number;
  flat?: number;
  outline?: "ink" | "paper";
  apron: "short" | "round" | "long" | "vee";
  eye: EyeKind;
  earScale: number;
  tailScale: number;
  snoutScale: number;
  stepped?: boolean;
  stitches?: boolean;
  blush?: boolean;
  lumpy?: boolean;
  foreArm?: boolean;
  shoulders?: boolean;
  neonC?: string[];
  pal: Pal[];
};

function shade(c: string, k: number): string {
  const n = parseInt(c.slice(1), 16);
  const ch = (s: number) => Math.min(255, Math.max(0, Math.round(((n >> s) & 255) * k))).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function neonSpecies(sp: Species, c: string): Species {
  return { ...sp, fur: "#15112b", light: c, dark: c, earC: "#15112b", earInner: c, nose: c, markC: c, tailTip: c, pawC: "#15112b" };
}

const part = (s: Shape, p: Vec, z: Vec, c: string, r?: Vec): Part => (r ? { s, p, z, c, r } : { s, p, z, c });

function buildAnimal(look: Look, key: SpeciesKey, role: number, seed: number): Part[] {
  const base = SPECIES[key];
  const neon = look.neonC ? look.neonC[role] : undefined;
  const sp = neon ? neonSpecies(base, neon) : base;
  const pal = look.pal[role];
  const f = look.flat ?? 0;
  const rnd = rng(seed);
  const hw = look.hw * sp.hs[0];
  const hh = look.hh * sp.hs[1];
  const hd = f ? f : look.hd * sp.hs[0];
  const bw = look.bw * sp.bs;
  const bh = look.bh;
  const bd = f ? f : look.bd;
  const { legH, legW, armW } = look;
  const D = (v: number) => (f ? f : v);
  const bt = legH + bh;
  const hy = bt + hh / 2 + (look.head === "s" ? -hh * 0.08 : look.head === "bi" ? 0.02 : 0);
  const top = hy + hh / 2;
  const ex = hw * 0.22;
  const zf = f ? f / 2 : bd / 2;
  const roundHead = look.head === "s" && !f;
  const out: Part[] = [];
  const add = (...p: Part[]) => out.push(...p);
  const box = (p: Vec, z: Vec, c: string, r?: Vec) => part("b", p, z, c, r);

  const blob = (p: Vec, z: Vec, c: string, r?: number): Part => {
    if (look.blob === "d") return part("c", p, [z[0], f, z[1]], c, [PI / 2, r ?? 0, 0]);
    if (look.blob === "b") return part("b", p, z, c);
    return part(look.blob, p, z, c, r ? [0, 0, r] : undefined);
  };
  const spike = (p: Vec, z: Vec, c: string, r?: number): Part => {
    if (look.blob === "b") return part("b", p, z, c);
    return part("k", p, z, c, r ? [0, 0, r] : undefined);
  };
  const limb = (shape: Shape, p: Vec, z: Vec, c: string): Part => (shape === "k" ? part("k", p, z, c, [PI, 0, 0]) : part(shape, p, z, c));

  const surf = (x: number, dy: number): number => {
    if (f) return f / 2;
    if (look.head === "s") return Math.sqrt(Math.max(0.25 - (x / hw) ** 2 - (dy / hh) ** 2, 0.02)) * hd;
    if (look.head === "bi") return Math.max(0.5 - (Math.abs(x) / hw) * 0.58, 0.08) * hd * Math.max(1 - Math.abs(dy) / (hh / 2), 0.1);
    return hd / 2;
  };
  const decal = (x: number, dy: number, w: number, h: number, c: string, t = 0.02): Part =>
    roundHead
      ? part("s", [x, hy + dy, surf(x, dy) + (t - 0.02) * 1.5], [w, h, hw * 0.16], c)
      : part("b", [x, hy + dy, surf(x, dy) + t / 2], [w, h, t], c);

  const bodyFront = (y: number): number => {
    if (f) return f / 2;
    if (look.body === "s") return Math.sqrt(Math.max(0.25 - ((y - legH - bh / 2) / bh) ** 2, 0.02)) * bd;
    if (look.body === "k") return Math.max((0.6 * bd * (y - legH)) / bh, 0.05);
    return bd / 2;
  };

  const frame = (cx: number, cy: number, w: number, h: number, c: string) => {
    for (const z of [f / 2 + 0.012, -f / 2 - 0.012]) {
      add(box([cx, cy + h / 2, z], [w + 0.03, 0.03, 0.03], c), box([cx, cy - h / 2, z], [w + 0.03, 0.03, 0.03], c));
      add(box([cx - w / 2, cy, z], [0.03, h, 0.03], c), box([cx + w / 2, cy, z], [0.03, h, 0.03], c));
    }
  };

  const lx = bw * (look.body === "k" ? 0.2 : 0.22);
  for (const s of [-1, 1]) {
    add(limb(look.leg, [s * lx, legH / 2, 0], [legW, legH, f ? f : legW], pal.bottom));
    const shoeShape: Shape = look.blob === "s" ? "s" : "b";
    add(part(shoeShape, [s * lx, 0.04, f ? 0.012 : legW * 0.3], [legW * 1.2, 0.08, f ? f : legW * 1.6], pal.shoe));
    if (neon) frame(s * lx, legH / 2, legW, legH, neon);
  }

  add(limb(look.body, [0, legH + bh / 2, 0], look.body === "k" ? [bw * 1.2, bh, bd * 1.2] : [bw, bh, bd], pal.top));
  if (neon) frame(0, legH + bh / 2, bw, bh, neon);
  if (look.shoulders) for (const s of [-1, 1]) add(part("s", [s * bw * 0.5, bt - 0.04, 0], [armW * 1.5, armW * 1.4, armW * 1.4], pal.top));

  const armTop = bt - (look.body === "s" ? bh * 0.1 : 0.02);
  const ah = bh * 0.8;
  const handShape: Shape = look.blob === "s" ? "s" : "b";
  const paw = sp.pawC ?? sp.fur;
  const armX = (s: number) => s * (look.body === "s" ? bw * 0.42 + armW * 0.5 : look.body === "k" ? bw * 0.55 + armW * 0.3 : bw / 2 + armW / 2);
  const armD = f ? f : armW;
  for (const s of [-1, 1]) {
    const x = armX(s);
    if (look.foreArm) {
      add(limb(look.arm, [x, armTop - ah * 0.25, 0], [armW * 1.1, ah * 0.5, armD * 1.1], pal.top));
      add(limb(look.arm, [x, armTop - ah * 0.75, 0], [armW * 0.9, ah * 0.5, f ? f : armW * 0.9], sp.fur));
    } else {
      add(limb(look.arm, [x, armTop - ah / 2, 0], [armW, ah, armD], pal.top));
      if (neon) frame(x, armTop - ah / 2, armW, ah, neon);
    }
    add(part(handShape, [x, armTop - ah, 0], [armW * 1.2, armW * 1.2, f ? f : armW * 1.2], paw));
  }

  if (look.head === "bi") {
    add(part("k", [0, hy + hh * 0.25, 0], [hw, hh * 0.5, hd], sp.fur));
    add(part("k", [0, hy - hh * 0.25, 0], [hw, hh * 0.5, hd], sp.fur, [PI, 0, 0]));
  } else if (look.head === "d") {
    add(part("c", [0, hy, 0], [hw, f, hh], sp.fur, [PI / 2, 0, 0]));
  } else {
    add(part(look.head, [0, hy, 0], [hw, hh, hd], sp.fur));
  }
  if (neon) frame(0, hy, hw, hh, neon);

  switch (look.apron) {
    case "short":
      add(box([0, legH + bh * 0.36, zf + 0.015], [bw * 0.88, bh * 0.68, 0.03], pal.apron));
      add(box([0, bt - bh * 0.1, zf + 0.015], [bw * 0.38, bh * 0.3, 0.03], pal.apron));
      add(box([0, legH + bh * 0.2, zf + 0.035], [bw * 0.34, bh * 0.18, 0.02], pal.accent));
      if (neon) frame(0, legH + bh * 0.36, bw * 0.88, bh * 0.68, pal.apron);
      break;
    case "round":
      add(part("s", [0, legH + bh * 0.42, bd * 0.18], [bw * 0.86, bh * 0.7, bd * 0.9], pal.apron));
      add(part("s", [0, legH + bh * 0.28, bd * 0.52], [bw * 0.3, bh * 0.2, bd * 0.2], pal.accent));
      break;
    case "long":
      add(box([0, legH * 0.7, zf + 0.02], [bw * 1.2, legH * 0.62, 0.03], pal.apron));
      add(box([0, bt - bh * 0.28, zf + 0.02], [bw * 0.55, bh * 0.5, 0.03], pal.apron));
      add(box([0, legH + 0.02, 0], [bw * 1.05, 0.05, bd * 1.12], pal.accent));
      break;
    case "vee":
      add(part("k", [0, legH + bh * 0.5, bd * 0.2], [bw * 0.85, bh * 0.95, bd], pal.apron, [PI, 0, 0]));
      break;
  }

  const tilt = look.blob === "b" ? undefined : 1;
  const fz = f ? 0.012 : hd * 0.05;
  const ey = f ? 0.012 : 0;
  const es = look.earScale;
  for (const s of [-1, 1]) {
    switch (sp.ear) {
      case "point": {
        const eh = hw * 0.46 * es * (sp.earTall ?? 1);
        add(spike([s * hw * 0.32, top + eh * 0.28, 0], [hw * 0.32, eh, D(hw * 0.18)], sp.fur, tilt ? -s * 0.18 : undefined));
        add(spike([s * hw * 0.32, top + eh * 0.22, fz], [hw * 0.17, eh * 0.62, f ? f + 0.015 : hw * 0.08], sp.earInner, tilt ? -s * 0.18 : undefined));
        break;
      }
      case "round":
        add(blob([s * hw * 0.4, top - hh * 0.04, 0], [hw * 0.34 * es, hw * 0.34 * es, D(hw * 0.2)], sp.earC ?? sp.fur));
        add(blob([s * hw * 0.4, top - hh * 0.04, f ? ey : hd * 0.05], [hw * 0.18 * es, hw * 0.18 * es, f ? f + 0.015 : hw * 0.1], sp.earInner));
        break;
      case "long": {
        const eh = hw * 0.8 * es;
        add(blob([s * hw * 0.22, top + eh * 0.42, -0.01], [hw * 0.2, eh, D(hw * 0.13)], sp.fur, tilt ? -s * 0.12 : undefined));
        add(blob([s * hw * 0.22, top + eh * 0.4, fz], [hw * 0.1, eh * 0.7, f ? f + 0.015 : hw * 0.08], sp.earInner, tilt ? -s * 0.12 : undefined));
        break;
      }
      case "floppy":
        add(blob([s * hw * 0.55, hy + hh * 0.08, 0], [hw * 0.22, hh * 0.52, D(hw * 0.36)], sp.dark, tilt ? s * 0.15 : undefined));
        break;
      case "tuft":
        add(spike([s * hw * 0.38, top + hw * 0.06, 0], [hw * 0.22, hw * 0.34 * es, D(hw * 0.16)], sp.dark, tilt ? -s * 0.45 : undefined));
        break;
      case "small":
        add(blob([s * hw * 0.42, top - hh * 0.02, 0], [hw * 0.18, hw * 0.18, D(hw * 0.1)], sp.fur));
        break;
      case "bulge": {
        const white = look.eye === "glow" ? sp.light : "#ffffff";
        add(blob([s * hw * 0.3, top - hh * 0.02, f ? 0 : hd * 0.02], [hw * 0.36, hw * 0.36, D(hw * 0.34)], sp.fur));
        add(blob([s * hw * 0.3, top - hh * 0.02, f ? f / 2 + 0.01 : hd * 0.2], [hw * 0.24, hw * 0.24, D(hw * 0.14)], white));
        add(blob([s * hw * 0.3, top - hh * 0.02, f ? f / 2 + 0.02 : hd * 0.27], [hw * 0.11, hw * 0.13, D(hw * 0.06)], INK));
        break;
      }
    }
  }

  switch (sp.mark) {
    case "mask":
      add(decal(0, hh * 0.03, hw * 0.92, hh * 0.24, sp.markC ?? sp.dark));
      add(decal(0, hh * 0.3, hw * 0.12, hh * 0.18, sp.light));
      break;
    case "eyepatch":
      for (const s of [-1, 1]) add(decal(s * ex, hh * 0.02, hw * 0.26, hh * 0.32, sp.markC ?? sp.dark));
      break;
    case "disc":
      for (const s of [-1, 1]) add(decal(s * ex * 1.05, hh * 0.04, hw * 0.44, hh * 0.44, sp.markC ?? sp.light));
      break;
    case "cheek":
      for (const s of [-1, 1]) add(decal(s * hw * 0.3, -hh * 0.2, hw * 0.3, hh * 0.22, sp.markC ?? sp.light));
      break;
    case "patch":
      add(decal(-ex, hh * 0.03, hw * 0.3, hh * 0.36, sp.markC ?? sp.dark));
      break;
    case "stripe":
      for (const x of [-0.13, 0, 0.13]) add(decal(x * hw, hh * 0.32, hw * 0.05, hh * 0.16, sp.markC ?? sp.dark));
      break;
  }

  const sy = -hh * 0.16;
  const sl = (sp.snoutLen ?? 1) * look.snoutScale;
  switch (sp.snout) {
    case "tiny":
      add(decal(0, sy, hw * 0.34, hh * 0.18, sp.light));
      add(part("s", [0, hy + sy + hh * 0.07, surf(0, sy) + 0.03], [hw * 0.1, hw * 0.07, hw * 0.06], sp.nose));
      break;
    case "short":
      add(blob([0, hy + sy, surf(0, sy) + hw * 0.04], [hw * 0.42, hh * 0.3, D(hw * 0.2)], sp.light));
      add(part(look.blob === "s" ? "s" : "b", [0, hy + sy + hh * 0.1, surf(0, sy) + hw * 0.15 + (f ? 0.02 : 0)], [hw * 0.13, hw * 0.1, f ? f : hw * 0.07], sp.nose));
      break;
    case "long": {
      const L = hw * 0.5 * sl;
      if (f) {
        add(box([0, hy + sy, f / 2 + 0.014], [hw * 0.5 * sl, hh * 0.3, 0.028], sp.light));
        add(box([0, hy + sy + hh * 0.09, f / 2 + 0.03], [hw * 0.15, hh * 0.1, 0.03], sp.nose));
      } else if (look.blob === "k") {
        add(part("k", [0, hy + sy, surf(0, sy) + L * 0.35], [hw * 0.36, L, hw * 0.36], sp.light, [PI / 2, 0, 0]));
        add(part("b", [0, hy + sy, surf(0, sy) + L * 0.85], [hw * 0.12, hw * 0.1, hw * 0.1], sp.nose));
      } else {
        add(part(look.blob === "b" ? "b" : "s", [0, hy + sy, surf(0, sy) + L * 0.3], [hw * 0.32, hh * 0.26, L], sp.light));
        add(part(look.blob === "b" ? "b" : "s", [0, hy + sy + hh * 0.04, surf(0, sy) + L * 0.75], [hw * 0.14, hw * 0.11, hw * 0.1], sp.nose));
      }
      break;
    }
    case "beak":
      if (f) add(part("k", [0, hy + sy * 0.4, f / 2 + 0.02], [hw * 0.24, hh * 0.3, 0.03], sp.nose, [0, 0, PI]));
      else add(part("k", [0, hy - hh * 0.02, surf(0, 0) + hw * 0.1], [hw * 0.22, hw * 0.3, hw * 0.22], sp.nose, [PI / 2, 0, 0]));
      break;
    case "mouth":
      add(decal(0, -hh * 0.2, hw * 0.7, hh * 0.05, INK, 0.03));
      for (const s of [-1, 1]) add(decal(s * hw * 0.08, hh * 0.0, hw * 0.04, hh * 0.05, sp.nose, 0.03));
      break;
    case "wide":
      add(blob([0, hy + sy, surf(0, sy) + hw * 0.04], [hw * 0.6, hh * 0.28, D(hw * 0.2)], sp.light));
      add(part("s", [0, hy + sy + hh * 0.08, surf(0, sy) + hw * 0.14 + (f ? 0.02 : 0)], [hw * 0.14, hw * 0.1, f ? f : hw * 0.08], sp.nose));
      for (const s of [-1, 1]) for (const dy of [-0.04, 0.02]) add(decal(s * hw * 0.17, sy + hh * dy * 2, hw * 0.035, hw * 0.035, sp.dark, 0.05));
      break;
  }

  if (sp.mark !== "disc" && sp.ear !== "bulge") {
    const white = look.eye === "glow" ? sp.light : "#ffffff";
    for (const s of [-1, 1]) {
      const x = s * ex;
      const dy = hh * 0.04;
      switch (look.eye) {
        case "dot":
          add(decal(x, dy, hw * 0.1, hh * 0.14, INK, 0.035));
          break;
        case "pixel":
          add(decal(x, dy, hw * 0.15, hh * 0.2, INK, 0.035), decal(x - hw * 0.025, dy + hh * 0.05, hw * 0.05, hw * 0.05, "#ffffff", 0.05));
          break;
        case "button":
          add(part("s", [x, hy + dy, surf(x, dy) + hw * 0.03], [hw * 0.2, hw * 0.2, hw * 0.12], INK));
          add(part("s", [x - hw * 0.04, hy + dy + hw * 0.05, surf(x, dy) + hw * 0.08], [hw * 0.06, hw * 0.06, hw * 0.04], "#ffffff"));
          break;
        case "sparkle":
          add(part("s", [x, hy + dy, surf(x, dy) + 0.02], [hw * 0.2, hh * 0.28, hw * 0.1], "#ffffff"));
          add(part("s", [x, hy + dy, surf(x, dy) + 0.05], [hw * 0.15, hh * 0.22, hw * 0.08], INK));
          add(part("s", [x - hw * 0.03, hy + dy + hh * 0.06, surf(x, dy) + 0.09], [hw * 0.06, hw * 0.06, hw * 0.04], "#ffffff"));
          add(part("s", [x + hw * 0.03, hy + dy - hh * 0.05, surf(x, dy) + 0.09], [hw * 0.03, hw * 0.03, hw * 0.03], "#ffffff"));
          break;
        case "googly": {
          const r = hw * (s < 0 ? 0.3 : 0.23);
          add(part("s", [x, hy + dy + (s < 0 ? 0.02 : 0), surf(x, dy) + hw * 0.06], [r, r, hw * 0.16], "#ffffff"));
          add(part("s", [x + s * hw * 0.02, hy + dy - hw * 0.02, surf(x, dy) + hw * 0.13], [r * 0.45, r * 0.45, hw * 0.08], INK));
          break;
        }
        case "glow":
          add(decal(x, dy, hw * 0.18, hh * 0.22, sp.light, 0.04));
          break;
        case "brow":
          add(decal(x, dy, hw * 0.17, hh * 0.16, white, 0.03), decal(x, dy, hw * 0.08, hh * 0.12, INK, 0.045));
          add(part("b", [x, hy + hh * 0.22, surf(x, hh * 0.22) + 0.025], [hw * 0.2, 0.022, 0.02], INK, [0, 0, s * 0.15]));
          break;
      }
    }
    if (look.blush) for (const s of [-1, 1]) add(decal(s * hw * 0.32, -hh * 0.08, hw * 0.14, hh * 0.1, "#ff8fa3", 0.03));
  } else if (sp.mark === "disc") {
    for (const s of [-1, 1]) {
      add(decal(s * ex * 1.05, hh * 0.04, hw * 0.26, hh * 0.28, sp.nose, 0.03));
      add(decal(s * ex * 1.05, hh * 0.04, hw * 0.14, hh * 0.16, INK, 0.045));
      add(decal(s * ex * 1.05 - hw * 0.03, hh * 0.09, hw * 0.05, hw * 0.05, "#ffffff", 0.06));
    }
  }

  const side = role === 1 ? 1 : -1;
  const ts = look.tailScale;
  const tb: Vec = [side * (bw * 0.5 + 0.03), legH + bh * 0.22, f ? 0 : -bd * 0.1];
  const tailAt = (ang: number, t: number): Vec => [tb[0] + side * Math.sin(ang) * t, tb[1] + Math.cos(ang) * t, tb[2]];
  const tailBlob = (ang: number, t: number, w: number, h: number, c: string) => blob(tailAt(ang, t), [w, h, D(w)], c, -side * ang);
  const steps = (n: number, w: number, c: string, tip: string) => {
    for (let i = 0; i < n; i++) add(box([tb[0] + side * 0.1 * i, tb[1] + 0.13 * i, tb[2]], [w - i * 0.015, 0.14, D(w)], i === n - 1 ? tip : c));
  };
  const tipC = sp.tailTip ?? sp.light;
  switch (sp.tail) {
    case "bush":
      if (look.stepped) steps(4, 0.17 * ts, sp.fur, tipC);
      else {
        const L = 0.42 * ts;
        add(tailBlob(0.9, L / 2, 0.22 * ts, L, sp.fur), tailBlob(0.9, L * 0.92, 0.16 * ts, 0.16 * ts, tipC));
      }
      break;
    case "ringed":
      if (look.stepped) steps(4, 0.17 * ts, sp.fur, tipC);
      else for (let i = 0; i < 4; i++) add(tailBlob(0.9, 0.1 * ts + i * 0.1 * ts, 0.2 * ts, 0.12 * ts, i % 2 === 0 ? sp.fur : sp.dark));
      break;
    case "long":
      if (look.stepped) steps(4, 0.07 * ts, sp.fur, tipC);
      else {
        add(part(look.blob === "b" ? "b" : "c", tailAt(0.55, 0.22 * ts), [0.06, 0.46 * ts, D(0.06)], sp.fur, look.blob === "b" ? undefined : [0, 0, -side * 0.55]));
        add(tailBlob(0.55, 0.46 * ts, 0.08, 0.08, tipC));
      }
      break;
    case "puff":
      add(blob([side * bw * 0.4, legH + bh * 0.1, f ? 0 : -bd * 0.4], [0.17 * ts, 0.17 * ts, D(0.17 * ts)], sp.light));
      break;
    case "stub":
      add(blob([side * bw * 0.38, legH + bh * 0.1, f ? 0 : -bd * 0.4], [0.11 * ts, 0.11 * ts, D(0.11 * ts)], sp.fur));
      break;
    case "thick":
      if (look.stepped) steps(4, 0.18 * ts, sp.fur, sp.dark);
      else add(spike(tailAt(1.15, 0.22 * ts), [0.2 * ts, 0.5 * ts, D(0.14)], sp.fur, -side * 1.15));
      break;
    case "wag":
      if (look.stepped) steps(3, 0.09 * ts, sp.fur, tipC);
      else {
        add(part(look.blob === "b" ? "b" : "c", tailAt(0.5, 0.17 * ts), [0.08, 0.36 * ts, D(0.08)], sp.fur, look.blob === "b" ? undefined : [0, 0, -side * 0.5]));
        add(tailBlob(0.5, 0.35 * ts, 0.1, 0.1, tipC));
      }
      break;
    case "feather":
      for (const i of [0, 1]) add(box([side * (bw * 0.28 + i * 0.05), legH * 0.55, f ? 0 : -bd * 0.45], [0.08, 0.22, D(0.04)], sp.dark));
      break;
    case "none":
      break;
  }

  const frontNeck = bodyFront(bt - 0.1) + 0.02;
  const handX = -side * armX(1);
  const handY = armTop - ah;
  if (role === 0) {
    add(look.body === "s" ? part("s", [0, bt - 0.05, 0], [bw * 0.78, 0.1, bd * 0.85], pal.accent) : box([0, bt - 0.03, 0], [bw * 1.05, 0.09, bd * 1.15], pal.accent));
    add(box([0, bt - 0.13, frontNeck + 0.01], [0.1, 0.1, 0.03], pal.accent, [0, 0, PI / 4]));
    add(box([0, legH + bh * 0.5, bodyFront(legH + bh * 0.5) + 0.05], [0.035, bh * 1.05, 0.02], "#5a3a22", [0, 0, 0.55]));
    add(part(handShape, [-(bw / 2 + 0.04), legH + bh * 0.12, f ? 0.03 : 0], [0.11, 0.13, f ? f : 0.1], "#5a3a22"));
  } else if (role === 1) {
    for (const s of [-1, 1]) add(part("k", [s * 0.055, bt - 0.1, frontNeck], [0.08, 0.1, 0.03], pal.accent, [0, 0, -s * PI / 2]));
    add(box([0, bt - 0.1, frontNeck + 0.01], [0.04, 0.04, 0.03], shade(pal.accent, 0.7)));
    add(box([bw * 0.2, bt - bh * 0.34, bodyFront(bt - bh * 0.34) + 0.045], [0.06, 0.06, 0.02], "#ffd166", [0, 0, PI / 4]));
    add(part("c", [handX, handY + 0.08, f ? 0.04 : armW], [0.09, 0.11, f ? 0.05 : 0.09], "#f6f1e8"));
    add(part("c", [handX, handY + 0.075, f ? 0.04 : armW], [0.095, 0.035, f ? 0.055 : 0.095], pal.accent));
  } else {
    const bridge = hh * 0.04;
    for (const s of [-1, 1]) {
      add(decal(s * ex, bridge, hw * 0.34, hh * 0.28, "#2a2a33", 0.025));
      add(decal(s * ex, bridge, hw * 0.26, hh * 0.2, "#bfe3f2", 0.03));
    }
    add(decal(0, bridge, hw * 0.12, hh * 0.04, "#2a2a33", 0.035));
    add(box([handX, handY + 0.05, f ? 0.04 : armW], [0.17, 0.23, 0.02], "#7a5230", [0, 0, 0.18]));
    add(box([handX, handY + 0.05, (f ? 0.04 : armW) + 0.015], [0.13, 0.18, 0.015], "#f6f1e8", [0, 0, 0.18]));
    add(box([-bw * 0.25, bt - bh * 0.3, bodyFront(bt - bh * 0.3) + 0.045], [0.07, 0.05, 0.02], pal.accent));
  }

  if (look.stitches) {
    for (let i = 0; i < 4; i++) add(box([0, legH + bh * 0.58 + i * bh * 0.08, bodyFront(legH + bh * 0.58) + bd * 0.25], [0.016, 0.035, 0.014], "#2a1d17"));
    for (const s of [-1, 1]) add(box([s * hw * 0.04, hy - hh * 0.3, surf(0, -hh * 0.3) + 0.03], [0.02, 0.035, 0.012], INK, [0, 0, s * 0.6]));
    add(part("s", [bw * 0.2, bt - bh * 0.22, bodyFront(bt - bh * 0.22) + bd * 0.5], [0.06, 0.06, 0.03], "#ffd166"));
  }

  if (look.lumpy) {
    for (let i = 0; i < 8; i++) {
      const x = (rnd() - 0.5) * hw * 0.8;
      const dy = (rnd() - 0.5) * hh * 0.8;
      const r = 0.05 + rnd() * 0.05;
      add(part("s", [x, hy + dy, surf(x, dy) - r * 0.2], [r, r, r * 0.6], shade(sp.fur, rnd() > 0.5 ? 1.12 : 0.88)));
    }
    for (let i = 0; i < 5; i++) {
      const x = (rnd() - 0.5) * bw * 0.7;
      const y = legH + bh * (0.15 + rnd() * 0.7);
      const r = 0.05 + rnd() * 0.04;
      add(part("s", [x, y, bodyFront(y) + bd * 0.5], [r, r, r * 0.5], shade(pal.apron, rnd() > 0.5 ? 1.15 : 0.85)));
    }
  }

  return out;
}

function finish(look: Look, parts: Part[], role: number, seed: number): Part[] {
  const m = [0.96, 1.1, 1][role];
  const rnd = rng(seed + 99);
  let list: Part[] = parts.map((p) => ({
    ...p,
    p: [p.p[0] * m, p.p[1] * m, p.p[2] * m] as Vec,
    z: [p.z[0] * m, p.z[1] * m, p.z[2] * m] as Vec,
  }));
  if (look.lumpy) {
    list = list.map((p) => {
      if (Math.min(p.z[0], p.z[1]) < 0.12) return p;
      const k = 1 + (rnd() - 0.5) * 0.16;
      const j = 1 + (rnd() - 0.5) * 0.12;
      return { ...p, p: [p.p[0] + (rnd() - 0.5) * 0.025, p.p[1], p.p[2]] as Vec, z: [p.z[0] * k, p.z[1] * j, p.z[2] * k] as Vec };
    });
  }
  if (!look.flat) return list;
  const step = look.outline === "paper" ? 0.0012 : 0.0007;
  const dims = (p: Part): [number, number] => (p.s === "c" && p.r && p.r[0] === PI / 2 ? [p.z[0], p.z[2]] : [p.z[0], p.z[1]]);
  const twin = (p: Part, grow: number, c: string, d: Vec): Part => {
    const disc = p.s === "c" && p.r && p.r[0] === PI / 2;
    const z: Vec = disc ? [p.z[0] + grow, p.z[1], p.z[2] + grow] : [p.z[0] + grow, p.z[1] + grow, p.z[2]];
    return { ...p, c, p: [p.p[0] + d[0], p.p[1] + d[1], p.p[2] + d[2]], z };
  };
  const major = (p: Part) => {
    const [a, b] = dims(p);
    return a > 0.07 && b > 0.07;
  };
  const result: Part[] = [];
  if (look.outline === "paper") {
    list.forEach((p, i) => {
      if (major(p)) result.push(twin(p, 0.06, "#1d1510", [0.03, -0.04, -0.03 + i * step * 0.2]));
    });
  }
  list.forEach((p, i) => {
    const layer = i * step;
    const shifted: Part = { ...p, p: [p.p[0], p.p[1], p.p[2] + layer] };
    if (look.outline && major(p)) {
      result.push(twin(p, look.outline === "paper" ? 0.045 : 0.05, look.outline === "paper" ? "#fff7e6" : INK, [0, 0, layer - step * 0.5]));
    }
    result.push(shifted);
  });
  return result;
}

export type AnimalStyle = {
  n: number;
  name: string;
  note: string;
  bg: string;
  cast: SpeciesKey[];
  build: (role: number) => Part[];
};

const pal = (top: string, bottom: string, apron: string, accent: string, shoe = "#2b2230"): Pal => ({ top, bottom, apron, accent, shoe });

const make = (n: number, name: string, note: string, bg: string, cast: SpeciesKey[], look: Look): AnimalStyle => ({
  n,
  name,
  note,
  bg,
  cast,
  build: (role) => finish(look, buildAnimal(look, cast[role], role, n * 31 + role * 7), role, n * 17 + role),
});

const warm = [pal("#f2e3c6", "#6b4a33", "#588157", "#e9c46a"), pal("#bc4749", "#3b2a20", "#3a2d4a", "#ffd166"), pal("#dce8ef", "#37474f", "#2a6f97", "#e76f51")];
const candy = [pal("#ffd6e0", "#c77d9a", "#ff8fab", "#fff1a8", "#8a4b6a"), pal("#c8b6ff", "#7b6bb5", "#6d5bd0", "#ffe066", "#4a3f7a"), pal("#b8f2e6", "#5aa897", "#3aa6a0", "#ffadad", "#2f6b66")];
const stor = [pal("#7a3b3b", "#2a2230", "#e6d8b8", "#c9a227", "#1a1418"), pal("#2f4858", "#1b2a35", "#d9c7a0", "#b5651d", "#0f1a22"), pal("#5a6b3a", "#2c3520", "#e8dcc0", "#a63d40", "#1c2214")];
const arcade = [pal("#e63946", "#3a3a52", "#f1faee", "#ffd166", "#202030"), pal("#2a9d8f", "#264653", "#f4a261", "#e9c46a", "#1a2a30"), pal("#7b2cbf", "#3c096c", "#ffd166", "#ff6d00", "#1a0a2e")];
const gems = [pal("#2a9d8f", "#1f6f66", "#e9c46a", "#e76f51"), pal("#c1121f", "#780000", "#f1faee", "#ffd60a"), pal("#4361ee", "#2a3a9c", "#ffd6a5", "#ff6b6b")];
const chib = [pal("#ffadad", "#f08a8a", "#fff1e6", "#ffd166", "#9a5a5a"), pal("#a0c4ff", "#7aa0e0", "#fff1e6", "#ff6b6b", "#4a6aa0"), pal("#caffbf", "#8fd68a", "#fff1e6", "#bdb2ff", "#4a8a4a")];
const real = [pal("#f4efe6", "#2f2a26", "#6b4226", "#c9a227", "#1c1714"), pal("#e8e4dc", "#1c2a3a", "#1f3b57", "#d4af37", "#12100e"), pal("#d9d4c7", "#3b3a2c", "#7a2e2e", "#8fb8a0", "#171410")];
const paperP = [pal("#ef476f", "#7a3b4f", "#ffd166", "#06d6a0", "#5a2a3a"), pal("#118ab2", "#0b5a77", "#ffd166", "#ef476f", "#073b52"), pal("#06d6a0", "#058a68", "#fff1e6", "#ef476f", "#04523e")];
const clayP = [pal("#ff9770", "#c4623f", "#ffd670", "#70d6ff", "#8a3f26"), pal("#70d6ff", "#3d9cc4", "#ff9770", "#ffd670", "#1f5f80"), pal("#e9ff70", "#9ab33a", "#ff70a6", "#70d6ff", "#4f6314")];
const neonP = [pal("#15112b", "#15112b", "#ff2e93", "#ff2e93", "#15112b"), pal("#15112b", "#15112b", "#00e5ff", "#00e5ff", "#15112b"), pal("#15112b", "#15112b", "#b6ff00", "#b6ff00", "#15112b")];

export const ANIMAL_STYLES: AnimalStyle[] = [
  make(1, "Chunky Voxel", "Every part is a cube, like a block-building game.", "#35503b", ["fox", "bear", "rabbit"], {
    blob: "b", head: "b", body: "b", leg: "b", arm: "b",
    hw: 0.38, hh: 0.34, hd: 0.34, bw: 0.36, bh: 0.34, bd: 0.28, legH: 0.24, legW: 0.15, armW: 0.13,
    apron: "short", eye: "pixel", earScale: 1, tailScale: 1, snoutScale: 1, stepped: true, pal: warm,
  }),
  make(2, "Soft Plush Toy", "Round, sewn, stuffed. Button eyes and stitched seams.", "#4a3350", ["panda", "otter", "cat"], {
    blob: "s", head: "s", body: "s", leg: "s", arm: "s",
    hw: 0.5, hh: 0.44, hd: 0.44, bw: 0.4, bh: 0.34, bd: 0.32, legH: 0.12, legW: 0.17, armW: 0.14,
    apron: "round", eye: "button", earScale: 1.1, tailScale: 1, snoutScale: 1, stitches: true, pal: candy,
  }),
  make(3, "Tall Storybook", "Long, thin, elegant. Like a fairy-tale illustration.", "#2d3b4a", ["owl", "dog", "raccoon"], {
    blob: "s", head: "s", body: "c", leg: "c", arm: "c",
    hw: 0.2, hh: 0.26, hd: 0.2, bw: 0.2, bh: 0.62, bd: 0.15, legH: 0.66, legW: 0.075, armW: 0.05,
    apron: "long", eye: "brow", earScale: 1, tailScale: 1.1, snoutScale: 1, pal: stor,
  }),
  make(4, "Pixel Sprite 2.5D", "Flat game sprites with thick black outlines.", "#26324a", ["cat", "frog", "dog"], {
    blob: "b", head: "b", body: "b", leg: "b", arm: "b",
    hw: 0.42, hh: 0.36, hd: 0.3, bw: 0.34, bh: 0.34, bd: 0.2, legH: 0.22, legW: 0.12, armW: 0.09, flat: 0.06, outline: "ink",
    apron: "short", eye: "pixel", earScale: 1, tailScale: 1, snoutScale: 1, pal: arcade,
  }),
  make(5, "Low-Poly Gems", "Cut like crystals: cones, wedges and hard facets.", "#3a2d3d", ["raccoon", "fox", "owl"], {
    blob: "k", head: "bi", body: "k", leg: "k", arm: "k",
    hw: 0.4, hh: 0.46, hd: 0.4, bw: 0.34, bh: 0.42, bd: 0.26, legH: 0.3, legW: 0.14, armW: 0.11,
    apron: "vee", eye: "pixel", earScale: 1.1, tailScale: 1, snoutScale: 1, pal: gems,
  }),
  make(6, "Tiny Chibi", "Giant heads, sparkly eyes, rosy cheeks, tiny bodies.", "#4a3a3a", ["panda", "frog", "rabbit"], {
    blob: "s", head: "s", body: "s", leg: "s", arm: "s",
    hw: 0.6, hh: 0.5, hd: 0.5, bw: 0.24, bh: 0.2, bd: 0.2, legH: 0.1, legW: 0.1, armW: 0.07,
    apron: "round", eye: "sparkle", earScale: 1, tailScale: 0.8, snoutScale: 1, blush: true, pal: chib,
  }),
  make(7, "Anthro Realistic", "Grown-up proportions, fur forearms, rolled sleeves.", "#3b3a2f", ["fox", "dog", "otter"], {
    blob: "s", head: "s", body: "b", leg: "b", arm: "b",
    hw: 0.26, hh: 0.28, hd: 0.28, bw: 0.36, bh: 0.52, bd: 0.2, legH: 0.55, legW: 0.13, armW: 0.09,
    apron: "short", eye: "brow", earScale: 1, tailScale: 1.3, snoutScale: 1.3, foreArm: true, shoulders: true, pal: real,
  }),
  make(8, "Paper Craft", "Cut-out card layers with white edges and drop shadows.", "#4a3f35", ["rabbit", "raccoon", "owl"], {
    blob: "d", head: "d", body: "b", leg: "b", arm: "b",
    hw: 0.44, hh: 0.4, hd: 0.3, bw: 0.32, bh: 0.38, bd: 0.2, legH: 0.28, legW: 0.1, armW: 0.08, flat: 0.045, outline: "paper",
    apron: "short", eye: "pixel", earScale: 1, tailScale: 1, snoutScale: 1, pal: paperP,
  }),
  make(9, "Claymation Lumpy", "Thumb-pressed lumps, uneven sizes, googly eyes.", "#5a4636", ["frog", "bear", "otter"], {
    blob: "s", head: "s", body: "s", leg: "s", arm: "s",
    hw: 0.46, hh: 0.4, hd: 0.42, bw: 0.38, bh: 0.34, bd: 0.34, legH: 0.14, legW: 0.15, armW: 0.12,
    apron: "round", eye: "googly", earScale: 1.1, tailScale: 1, snoutScale: 1, lumpy: true, pal: clayP,
  }),
  make(10, "Neon Arcade", "Dark bodies with glowing outlines, like a cabinet screen.", "#0d0b1f", ["cat", "owl", "panda"], {
    blob: "b", head: "b", body: "b", leg: "b", arm: "b",
    hw: 0.42, hh: 0.36, hd: 0.3, bw: 0.32, bh: 0.36, bd: 0.2, legH: 0.24, legW: 0.1, armW: 0.08, flat: 0.05,
    apron: "short", eye: "glow", earScale: 1, tailScale: 1, snoutScale: 1, neonC: ["#ff2e93", "#00e5ff", "#b6ff00"], pal: neonP,
  }),
];
