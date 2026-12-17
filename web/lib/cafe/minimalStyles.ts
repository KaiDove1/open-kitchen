import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Parts, type Layer, type V3 } from "@/lib/cafe/futureStyles";

const PI = Math.PI;
const EYE = "#2a2630";

export const MINIMAL_ROLES = [
  { id: "manager", label: "Manager" },
  { id: "scout_1", label: "Scout 1" },
  { id: "scout_2", label: "Scout 2" },
  { id: "scout_3", label: "Scout 3" },
  { id: "menu", label: "Menu" },
  { id: "analyst", label: "Analyst" },
  { id: "pricer", label: "Pricer" },
  { id: "forecaster", label: "Forecaster" },
  { id: "drafter", label: "Drafter" },
  { id: "checker", label: "Checker" },
] as const;

export const FIGURE_SPACING = 1.25;
export const figureX = (i: number) => (i - 4.5) * FIGURE_SPACING;

const BULK = [1.04, 0.88, 0.96, 0.92, 1.0, 0.9, 1.06, 0.94, 0.98, 0.86];
const HEIGHT = [1.05, 0.96, 1.0, 0.94, 0.99, 1.02, 0.97, 1.03, 0.95, 1.0];
const HEAD_W = [1.0, 0.95, 1.04, 0.98, 1.06, 0.96, 1.02, 0.94, 1.05, 0.97];
const HEAD_H = [1.0, 0.95, 1.02, 0.93, 0.98, 1.04, 0.96, 1.0, 0.94, 1.02];
const GROUP = [0, 1, 1, 1, 2, 2, 2, 2, 3, 3];

const NATURAL = ["#f3d2b3", "#c98f66", "#8a5a3b", "#e8b98f", "#5e3b28", "#f0c8a0", "#b07a52", "#d9a77c", "#75492f", "#efcfae"];
const WHITE_SHELL = ["#f4f5f6", "#eceef0", "#f0f1ee", "#e8ebee", "#f2f2f0", "#eef0f2", "#f5f4f1", "#e9ecec", "#f1f3f4", "#ebedee"];
const BLACK_SHELL = ["#2a2c31", "#30333a", "#27292e", "#33363c", "#2c2e34", "#2f3238", "#26282d", "#34373d", "#2b2d33", "#303339"];
const GLASS_SHELL = ["#eef4fa", "#e6eef7", "#f1f6fb", "#e2ebf5", "#ecf2f9", "#e8f0f8", "#f0f5fa", "#e4edf6", "#eff5fb", "#e9f1f8"];
const MUTED_HAIR = ["#4a3a2e", "", "#8a7a66", "#2e2a28", "", "#a69076", "#5a4636", "", "#6e6a68", "#3a322c"];
const LIGHT_HAIR = ["#d9c9a3", "", "#b8b0a4", "#8c7b66", "", "#e3d6b8", "#9a8f84", "", "#c9b894", "#6f604e"];

type BodyKind = "person" | "capsule" | "jumpsuit";
type HeadKind = "round" | "egg" | "faceless" | "android";
type Cue = "band" | "emblem" | "tool" | "height" | "tint" | "eye";

export type MinimalStyle = {
  n: number;
  name: string;
  note: string;
  cueText: string;
  bg: string;
  ink: string;
  mat: { rough: number; coat: number; env: number; metal?: number; glassOpacity?: number };
  body: BodyKind;
  head: HeadKind;
  cue: Cue;
  suit: string;
  suit2: string;
  boot: string;
  trim: string;
  accent: string;
  ramp: string[];
  skins: string[];
  hair?: string[];
  lines?: string;
  glassAll?: boolean;
  glowEmblem?: boolean;
  emblemZ?: number;
};

