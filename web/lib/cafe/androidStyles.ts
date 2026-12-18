import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Parts, type Layer, type V3 } from "@/lib/cafe/futureStyles";
import { MINIMAL_ROLES } from "@/lib/cafe/minimalStyles";

const PI = Math.PI;

export const ANDROID_ROLES = MINIMAL_ROLES;
export const ANDROID_SPACING = 1.2;
export const androidX = (i: number) => (i - 4.5) * ANDROID_SPACING;

const BULK = [1.04, 0.88, 0.96, 0.92, 1.0, 0.9, 1.06, 0.94, 0.98, 0.86];
const HEIGHT = [1.05, 0.96, 1.0, 0.94, 0.99, 1.02, 0.97, 1.03, 0.95, 1.0];
const HEAD_W = [1.0, 0.95, 1.04, 0.98, 1.06, 0.96, 1.02, 0.94, 1.05, 0.97];
const HEAD_H = [1.0, 0.95, 1.02, 0.93, 0.98, 1.04, 0.96, 1.0, 0.94, 1.02];
const SHIFT = [0.012, -0.012, 0.02, -0.02, 0.006, -0.006, 0.016, -0.016, 0.01, -0.01];
const GROUP = [0, 1, 1, 1, 2, 2, 2, 2, 3, 3];

type HeadKind = "egg" | "sphere" | "cube" | "capsule";
type EyeKind = "line" | "arc" | "wrap";
type BodyKind = "standard" | "slim" | "short" | "jumpsuit" | "apron";
type Cue = "eye" | "chest" | "shoulder" | "tool" | "height" | "collar";
export type Motion = "bob" | "scan" | "blink" | "turn" | "pulse";

export type AndroidVariant = {
  n: number;
  name: string;
  note: string;
  bg: string;
  ink: string;
  shell: string;
  dark: string;
  boot: string;
  jump: string;
  panel: string | null;
  panelW: number;
  panelH: number;
  head: HeadKind;
  eye: EyeKind;
  eyeW: number;
  eyeT: number;
  team: boolean;
  single: string;
  ramp: string[];
  body: BodyKind;
  joints: boolean;
  cue: Cue;
  motion: Motion;
  scanAmp: number;
  mat: { rough: number; coat: number; env: number; emissive?: string; glow?: number };
};

const RAMP_SOFT = ["#ffc66b", "#7fc8ff", "#9be3b4", "#ff8f9c"];
const RAMP_COOL = ["#8fd3ff", "#a6b8ff", "#8ff0e0", "#c3a6ff"];
const RAMP_WARM = ["#ffb36b", "#ffd27a", "#ff9e8a", "#f4a6c8"];
const RAMP_PALE = ["#e6f0ff", "#bfe0ff", "#c9f2e4", "#ffd9e0"];

const DARK_BG = "linear-gradient(160deg, #2c3038, #14161b)";
const BLUE_BG = "linear-gradient(160deg, #3a4654, #1a2028)";
const MID_BG = "linear-gradient(160deg, #8a95a3, #565f6b)";
const LIGHT_BG = "linear-gradient(160deg, #d5dae0, #a3acb6)";
const NIGHT_BG = "linear-gradient(160deg, #1a1c21, #0a0b0d)";
const LIGHT_INK = "#e8ecf2";
const DARK_INK = "#1b2430";

const BASE: Omit<AndroidVariant, "n" | "name" | "note"> = {
  bg: DARK_BG,
  ink: LIGHT_INK,
  shell: "#f1f0ec",
  dark: "#32353d",
  boot: "#23262c",
  jump: "#4a5668",
  panel: "#15171c",
  panelW: 0.6,
  panelH: 0.32,
  head: "sphere",
  eye: "line",
  eyeW: 0.4,
  eyeT: 0.03,
  team: true,
  single: "#7fc8ff",
  ramp: RAMP_SOFT,
  body: "standard",
  joints: false,
  cue: "eye",
  motion: "bob",
  scanAmp: 0,
  mat: { rough: 0.35, coat: 0.5, env: 1 },
};

function make(n: number, name: string, note: string, o: Partial<AndroidVariant>): AndroidVariant {
  return { ...BASE, n, name, note, ...o };
}

