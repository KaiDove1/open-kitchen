// The wall map's geometry (step 12, D-041): the replay map's SVG coordinates (web/lib/replay/map.ts, x right, y down,
// 800 wide) laid onto the paper on the back wall (WALL_MAP in layout.ts, x left-right, y up). Pure functions, no
// three.js, so they can be unit-tested. cafe-builder draws the frame and the blank paper; this is the outline and pins.

import { WALL_MAP } from "./layout.ts";
import type { Vec3 } from "./layout.ts";
import { MAP } from "../replay/map.ts";
import { DC_RING, VIRGINIA_RINGS } from "../replay/outline.ts";

// How far in front of the paper (towards the room, +z) the outline and pins are drawn, in metres.
export const WALL_MAP_OUTLINE_LIFT = 0.004;
export const WALL_MAP_PIN_LIFT = 0.008;
// A pin is a flat disc this wide (metres); an approximate pin (region centre) is drawn smaller, since one instanced
// mesh cannot be hollow.
export const WALL_MAP_PIN_RADIUS = 0.028;
export const WALL_MAP_APPROX_SCALE = 0.55;

// A map point (SVG units) on the paper, `lift` metres in front of it.
export function wallPoint(x: number, y: number, lift = 0): Vec3 {
  const [cx, cy, cz] = WALL_MAP.centre;
  return [
    cx + (x / MAP.width - 0.5) * WALL_MAP.width,
    cy + (0.5 - y / MAP.height) * WALL_MAP.height,
    cz + lift,
  ];
}

// The state and DC outlines as line segments for one LineSegments: six numbers per segment (two x, y, z points).
// Every ring is closed.
export function outlineSegments(): Float32Array {
  const rings = [...VIRGINIA_RINGS, DC_RING];
  const out: number[] = [];
  for (const ring of rings) {
    const pts = ring.map(([lon, lat]) => {
      const p = MAP.project(lon, lat);
      return wallPoint(p.x, p.y, WALL_MAP_OUTLINE_LIFT);
    });
    for (let i = 0; i < pts.length; i++) out.push(...pts[i], ...pts[(i + 1) % pts.length]);
  }
  return new Float32Array(out);
}