function emblem(p: Parts, i: number, at: V3, color: string, layer: Layer) {
  const [x, y, z] = at;
  const o = (dx = 0, dy = 0, dz = 0, extra = {}) => ({ p: [x + dx, y + dy, z + dz] as V3, layer, ...extra });
  if (i === 0) p.tor(0.1, 0.022, color, o());
  if (i === 1) p.cyl(0.075, 0.075, 0.03, color, o(0, 0, 0, { r: [PI / 2, 0, 0] }));
  if (i === 2) p.cone(0.1, 0.17, color, o());
  if (i === 3) p.box([0.13, 0.13, 0.03], color, o(), 0.02);
  if (i === 4) p.box([0.22, 0.045, 0.03], color, o(), 0.015);
  if (i === 5) for (const s of [-1, 1]) p.box([0.04, 0.18, 0.03], color, o(s * 0.06), 0.015);
  if (i === 6) for (let k = -1; k <= 1; k++) p.sph(0.035, color, o(k * 0.09));
  if (i === 7) p.box([0.12, 0.12, 0.03], color, o(0, 0, 0, { r: [0, 0, PI / 4] }), 0.015);
  if (i === 8) {
    p.box([0.2, 0.045, 0.03], color, o(), 0.015);
    p.box([0.045, 0.2, 0.03], color, o(), 0.015);
  }
  if (i === 9) p.tor(0.1, 0.022, color, o(0, 0, 0, { r: [0, 0, 0] }), PI);
}

function token(p: Parts, i: number, color: string, headY: number, hw: number) {
  const o = (x: number, y: number, z = 0.1, extra = {}) => ({ p: [x, y, z] as V3, layer: "glow" as Layer, ...extra });
  if (i === 0) p.tor(0.3, 0.014, color, o(0, headY + 0.62, 0, { r: [PI / 2, 0, 0] }));
  if (i >= 1 && i <= 3) {
    p.sph(0.07, color, o(0.66, 2.3));
    p.tor(0.13, 0.011, color, o(0.66, 2.3, 0.1, { r: [PI / 2, 0, 0] }));
  }
  if (i === 4) p.box([0.18, 0.24, 0.02], color, o(0.66, 2.25), 0.01);
  if (i === 5) [0.08, 0.14, 0.2].forEach((h, k) => p.box([0.04, h, 0.02], color, o(0.58 + k * 0.07, 2.12 + h / 2), 0.01));
  if (i === 6) p.cyl(0.09, 0.09, 0.025, color, o(0.66, 2.25, 0.1, { r: [PI / 2, 0, 0] }));
  if (i === 7) p.cone(0.09, 0.18, color, o(0.66, 2.25));
  if (i === 8) p.rod([0.6, 2.1, 0.1], [0.72, 2.4, 0.1], 0.014, color, "glow");
  if (i === 9) p.box([0.56 * hw, 0.03, 0.02], color, o(0, headY + 0.03, 0.43), 0.01);
}

