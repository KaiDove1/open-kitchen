import { COLOURS, type ColourName } from "../../app/cafe/room/colours";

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
} as const;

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

export function lineShade(normal: [number, number, number]): number {
  const [lx, ly, lz] = LINE_STYLE.light;
  const len = Math.hypot(lx, ly, lz);
  const d = Math.max(0, (normal[0] * lx + normal[1] * ly + normal[2] * lz) / len);
  return LINE_STYLE.shadeFloor + (1 - LINE_STYLE.shadeFloor) * d;
}

export const lineHex = toRgb;