export const ANDROID_VARIANTS: AndroidVariant[] = [
  make(1, "Porcelain Reference", "The original number 7, tidied: porcelain white, straight line, team colour in the eye.", {}),
  make(2, "Warm Ivory Egg", "Warm ivory shell, egg-shaped head, warm team colours, satin finish.", {
    shell: "#ece3d0", dark: "#4a4338", boot: "#2c2820", head: "egg", ramp: RAMP_WARM, mat: { rough: 0.5, coat: 0.25, env: 0.9 },
  }),
  make(3, "Cool Grey Hairline", "Cool grey shell, a hairline eye in one icy colour for everyone. Team shows as a small chest light.", {
    shell: "#c9ced4", eyeT: 0.014, team: false, single: "#aee3ff", cue: "chest", ramp: RAMP_COOL,
  }),
  make(4, "Graphite Slit", "Graphite rounded-cube head with a short slit of an eye. Dark shell on a light stage.", {
    bg: LIGHT_BG, ink: DARK_INK, shell: "#4a4e57", dark: "#24272d", boot: "#16181c", panel: "#0b0c0e",
    head: "cube", eyeW: 0.17, panelW: 0.32, panelH: 0.22, ramp: RAMP_SOFT,
  }),
  make(5, "Soft Black Wide Visor", "Soft black shell with a wide flat visor and a long pale line. Team shows on a shoulder panel.", {
    bg: LIGHT_BG, ink: DARK_INK, shell: "#26282d", dark: "#3a3d45", boot: "#141518", panel: "#07080a",
    eyeW: 0.66, panelW: 0.84, panelH: 0.28, team: false, single: "#dfe8f2", cue: "shoulder",
    mat: { rough: 0.5, coat: 0.3, env: 0.9 },
  }),
  make(6, "Blue-Grey Smile", "Pale blue-grey egg head with a gently curved eye line, like a calm half smile.", {
    bg: BLUE_BG, shell: "#cfdbe6", dark: "#3b4654", head: "egg", eye: "arc", eyeW: 0.36, panelH: 0.34, ramp: RAMP_COOL,
  }),
  make(7, "Slow Scan Sweep", "A bright spot sweeps slowly along one cyan line. Team shows as a glowing collar ring.", {
    eyeW: 0.46, panelW: 0.66, team: false, single: "#7fc8ff", cue: "collar", motion: "scan", scanAmp: 0.17,
  }),
  make(8, "Slow Blink", "Pale blue-grey shell. The eye line dims for a moment every few seconds, like a blink.", {
    bg: BLUE_BG, shell: "#dfe6ec", dark: "#394250", ramp: RAMP_COOL, motion: "blink",
  }),
  make(9, "Tall Capsule Head", "Slightly tall capsule heads. The manager stands taller and wears a thin halo.", {
    bg: MID_BG, shell: "#d4d8dd", head: "capsule", panelW: 0.5, panelH: 0.3, eyeW: 0.34, team: false, single: "#e1f3ff", cue: "height",
  }),
  make(10, "Short and Friendly", "Short bodies, big round heads, a thick curved eye line.", {
    body: "short", eye: "arc", eyeT: 0.05, eyeW: 0.34, panelH: 0.4, panelW: 0.66, ramp: RAMP_SOFT,
  }),
  make(11, "Slate Jumpsuit", "A plain slate jumpsuit over a porcelain head. A glowing collar ring carries the team colour.", {
    body: "jumpsuit", jump: "#4a5668", dark: "#2f3846", boot: "#1c222b", team: false, single: "#e6f0ff", cue: "collar", motion: "blink",
  }),
  make(12, "Quiet Apron", "A dark bib apron on the porcelain shell. A tiny floating tool marks each role.", {
    body: "apron", dark: "#3a3f49", team: false, single: "#ffd9a0", cue: "tool", ramp: RAMP_PALE,
  }),
  make(13, "Segmented Joints", "Visible dark joints at neck, waist, elbows and knees. Short slit eye, chest light for team.", {
    joints: true, shell: "#d9dce0", dark: "#2b2e35", eyeW: 0.2, panelW: 0.36, panelH: 0.24, team: false, single: "#e6f0ff", cue: "chest",
  }),
  make(14, "Seamless Mannequin", "Slim and seamless with no visible joints. A very thin line that breathes slowly. Matte.", {
    body: "slim", eyeT: 0.016, eyeW: 0.42, motion: "pulse", mat: { rough: 0.6, coat: 0.05, env: 0.9 }, ramp: RAMP_PALE,
  }),
  make(15, "Inner Glow", "A faint cool glow from inside the shell. The whole row slowly turns a few degrees.", {
    shell: "#dfe9f2", ramp: RAMP_COOL, motion: "turn", mat: { rough: 0.4, coat: 0.4, env: 0.9, emissive: "#7fc8ff", glow: 0.2 },
  }),
  make(16, "Matte Chalk Cube", "Chalky matte ivory, rounded-cube heads, a short thick line. Team on a shoulder panel.", {
    bg: BLUE_BG, shell: "#e8e4dc", dark: "#3d3a35", head: "cube", eyeW: 0.3, eyeT: 0.05, panelW: 0.5, panelH: 0.3,
    team: false, single: "#ffb36b", cue: "shoulder", mat: { rough: 0.88, coat: 0, env: 0.8 },
  }),
  make(17, "Drone and Lens", "Warm grey shell. Scouts have a tiny drone, the checker a lens, and each other role a small token.", {
    bg: BLUE_BG, shell: "#cfcdc8", dark: "#3d3c3a", team: false, single: "#9be3b4", cue: "tool", ramp: RAMP_SOFT,
  }),
  make(18, "Glow Groove", "No dark panel: the eye line is a groove of light wrapped around a graphite head.", {
    bg: LIGHT_BG, ink: DARK_INK, shell: "#555a64", dark: "#2b2e35", boot: "#16181c", panel: null, eye: "wrap", eyeW: 0.78, eyeT: 0.026,
    motion: "turn", ramp: RAMP_SOFT,
  }),
  make(19, "Pearl Wrap Visor", "A dark visor band wraps right around a pearl head, with one warm line. Team on the chest.", {
    bg: MID_BG, shell: "#f4f1ec", panel: "#1b1d22", eye: "wrap", eyeW: 0.9, eyeT: 0.03, team: false, single: "#ffc66b", cue: "chest",
    mat: { rough: 0.3, coat: 0.7, env: 1.1 },
  }),
  make(20, "Night Shift", "Black jumpsuits under porcelain heads on a near-black stage. Chest light for team; the line breathes.", {
    bg: NIGHT_BG, body: "jumpsuit", jump: "#25272c", dark: "#1a1b1f", boot: "#0f1012", team: false, single: "#e8f0ff", cue: "chest", motion: "pulse",
    ramp: RAMP_SOFT,
  }),
];