function buildFigure(p: Parts, i: number, s: MinimalStyle) {
  const b = BULK[i];
  const hw = HEAD_W[i];
  const hh = HEAD_H[i];
  const rc = s.ramp[GROUP[i]];
  const capsule = s.body === "capsule";
  const headY = capsule ? 2.5 : 2.4;
  const suit = s.cue === "tint" ? rc : s.suit;
  const skin = s.skins[i];
  const hand = s.glassAll || s.head === "android" || s.head === "faceless" ? s.suit2 : skin;
  p.k = HEIGHT[i] * (s.cue === "height" && i === 0 ? 1.07 : 1);

  if (capsule) {
    p.cap(0.42, 1.2, suit, { p: [0, 1.1, 0], s: [b, 1, 0.95] });
    for (const sx of [-1, 1]) {
      p.box([0.3 * b, 0.14, 0.4], s.boot, { p: [sx * 0.2 * b, 0.07, 0.1] }, 0.06);
      p.limb([sx * 0.45 * b, 1.85, 0], [sx * 0.5 * b, 1.15, 0.05], 0.09, s.suit2);
    }
  } else {
    const lx = 0.2 * b;
    const legs = s.body === "jumpsuit" ? suit : s.suit2;
    for (const sx of [-1, 1]) {
      p.limb([sx * lx, 1.1, 0], [sx * (lx + 0.02), 0.22, 0.02], 0.16 * b, legs);
      p.box([0.32 * b, 0.22, 0.48], s.boot, { p: [sx * (lx + 0.02), 0.11, 0.08] }, 0.1);
      p.sph(0.18 * b, suit, { p: [sx * 0.47 * b, 1.86, 0] });
      const elbow: V3 = [sx * 0.6 * b, 1.5, 0.03];
      const wrist: V3 = [sx * 0.6 * b, 1.08, 0.1];
      p.limb([sx * 0.47 * b, 1.86, 0], elbow, 0.12 * b, suit);
      p.limb(elbow, wrist, 0.1 * b, suit);
      p.sph(0.11, hand, { p: wrist });
    }
    p.box([0.78 * b, 0.32, 0.5], s.body === "jumpsuit" ? suit : s.suit2, { p: [0, 1.15, 0] }, 0.14);
    p.box([0.82 * b, 0.98, 0.52], suit, { p: [0, 1.52, 0] }, 0.22);
    p.cyl(0.14, 0.16, 0.2, hand, { p: [0, 2.0, 0] });
    if (s.body === "jumpsuit") {
      p.tor(0.27, 0.05, s.trim, { p: [0, 1.99, 0], r: [PI / 2, 0, 0] });
      p.box([0.84 * b, 0.07, 0.54], s.trim, { p: [0, 1.2, 0] }, 0.03);
      p.box([0.025, 0.7, 0.02], s.trim, { p: [0, 1.55, 0.265] }, 0.01);
    }
    if (s.lines) {
      for (const sx of [-1, 1]) {
        p.rod([sx * lx, 1.0, 0.16 * b + 0.01], [sx * (lx + 0.02), 0.3, 0.16 * b + 0.03], 0.009, s.lines, "glow");
        p.box([0.014, 0.8, 0.02], s.lines, { p: [sx * 0.22 * b, 1.52, 0.265], layer: "glow" }, 0.006);
      }
    }
  }

  const headScale: V3 = s.head === "egg" ? [hw * 0.9, hh * 1.12, 0.94] : [hw, hh * 1.08, 0.98];
  const headR = s.head === "egg" ? 0.42 : 0.44;
  p.sph(headR, skin, { p: [0, headY, 0], s: headScale, layer: s.glassAll ? "glass" : "body" });
  if (s.head === "round" || s.head === "egg") {
    for (const sx of [-1, 1]) p.sph(0.04, EYE, { p: [sx * 0.15 * hw, headY + 0.03, 0.385], s: [1, 1.3, 0.5] });
    const hair = s.hair?.[i];
    if (hair) p.dome(0.46, 1.05, hair, { p: [0, headY + 0.01, -0.02], r: [-0.2, 0, 0] });
  }
  if (s.head === "android") {
    p.box([0.58 * hw, 0.34, 0.1], "#15171c", { p: [0, headY, 0.37] }, 0.08);
    const eye = s.cue === "eye" ? rc : s.accent;
    p.box([0.38 * hw, 0.03, 0.02], eye, { p: [0, headY, 0.43], layer: "glow" }, 0.01);
    p.box([0.025, 0.5, 0.02], eye, { p: [0, 1.6, capsule ? 0.41 : 0.265], layer: "glow" }, 0.01);
  }

  if (s.cue === "band") {
    if (capsule) p.tor(0.43, 0.035, rc, { p: [0, 1.72, 0], r: [PI / 2, 0, 0], s: [b, 0.95, 1] });
    else p.box([0.84 * b, 0.1, 0.54], rc, { p: [0, 1.82, 0] }, 0.04);
  }
  if (s.cue === "emblem") {
    const z = s.emblemZ ?? (capsule ? 0.42 : 0.27);
    emblem(p, i, [0, 1.65, z], s.accent, s.glowEmblem ? "glow" : "body");
  }
  if (s.cue === "tool") token(p, i, s.accent, headY, hw);
  if (s.cue === "height") p.tor(0.24, 0.03, s.accent, { p: [0, 1.97, 0], r: [PI / 2, 0, 0] });
}

export type CellGeometry = Record<Layer, THREE.BufferGeometry | null>;

