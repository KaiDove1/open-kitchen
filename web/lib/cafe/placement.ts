import type { CafeCharacterFrame, CafeRole } from "../contracts/cafe.ts";
import { buildingFacing, legPath, seatPoint } from "./tripRoute.ts";
import { pathLength, pointAlongPath } from "./walk.ts";

export type Placement = {
  x: number;
  z: number;
  heading: number;
  moving: boolean;
  atSeat: boolean;
};

export function legProgress(leg: { startMs: number; endMs: number }, t: number): number {
  const span = leg.endMs - leg.startMs;
  if (span <= 0) return t >= leg.endMs ? 1 : 0;
  return Math.min(1, Math.max(0, (t - leg.startMs) / span));
}

export function placementAt(c: Pick<CafeCharacterFrame, "role" | "leg">, t: number): Placement {
  const seat = seatPoint(c.role);
  const leg = c.leg;
  if (!leg) return { x: seat.x, z: seat.z, heading: 0, moving: false, atSeat: true };
  const p = legProgress(leg, t);
  const path = legPath(c.role, leg.from, leg.to);
  const at = pointAlongPath(path, p * pathLength(path));
  const atSeat = (p <= 0 && leg.from === "seat") || (p >= 1 && leg.to === "seat");
  const dockedAt = p <= 0 ? leg.from : p >= 1 || pathLength(path) === 0 ? leg.to : "seat";
  if (dockedAt !== "seat") return { x: at.x, z: at.z, heading: buildingFacing(dockedAt), moving: p > 0 && p < 1, atSeat };
  return { x: at.x, z: at.z, heading: atSeat ? 0 : at.heading, moving: p > 0 && p < 1, atSeat };
}

export function bubbleHangsBelow(role: CafeRole): boolean {
  return role === "manager";
}

export function bubbleKeepsWallMapClear(role: CafeRole): boolean {
  return role === "manager";
}