const tint = (hex: string, i: number) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, SHIFT[i]);
  return `#${c.getHexString()}`;
};

const eyeColour = (v: AndroidVariant, i: number) => (v.team ? v.ramp[GROUP[i]] : v.single);

type HeadSpec = { front: number; half: number; sx: number; sy: number; sz: number; r: number };

function headSpec(v: AndroidVariant, hw: number, hh: number, hm: number): HeadSpec {
  if (v.head === "egg") return { r: 0.42, sx: 0.9 * hw * hm, sy: 1.12 * hh * hm, sz: 0.94 * hm, front: 0.42 * 0.94 * hm, half: 0.42 * 1.12 * hh * hm };
  if (v.head === "capsule") return { r: 0.34, sx: hw * hm, sy: hh * hm, sz: 0.95 * hm, front: 0.34 * 0.95 * hm + 0.035, half: 0.51 * hh * hm };
  if (v.head === "cube") return { r: 0.4, sx: hw * hm, sy: hh * hm, sz: hm, front: 0.36 * hm, half: 0.38 * hh * hm };
  return { r: 0.44, sx: hw * hm, sy: 1.08 * hh * hm, sz: 0.98 * hm, front: 0.43 * hm, half: 0.44 * 1.08 * hh * hm };
}

function token(p: Parts, i: number, col: string, shell: string, top: number) {
  const g = (x: number, y: number, z = 0.12, extra = {}) => ({ p: [x, y, z] as V3, layer: "glow" as Layer, ...extra });
  if (i === 0) p.tor(0.3, 0.012, col, g(0, top + 0.16, 0, { r: [PI / 2, 0, 0] }));
  if (i >= 1 && i <= 3) {
    p.sph(0.065, shell, { p: [0.68, 2.3, 0.12] });
    p.tor(0.12, 0.01, col, g(0.68, 2.3, 0.12, { r: [PI / 2, 0, 0] }));
  }
  if (i === 4) p.box([0.16, 0.22, 0.02], col, g(0.66, 2.25), 0.008);
  if (i === 5) [0.08, 0.14, 0.2].forEach((h, k) => p.box([0.04, h, 0.02], col, g(0.58 + k * 0.07, 2.12 + h / 2), 0.008));
  if (i === 6) p.cyl(0.08, 0.08, 0.02, col, g(0.66, 2.25, 0.12, { r: [PI / 2, 0, 0] }));
  if (i === 7) p.box([0.12, 0.12, 0.02], col, g(0.66, 2.25, 0.12, { r: [0, 0, PI / 4] }), 0.008);
  if (i === 8) p.rod([0.6, 2.1, 0.12], [0.72, 2.4, 0.12], 0.012, col, "glow");
  if (i === 9) {
    p.tor(0.1, 0.012, col, g(0.66, 2.25));
    p.rod([0.74, 2.17, 0.12], [0.82, 2.07, 0.12], 0.011, col, "glow");
  }
}

