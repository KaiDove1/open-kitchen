// The wall map's geometry (step 12, D-041): the replay map's SVG coordinates (web/lib/replay/map.ts, x right, y down,
// 800 wide) laid onto the paper on the back wall (WALL_MAP in layout.ts, x left-right, y up). Pure functions, no
// three.js, so they can be unit-tested. cafe-builder draws the frame and the blank paper; this is the outline and pins.

import { WALL_MAP } from "./layout.ts";
import type { Vec3 } from "./layout.ts";
import { MAP } from "../replay/map.ts";
import { DC_RING, VIRGINIA_RINGS } from "../replay/outline.ts";

// How far in front of the paper (towards the room, +z) the outline and pins are drawn, in metres.
export const WALL_MAP_LAND_LIFT = 0.002;
export const WALL_MAP_LAND_COLOUR = "#5c8a4c";
export const WALL_MAP_OUTLINE_LIFT = 0.004;
export const WALL_MAP_PIN_LIFT = 0.008;
export const WALL_MAP_PIN_RADIUS = 0.13;
export const WALL_MAP_APPROX_SCALE = 0.8;

// A map point (SVG units) on the paper, `lift` metres in front of it.
export function wallPoint(x: number, y: number, lift = 0): Vec3 {
  const [cx, cy, cz] = WALL_MAP.centre;
  return [
    cx + (x / MAP.width - 0.5) * WALL_MAP.width,
    cy + (0.5 - y / MAP.height) * WALL_MAP.height,
    cz + lift,
  ];
}

export function screenDotPixels(canvasWidth: number): number {
  return Math.min(9, Math.max(4, Math.floor(canvasWidth / 72)));
}

export function screenDotWallClearance(viewForwardZ: number, zoom: number, dotPixels: number): number {
  const facing = Math.min(1, Math.max(0.2, Math.abs(viewForwardZ)));
  return ((dotPixels / 2 + 1) / zoom) * (Math.sqrt(1 - facing * facing) / facing);
}

export function landRings(lift = WALL_MAP_LAND_LIFT): Vec3[][] {
  return [...VIRGINIA_RINGS, DC_RING].map((ring) =>
    ring.map(([lon, lat]) => {
      const p = MAP.project(lon, lat);
      return wallPoint(p.x, p.y, lift);
    }),
  );
}

export function outlineSegments(): Float32Array {
  const out: number[] = [];
  for (const pts of landRings(WALL_MAP_OUTLINE_LIFT)) {
    for (let i = 0; i < pts.length; i++) out.push(...pts[i], ...pts[(i + 1) % pts.length]);
  }
  return new Float32Array(out);
}
