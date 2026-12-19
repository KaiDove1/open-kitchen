import type { CafeBuildingId } from "../contracts/cafe.ts";
import type { CharacterState } from "./characterState.ts";
import { cafeBuildingAccent } from "../theme.ts";

export const PLUG = {
  pulseSeconds: 0.7,
  neonSaturation: 1.45,
  neonLightness: 0.6,
  pool: { size: 2.6, y: 0.035, dayOpacity: 0.5, nightOpacity: 0.55 },
  breath: { amount: 0.04, rate: 3 },
  pulseGrow: 0.45,
  pulseWhite: 0.55,
  body: { baseEmissive: 0.4, flashEmissive: 0.8 },
  linePulseFlash: 0.45,
  aura: { width: 1.7, height: 2.1, centreY: 0.85, back: 0.3, dayOpacity: 0.4, nightOpacity: 0.5 },
  cord: {
    facadeInset: 0.04,
    socketY: 1.4,
    backReach: 0.15,
    backY: 0.78,
    sag: 0.22,
    out: 0.1,
    radius: 0.1,
    pixelRadius: 0.26,
    glowKeep: 0.35,
    sides: 8,
    segments: 28,
    shootSeconds: 0.3,
    retractSeconds: 0.25,
    flowSpeed: 1.0,
    dashLength: 0.3,
    day: { base: 0.75, rim: 0.2, gain: 0.85, peak: 0.3, core: 0.3 },
    night: { base: 0.9, rim: 0.1, gain: 0.55, peak: 0.45, core: 0.3 },
    steady: 0.45,
  },
  light: { day: 2, night: 5, distance: 4.5, height: 1.1, offsetX: 0.4, offsetZ: 0.5, mostRobots: 2 },
} as const;

export type PlugSlot = { building: CafeBuildingId | null; x: number; z: number; pulse: number };
export type PlugTrack = { building: CafeBuildingId | null; since: number };

export function plugBuilding(
  state: CharacterState,
  walking: boolean,
  destination: CafeBuildingId | null | undefined,
): CafeBuildingId | null {
  return state === "away" && !walking && destination ? destination : null;
}

export function trackPlug(track: PlugTrack, building: CafeBuildingId | null, seconds: number): number {
  if (building !== track.building) {
    track.building = building;
    track.since = seconds;
  }
  if (!building) return 0;
  return Math.max(0, 1 - (seconds - track.since) / PLUG.pulseSeconds);
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function hslOf([r, g, b]: [number, number, number]): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function hexOf(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(h / 60) % 6;
  const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][sector];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function neonColour(id: CafeBuildingId): string {
  const [h, s, l] = hslOf(channels(cafeBuildingAccent[id]));
  return hexOf(h, Math.min(1, s * PLUG.neonSaturation), Math.max(l, PLUG.neonLightness));
}
