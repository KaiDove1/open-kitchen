import type { CafeBuildingId } from "../contracts/cafe.ts";
import { TOOL_STREET } from "./layout.ts";
import { PLUG } from "./plugGlow.ts";

export type CordPoint = [number, number, number];
export type CordEnds = { start: CordPoint; end: CordPoint };
export type CordState = { building: CafeBuildingId | null; extend: number };

export function socketPoint(dock: CordPoint, facing: number, out: CordPoint = [0, 0, 0]): CordPoint {
  const { facadeInset, socketY } = PLUG.cord;
  const socketBehind = TOOL_STREET.dockX - TOOL_STREET.frontX - facadeInset;
  out[0] = dock[0] - Math.sin(facing) * socketBehind;
  out[1] = socketY;
  out[2] = dock[2] - Math.cos(facing) * socketBehind;
  return out;
}

export function cordEnds(dock: CordPoint, facing: number, robot: { x: number; z: number }, out: CordEnds = { start: [0, 0, 0], end: [0, 0, 0] }): CordEnds {
  const start = socketPoint(dock, facing, out.start);
  let dx = start[0] - robot.x;
  let dz = start[2] - robot.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) {
    dx = -Math.sin(facing);
    dz = -Math.cos(facing);
  } else {
    dx /= length;
    dz /= length;
  }
  out.end[0] = robot.x + dx * PLUG.cord.backReach;
  out.end[1] = PLUG.cord.backY;
  out.end[2] = robot.z + dz * PLUG.cord.backReach;
  return out;
}

export function cordControl({ start, end }: CordEnds, facing: number, out: CordPoint = [0, 0, 0]): CordPoint {
  const { sag, out: bow } = PLUG.cord;
  out[0] = (start[0] + end[0]) / 2 + Math.sin(facing) * bow * 2;
  out[1] = (start[1] + end[1]) / 2 - sag * 2;
  out[2] = (start[2] + end[2]) / 2 + Math.cos(facing) * bow * 2;
  return out;
}

export function cordPoint(start: CordPoint, control: CordPoint, end: CordPoint, t: number): CordPoint {
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  return [0, 1, 2].map((i) => a * start[i] + b * control[i] + c * end[i]) as CordPoint;
}

function distance(p: CordPoint, q: CordPoint): number {
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export function cordLength(start: CordPoint, control: CordPoint, end: CordPoint): number {
  const chord = distance(start, end);
  return (distance(start, control) + distance(control, end) + chord) / 2 + chord / 2;
}

export function stepCord(state: CordState, building: CafeBuildingId | null, seconds: number, reduced: boolean): void {
  if (building) {
    if (state.building !== building) {
      state.building = building;
      state.extend = 0;
    }
    const span = reduced ? 0 : PLUG.cord.shootSeconds;
    state.extend = span === 0 ? 1 : Math.min(1, state.extend + seconds / span);
    return;
  }
  const span = reduced ? 0 : PLUG.cord.retractSeconds;
  state.extend = span === 0 ? 0 : Math.max(0, state.extend - seconds / span);
  if (state.extend === 0) state.building = null;
}