function buildFigure(p: Parts, ps: Parts, i: number, v: AndroidVariant) {
  const slim = v.body === "slim";
  const short = v.body === "short";
  const jump = v.body === "jumpsuit";
  const b = BULK[i] * (slim ? 0.88 : 1);
  const hw = HEAD_W[i];
  const hh = HEAD_H[i];
  const hm = short ? 1.2 : 1;
  const shell = tint(v.shell, i);
  const suit = jump ? tint(v.jump, i) : shell;
  const rc = v.ramp[GROUP[i]];
  const col = eyeColour(v, i);
  p.k = HEIGHT[i] * (short ? 0.84 : 1) * (v.cue === "height" && i === 0 ? 1.1 : 1);
  ps.k = p.k;

  const lr = (slim ? 0.13 : 0.16) * b;
  const ar = (slim ? 0.085 : 0.1) * b;
  const lx = 0.2 * b;
  for (const sx of [-1, 1]) {
    p.limb([sx * lx, 1.1, 0], [sx * (lx + 0.02), 0.22, 0.02], lr, suit);
    p.box([0.32 * b, 0.22, 0.48], v.boot, { p: [sx * (lx + 0.02), 0.11, 0.08] }, 0.1);
    p.sph(0.18 * b, suit, { p: [sx * 0.47 * b, 1.86, 0] });
    const elbow: V3 = [sx * 0.6 * b, 1.5, 0.03];
    const wrist: V3 = [sx * 0.6 * b, 1.08, 0.1];
    p.limb([sx * 0.47 * b, 1.86, 0], elbow, ar * 1.2, suit);
    p.limb(elbow, wrist, ar, suit);
    p.sph(0.11, shell, { p: wrist });
    if (v.joints) {
      p.sph(ar * 1.45, v.dark, { p: elbow });
      p.sph(lr * 1.08, v.dark, { p: [sx * (lx + 0.012), 0.66, 0.02] });
    }
  }
  p.box([0.78 * b, 0.32, 0.5], suit, { p: [0, 1.15, 0] }, 0.14);
  p.box([0.82 * b, 0.98, 0.52], suit, { p: [0, 1.52, 0] }, 0.22);
  p.cyl(0.14, 0.16, 0.2, v.joints ? v.dark : shell, { p: [0, 2.0, 0] });
  if (v.joints) p.box([0.84 * b, 0.06, 0.54], v.dark, { p: [0, 1.0, 0] }, 0.025);
  if (jump) {
    p.tor(0.26, 0.04, shell, { p: [0, 1.99, 0], r: [PI / 2, 0, 0] });
    p.box([0.84 * b, 0.06, 0.54], v.dark, { p: [0, 1.2, 0] }, 0.025);
  }
  if (v.body === "apron") {
    p.box([0.58 * b, 0.74, 0.04], v.dark, { p: [0, 1.38, 0.265] }, 0.015);
    p.box([0.3 * b, 0.22, 0.04], v.dark, { p: [0, 1.88, 0.262] }, 0.015);
  }

  const h = headSpec(v, hw, hh, hm);
  const headY = 1.9 + h.half + (short ? 0.04 : 0);
  const headScale: V3 = [h.sx, h.sy, h.sz];
  if (v.head === "capsule") p.cap(0.34, 0.34, shell, { p: [0, headY, 0], s: headScale });
  else if (v.head === "cube") p.box([0.8 * hw * hm, 0.76 * hh * hm, 0.72 * hm], shell, { p: [0, headY, 0] }, 0.22 * hm);
  else p.sph(h.r, shell, { p: [0, headY, 0], s: headScale });

  const wrap = v.eye === "wrap" && v.head !== "cube" && v.head !== "capsule";
  const eyeKind: EyeKind = v.eye === "wrap" && !wrap ? "line" : v.eye;
  const ew = v.eyeW * hw;
  const rad = Math.min(v.eyeT, 0.02) * 0.45;

  if (wrap) {
    const rr = h.r * (v.panel ? 1.075 : 1.014);
    if (v.panel) p.sph(h.r * 1.06, v.panel, { p: [0, headY, 0], s: [h.sx, h.sy * 0.34, h.sz] });
    const a = Math.min(PI * 0.95, ew / (h.r * h.sx));
    p.tor(rr, v.eyeT / 2, col, { p: [0, headY, 0], r: [PI / 2, 0, PI / 2 - a / 2], s: [h.sx, h.sz, 1], layer: "glass" }, a);
    if (v.motion === "scan") ps.tor(rr * 1.002, v.eyeT / 1.6, "#ffffff", { p: [0, headY, 0], r: [PI / 2, 0, PI / 2 - 0.1], s: [h.sx, h.sz, 1], layer: "glow" }, 0.2);
  } else {
    if (v.panel) p.box([v.panelW * hw, v.panelH, 0.1], v.panel, { p: [0, headY, h.front - 0.06] }, 0.08);
    if (eyeKind === "line") {
      p.box([ew, v.eyeT, 0.02], col, { p: [0, headY, h.front], layer: "glass" }, rad);
      if (v.motion === "scan") {
        const lit = new THREE.Color(col).lerp(new THREE.Color("#ffffff"), 0.75);
        ps.box([0.07, v.eyeT * 1.7, 0.024], `#${lit.getHexString()}`, { p: [0, headY, h.front + 0.002], layer: "glow" }, rad);
      }
    } else {
      const R = 0.5;
      const a = 2 * Math.asin(Math.min(0.99, ew / 2 / R));
      const sag = R * (1 - Math.cos(a / 2));
      p.tor(R, v.eyeT / 2, col, { p: [0, headY - sag / 2 + R, h.front + 0.002], r: [0, 0, -PI / 2 - a / 2], layer: "glass" }, a);
    }
  }

  if (v.cue === "chest") p.cyl(0.05, 0.05, 0.025, rc, { p: [0, 1.72, 0.268], r: [PI / 2, 0, 0], layer: "glow" });
  if (v.cue === "shoulder") p.box([0.15, 0.035, 0.17], rc, { p: [0.47 * b, 2.035, 0.02], layer: "glow" }, 0.012);
  if (v.cue === "collar") p.tor(jump ? 0.285 : 0.21, 0.016, rc, { p: [0, jump ? 1.99 : 2.03, 0], r: [PI / 2, 0, 0], layer: "glow" });
  if (v.cue === "tool") token(p, i, rc, shell, headY + h.half);
  if (v.cue === "height" && i === 0) p.tor(0.3, 0.012, v.ramp[0], { p: [0, headY + h.half + 0.14, 0], r: [PI / 2, 0, 0], layer: "glow" });
}

