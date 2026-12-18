import type { CafeBuildingId, CafePlace } from "../contracts/cafe.ts";
import type { AgentRole } from "./layout.ts";
import { DESKS, MANAGER, TOOL_BUILDING_SITES } from "./layout.ts";
import { pathLength } from "./walk.ts";
import type { FloorPoint } from "./walk.ts";

type Point = readonly [number, number, number];

const floorPoint = (p: Point): FloorPoint => ({ x: p[0], z: p[2] });

const SEAT_ROUTES: Readonly<Record<AgentRole, FloorPoint[]>> = Object.fromEntries(
  [
    { role: "manager", seat: MANAGER.stand, route: MANAGER.route },
    ...DESKS.map((d) => ({ role: d.role as string, seat: d.seat, route: d.route })),
  ].map(({ role, seat, route }) => [role, [seat, ...route].map(floorPoint)]),
) as Record<AgentRole, FloorPoint[]>;

const BUILDING_PATHS: Readonly<Record<CafeBuildingId, FloorPoint[]>> = Object.fromEntries(
  (Object.keys(TOOL_BUILDING_SITES) as CafeBuildingId[]).map((id) => [id, TOOL_BUILDING_SITES[id].path.map(floorPoint)]),
) as Record<CafeBuildingId, FloorPoint[]>;

const same = (a: FloorPoint, b: FloorPoint) => a.x === b.x && a.z === b.z;

export function seatRoute(role: AgentRole): FloorPoint[] {
  return SEAT_ROUTES[role];
}

export function seatPoint(role: AgentRole): FloorPoint {
  return SEAT_ROUTES[role][0];
}

export function buildingStand(building: CafeBuildingId): FloorPoint {
  const path = BUILDING_PATHS[building];
  return path[path.length - 1];
}

const cache = new Map<string, FloorPoint[]>();

function outPath(role: AgentRole, building: CafeBuildingId): FloorPoint[] {
  const seat = SEAT_ROUTES[role];
  const walk = BUILDING_PATHS[building];
  const join = same(seat[seat.length - 1], walk[0]) ? 1 : 0;
  return [...seat, ...walk.slice(join)];
}

function betweenPath(from: CafeBuildingId, to: CafeBuildingId): FloorPoint[] {
  const a = BUILDING_PATHS[from];
  const b = BUILDING_PATHS[to];
  let shared = 0;
  while (shared < a.length && shared < b.length && same(a[shared], b[shared])) shared++;
  const junction = Math.max(0, shared - 1);
  return [...a.slice(junction).reverse(), ...b.slice(junction + 1)];
}

export function legPath(role: AgentRole, from: CafePlace, to: CafePlace): FloorPoint[] {
  const key = `${role}|${from}|${to}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let path: FloorPoint[];
  if (from === "seat" && to === "seat") path = [SEAT_ROUTES[role][0]];
  else if (from === "seat") path = outPath(role, to as CafeBuildingId);
  else if (to === "seat") path = outPath(role, from as CafeBuildingId).slice().reverse();
  else if (from === to) path = [buildingStand(from as CafeBuildingId)];
  else path = betweenPath(from as CafeBuildingId, to as CafeBuildingId);
  cache.set(key, path);
  return path;
}

export function legLength(role: AgentRole, from: CafePlace, to: CafePlace): number {
  return pathLength(legPath(role, from, to));
}