export function buildCell(s: MinimalStyle): CellGeometry {
  const lists: Record<Layer, THREE.BufferGeometry[]> = { body: [], glow: [], glass: [] };
  for (let i = 0; i < MINIMAL_ROLES.length; i++) {
    const p = new Parts();
    buildFigure(p, i, s);
    const out = p.finish();
    for (const key of ["body", "glow", "glass"] as Layer[]) {
      const g = out[key];
      if (!g) continue;
      g.rotateY((4.5 - i) * 0.03);
      g.translate(figureX(i), 0, 0);
      lists[s.glassAll && key === "body" ? "glass" : key].push(g);
    }
  }
  const result = {} as CellGeometry;
  for (const key of ["body", "glow", "glass"] as Layer[]) {
    result[key] = lists[key].length ? mergeGeometries(lists[key]) : null;
    lists[key].forEach((g) => g.dispose());
  }
  return result;
}

export const MINIMAL_STYLES: MinimalStyle[] = [
  {
    n: 1,
    name: "Lab White",
    note: "Clean white lab coats on pale grey, with soft blue-grey shading.",
    cueText: "Cue: a coloured chest band by team (manager, scouts, desk roles, checks)",
    bg: "linear-gradient(160deg, #f4f6f8, #d9e0e6)",
    ink: "#1b2430",
    mat: { rough: 0.5, coat: 0.3, env: 0.9 },
    body: "person",
    head: "round",
    cue: "band",
    suit: "#f2f4f5",
    suit2: "#dde2e6",
    boot: "#b9c1c8",
    trim: "#ffffff",
    accent: "#5b8fb0",
    ramp: ["#4f7ea3", "#6fb0a0", "#d1a35c", "#9a86b8"],
    skins: NATURAL,
  },
  {
    n: 2,
    name: "Soft Grey, One Coral",
    note: "Three greys only, with a single coral accent for the chest mark.",
    cueText: "Cue: a different small chest mark for each role",
    bg: "linear-gradient(160deg, #dfe2e5, #b8bec4)",
    ink: "#23282d",
    mat: { rough: 0.7, coat: 0.15, env: 0.8 },
    body: "person",
    head: "egg",
    cue: "emblem",
    suit: "#9ea5ab",
    suit2: "#737b82",
    boot: "#4b5157",
    trim: "#c9cfd4",
    accent: "#e07a5f",
    ramp: ["#e07a5f", "#e07a5f", "#e07a5f", "#e07a5f"],
    skins: NATURAL,
  },
  {
    n: 3,
    name: "Matte Black Line",
    note: "Matte black figures drawn with thin pale light lines. Faceless smooth heads.",
    cueText: "Cue: a tiny floating light token per role, and the checker's thin visor line",
    bg: "linear-gradient(160deg, #1b1e23, #08090b)",
    ink: "#e6eaf0",
    mat: { rough: 0.78, coat: 0.1, env: 0.55 },
    body: "person",
    head: "faceless",
    cue: "tool",
    suit: "#1d1f24",
    suit2: "#2a2d33",
    boot: "#101114",
    trim: "#2a2d33",
    accent: "#cfd8e3",
    ramp: ["#cfd8e3", "#cfd8e3", "#cfd8e3", "#cfd8e3"],
    skins: BLACK_SHELL,
    lines: "#aeb9c6",
  },
  {
    n: 4,
    name: "Warm Sand",
    note: "Sand and off-white clothes, warm skin light, quiet terracotta bands.",
    cueText: "Cue: a warm band across the chest by team",
    bg: "linear-gradient(160deg, #f4ecdb, #d9c9ac)",
    ink: "#3a2f22",
    mat: { rough: 0.85, coat: 0.05, env: 0.7 },
    body: "person",
    head: "round",
    cue: "band",
    suit: "#e6d6bb",
    suit2: "#c9b392",
    boot: "#8d7a60",
    trim: "#f5eddc",
    accent: "#b5654a",
    ramp: ["#b5654a", "#c08a3e", "#7d8f69", "#8b6f8f"],
    skins: NATURAL,
    hair: MUTED_HAIR,
  },
  {
    n: 5,
    name: "Pastel Muted",
    note: "Four dusty pastel tones, each used for one family of roles.",
    cueText: "Cue: suit tint by team (lilac manager, mint scouts, peach desk, blue checks)",
    bg: "linear-gradient(160deg, #f6f1ee, #e1d9dc)",
    ink: "#3a3440",
    mat: { rough: 0.75, coat: 0.1, env: 0.85 },
    body: "person",
    head: "egg",
    cue: "tint",
    suit: "#d8dfec",
    suit2: "#e9e4e6",
    boot: "#b3aab3",
    trim: "#ffffff",
    accent: "#8a93b8",
    ramp: ["#c9bfe0", "#bfe0cf", "#ecd0bf", "#bcd1e8"],
    skins: NATURAL,
  },
  {
    n: 6,
    name: "Frosted Glass",
    note: "Faceless frosted-glass figures with a soft glowing core in the chest.",
    cueText: "Cue: the shape of the glowing core inside the chest",
    bg: "linear-gradient(160deg, #a9bccf, #6f879f)",
    ink: "#0f1a26",
    mat: { rough: 0.3, coat: 0.2, env: 1.2, glassOpacity: 0.62 },
    body: "capsule",
    head: "faceless",
    cue: "emblem",
    suit: "#eef4fa",
    suit2: "#dde8f3",
    boot: "#cfdcea",
    trim: "#ffffff",
    accent: "#ffffff",
    ramp: ["#ffffff", "#ffffff", "#ffffff", "#ffffff"],
    skins: GLASS_SHELL,
    glassAll: true,
    glowEmblem: true,
    emblemZ: 0.12,
  },
  {
    n: 7,
    name: "Android Eye Line",
    note: "Smooth pale android heads with one thin glowing eye line.",
    cueText: "Cue: the eye-line colour by team",
    bg: "linear-gradient(160deg, #2c3038, #14161b)",
    ink: "#e8ecf2",
    mat: { rough: 0.35, coat: 0.5, env: 1 },
    body: "person",
    head: "android",
    cue: "eye",
    suit: "#e9e7e2",
    suit2: "#32353d",
    boot: "#23262c",
    trim: "#32353d",
    accent: "#7fc8ff",
    ramp: ["#ffc66b", "#7fc8ff", "#9be3b4", "#ff8f9c"],
    skins: WHITE_SHELL,
  },
  {
    n: 8,
    name: "Collar Jumpsuit",
    note: "Plain slate jumpsuits with a white collar and belt. The manager stands a little taller.",
    cueText: "Cue: manager is clearly taller, collar has an amber ring",
    bg: "linear-gradient(160deg, #e9edf1, #bcc7d3)",
    ink: "#1d2733",
    mat: { rough: 0.6, coat: 0.2, env: 0.9 },
    body: "jumpsuit",
    head: "round",
    cue: "height",
    suit: "#3f536b",
    suit2: "#3f536b",
    boot: "#222c38",
    trim: "#e6ebf0",
    accent: "#e8a24a",
    ramp: ["#e8a24a", "#e8a24a", "#e8a24a", "#e8a24a"],
    skins: NATURAL,
    hair: MUTED_HAIR,
  },
  {
    n: 9,
    name: "Capsule Emblem",
    note: "Plain off-white capsules on teal-grey, one small navy emblem each.",
    cueText: "Cue: a navy emblem on the chest for each role",
    bg: "linear-gradient(160deg, #c3d6d5, #8eaaaa)",
    ink: "#12222a",
    mat: { rough: 0.55, coat: 0.25, env: 0.9 },
    body: "capsule",
    head: "round",
    cue: "emblem",
    suit: "#f4f1ea",
    suit2: "#e0dcd2",
    boot: "#24364a",
    trim: "#24364a",
    accent: "#24364a",
    ramp: ["#24364a", "#24364a", "#24364a", "#24364a"],
    skins: NATURAL,
  },
  {
    n: 10,
    name: "Nordic Calm",
    note: "Snow, fjord blue and pine, with pale birch hair and a single ochre light.",
    cueText: "Cue: a small ochre floating token per role",
    bg: "linear-gradient(160deg, #e8eef1, #b9c9d2)",
    ink: "#1c2b36",
    mat: { rough: 0.8, coat: 0.05, env: 0.85 },
    body: "person",
    head: "round",
    cue: "tool",
    suit: "#dfe5ea",
    suit2: "#34506b",
    boot: "#2b3f55",
    trim: "#5f7d6e",
    accent: "#d9a441",
    ramp: ["#d9a441", "#d9a441", "#d9a441", "#d9a441"],
    skins: NATURAL,
    hair: LIGHT_HAIR,
  },
];
