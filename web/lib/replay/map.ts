// The map's coordinate frame (step 11, D-040), shared by /ops/[id]/replay and the cafe wall map (step 12).
// Equirectangular projection: x is scaled by cos(37.5 deg) so a degree of longitude is drawn as wide as it is on the
// ground at Virginia's latitude. Pure functions, no React.
import type { MapProjection } from "../contracts/replay.ts";
import { DC_RING, VIRGINIA_RINGS } from "./outline.ts";
import type { Ring } from "./outline.ts";

export const MAP_BOUNDS = { lonMin: -83.7, lonMax: -75.0, latMin: 36.5, latMax: 39.5 } as const;
const WIDTH = 800;
const K = Math.cos((37.5 * Math.PI) / 180);
const HEIGHT = Math.round((WIDTH * (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin)) / ((MAP_BOUNDS.lonMax - MAP_BOUNDS.lonMin) * K));

export const MAP: MapProjection = {
  width: WIDTH,
  height: HEIGHT,
  project(lon: number, lat: number) {
    return {
      x: ((lon - MAP_BOUNDS.lonMin) / (MAP_BOUNDS.lonMax - MAP_BOUNDS.lonMin)) * WIDTH,
      y: ((MAP_BOUNDS.latMax - lat) / (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin)) * HEIGHT,
    };
  },
};

function ringPath(ring: Ring): string {
  return (
    ring
      .map(([lon, lat], i) => {
        const p = MAP.project(lon, lat);
        return `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(" ") + " Z"
  );
}

// SVG path data for the outline. "virginia" = mainland + Eastern Shore, "dc" = the District, "all" (default) = both.
export function outlinePath(which: "virginia" | "dc" | "all" = "all"): string {
  const parts: string[] = [];
  if (which !== "dc") for (const r of VIRGINIA_RINGS) parts.push(ringPath(r));
  if (which !== "virginia") parts.push(ringPath(DC_RING));
  return parts.join(" ");
}
