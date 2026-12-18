import { COLOURS, type ColourName } from "../../app/cafe/room/colours.ts";
import type { CafeBuildingId } from "../contracts/cafe.ts";
import { cafeBuildingAccent, cafeRoleColor } from "../theme.ts";

export const LINE_MODES = ["day", "night"] as const;
export type LineMode = (typeof LINE_MODES)[number];

export const LINE_STYLE = {
  id: "line",
  name: "Line",
  accent: "#e8594a",
  day: {
    background: "#f6f5f2",
    edge: "#7a7f87",
    edgeFar: "#cfd2d6",
    edgeStrong: "#4f545c",
    face: "#4a4f57",
    accentFillOpacity: 0.34,
    glassOpacity: 0.28,
    fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
    fontSize: 11,
    labelColour: "#3a3f47",
    leaderColour: "#8d929a",
    labelBackground: "rgba(246,245,242,0.85)",
  },
  night: {
    background: "#07080b",
    dot: "#e9edf3",
    dotSize: 2.1,
    agentDotSize: 2.6,
    accent: "#ff7a68",
    edge: "#2a2f38",
    grid: "#1d2128",
    fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
    fontSize: 10,
    labelColour: "#cfd6e0",
    leaderColour: "#6b7280",
    labelBackground: "rgba(7,8,11,0.7)",
  },
  backdropFade: 0.62,
  light: [0.42, 0.82, 0.38] as [number, number, number],
  shadeFloor: 0.74,
  dashSize: 0.14,
  gapSize: 0.1,
  routeY: 0.03,
  drawCallBudget: 80,
  agent: {
    base: "#ffffff",
    byRole: cafeRoleColor as Readonly<Record<string, string>>,
    bodyMix: 0.8,
    halo: { scale: 1.12 },
  },
  depth: {
    contactHeight: 0.3,
    contactDark: 0.26,
    undersideDark: 0.16,
    groundShadow: {
      opacity: 0.24,
      grow: 0.08,
      growPerMetre: 0.05,
      maxGrowHeight: 2,
      nudge: 0.04,
      y: 0.003,
      minHeight: 0.1,
      maxBottom: 0.05,
      minBottom: -0.01,
      minFootprint: 0.07,
      maxSpan: 4,
      edgeSoftness: 0.3,
    },
    agentShadow: { opacity: 0.3, scale: 0.9, y: 0.035 },
    floorGrid: { y: 0.004, opacity: 0.07, colour: "#2d3138", x0: -5.5, x1: 5.5, z0: -3.5, z1: 3.5, step: 1 },
  },
  colour: {
    accentMix: 0.72,
    groups: {
      wood: { tint: "#dcb88e", strength: 0.62 },
      brick: { tint: "#d9a595", strength: 0.55 },
      plants: { tint: "#a8cba3", strength: 0.62 },
      floor: { tint: "#b9c7d6", strength: 0.45 },
      walls: { tint: "#e6dccb", strength: 0.5 },
      metal: { tint: "#9fb3c8", strength: 0.4 },
      glass: { tint: "#a9d6e2", strength: 0.6 },
    },
    otherStrength: 0.28,
    outsideStrength: 0.6,
    outsideBackdropFade: 0.45,
  },
} as const;

export type LineMaterialGroup = keyof typeof LINE_STYLE.colour.groups;

const MATERIAL_OF: Partial<Record<ColourName, LineMaterialGroup>> = {
  wood: "wood", woodDark: "wood", leather: "wood", leatherDark: "wood", rim: "wood", choc: "wood", pastry: "wood", paper: "wood", cream: "wood", copper: "wood",
  brick: "brick", mortar: "brick", terracotta: "brick", tileRed: "brick",
  leaf: "plants", leaf2: "plants", leafDark: "plants", leafLight: "plants", cactus: "plants", seatGreen: "plants", sage: "plants", sageDark: "plants", sageLight: "plants", mat: "plants", green: "plants",
  floor: "floor", floorAlt: "floor", street: "floor", kerb: "floor", asphalt: "floor", tileWhite: "floor",
  white: "walls", chair: "walls", labWhite: "walls", labGrey: "walls", chalk: "walls", pot: "walls", board: "walls",
  steel: "metal", steelLight: "metal", dark: "metal", cap: "metal", potGrey: "metal", navy: "metal",
  glass: "glass", sky: "glass", pane: "glass", labLine: "glass", teal: "glass",
};

export function lineMaterialOf(name: ColourName): LineMaterialGroup | null {
  return MATERIAL_OF[name] ?? null;
}

const WARM = new Set<ColourName>(["wood", "woodDark", "leather", "leatherDark", "copper", "terracotta", "pastry", "choc", "brick", "mortar", "rim", "paper", "cream"]);
const GREEN = new Set<ColourName>(["leaf", "leaf2", "leafDark", "leafLight", "cactus", "seatGreen", "sage", "sageDark", "sageLight", "mat"]);

const toRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const WARM_TINT = toRgb("#dccbb4");
const GREEN_TINT = toRgb("#cfdacd");

const cache = new Map<ColourName, [number, number, number]>();

export function lineTone(name: ColourName): [number, number, number] {
  const hit = cache.get(name);
  if (hit) return hit;
  const l = 0.64 + 0.35 * luminance(COLOURS[name]);
  let rgb: [number, number, number] = [l, l, l];
  if (WARM.has(name)) rgb = mix(rgb, WARM_TINT, 0.55);
  else if (GREEN.has(name)) rgb = mix(rgb, GREEN_TINT, 0.55);
  cache.set(name, rgb);
  return rgb;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const linearRgb = (hex: string): [number, number, number] => {
  const [r, g, b] = toRgb(hex);
  return [toLinear(r), toLinear(g), toLinear(b)];
};

export function lineColourTone(name: ColourName, accent?: CafeBuildingId): [number, number, number] {
  const grey = lineTone(name);
  const group = MATERIAL_OF[name];
  const base = group
    ? mix(grey, linearRgb(LINE_STYLE.colour.groups[group].tint), LINE_STYLE.colour.groups[group].strength)
    : mix(grey, linearRgb(COLOURS[name]), LINE_STYLE.colour.otherStrength);
  return accent ? mix(base, linearRgb(cafeBuildingAccent[accent]), LINE_STYLE.colour.accentMix) : base;
}

export function lineOutsideTone(name: ColourName, accent?: CafeBuildingId): [number, number, number] {
  const base = mix(lineTone(name), linearRgb(COLOURS[name]), LINE_STYLE.colour.outsideStrength);
  return accent ? mix(base, linearRgb(cafeBuildingAccent[accent]), LINE_STYLE.colour.accentMix) : base;
}

export function lineAgentTone(role: string, name: ColourName = "white"): [number, number, number] {
  const colour = LINE_STYLE.agent.byRole[role];
  const grey = lineTone(name);
  return colour ? mix(grey, linearRgb(colour), LINE_STYLE.agent.bodyMix) : grey;
}

export function lineShade(normal: [number, number, number]): number {
  const [lx, ly, lz] = LINE_STYLE.light;
  const len = Math.hypot(lx, ly, lz);
  const d = Math.max(0, (normal[0] * lx + normal[1] * ly + normal[2] * lz) / len);
  return LINE_STYLE.shadeFloor + (1 - LINE_STYLE.shadeFloor) * d;
}

export const lineHex = toRgb;