export type AndroidGeometry = { body: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null; eye: THREE.BufferGeometry | null; scan: THREE.BufferGeometry | null };

export function buildAndroidCell(v: AndroidVariant): AndroidGeometry {
  const lists: Record<keyof AndroidGeometry, THREE.BufferGeometry[]> = { body: [], glow: [], eye: [], scan: [] };
  for (let i = 0; i < ANDROID_ROLES.length; i++) {
    const p = new Parts();
    const ps = new Parts();
    buildFigure(p, ps, i, v);
    const out = p.finish();
    const outScan = ps.finish();
    const pick: [keyof AndroidGeometry, THREE.BufferGeometry | null][] = [
      ["body", out.body],
      ["glow", out.glow],
      ["eye", out.glass],
      ["scan", outScan.glow],
    ];
    for (const [key, g] of pick) {
      if (!g) continue;
      g.rotateY((4.5 - i) * 0.03);
      g.translate(androidX(i), 0, 0);
      lists[key].push(g);
    }
  }
  const result = {} as AndroidGeometry;
  for (const key of Object.keys(lists) as (keyof AndroidGeometry)[]) {
    result[key] = lists[key].length ? mergeGeometries(lists[key]) : null;
    lists[key].forEach((g) => g.dispose());
  }
  return result;
}
