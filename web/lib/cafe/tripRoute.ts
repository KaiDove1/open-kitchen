import { cafeBuildingDock } from "../contracts/cafe.ts";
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

const same = (a: FloorPoint, b: FloorPoint) => a.x === b.x && a.z === b.z;

const WAY_TO_FRONT_WALK = 2;

function frontWalkPoints(building: CafeBuildingId, role: AgentRole): FloorPoint[] {
  const site = TOOL_BUILDING_SITES[building];
  const way = site.path.slice(0, site.path.length - WAY_TO_FRONT_WALK).map(floorPoint);
  const lane = floorPoint(site.path[site.path.length - WAY_TO_FRONT_WALK]);
  const dock = floorPoint(cafeBuildingDock(site, role));
  const sin = Math.sin(site.facing);
  const cos = Math.cos(site.facing);
  const across = lane.x * sin + lane.z * cos;
  const along = dock.x * cos - dock.z * sin;
  const snap = (v: number) => Math.round(v * 1e6) / 1e6;
  return [...way, { x: snap(across * sin + along * cos), z: snap(across * cos - along * sin) }, dock];
}

export function seatRoute(role: AgentRole): FloorPoint[] {
  return SEAT_ROUTES[role];
}

export function seatPoint(role: AgentRole): FloorPoint {
  return SEAT_ROUTES[role][0];
}

export function buildingStand(building: CafeBuildingId, role: AgentRole): FloorPoint {
  return floorPoint(cafeBuildingDock(TOOL_BUILDING_SITES[building], role));
}

export function buildingFacing(building: CafeBuildingId): number {
  return TOOL_BUILDING_SITES[building].facing;
}

const cache = new Map<string, FloorPoint[]>();

function outPath(role: AgentRole, building: CafeBuildingId): FloorPoint[] {
  const seat = SEAT_ROUTES[role];
  const walk = frontWalkPoints(building, role);
  const join = same(seat[seat.length - 1], walk[0]) ? 1 : 0;
  return [...seat, ...walk.slice(join)];
}

function betweenPath(role: AgentRole, from: CafeBuildingId, to: CafeBuildingId): FloorPoint[] {
  const a = frontWalkPoints(from, role);
  const b = frontWalkPoints(to, role);
  return [a[a.length - 1], a[a.length - 2], b[b.length - 2], b[b.length - 1]].filter((p, i, all) => i === 0 || !same(p, all[i - 1]));
}

export function legPath(role: AgentRole, from: CafePlace, to: CafePlace): FloorPoint[] {
  const key = `${role}|${from}|${to}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let path: FloorPoint[];
  if (from === "seat" && to === "seat") path = [SEAT_ROUTES[role][0]];
  else if (from === "seat") path = outPath(role, to as CafeBuildingId);
  else if (to === "seat") path = outPath(role, from as CafeBuildingId).slice().reverse();
  else if (from === to) path = [buildingStand(from as CafeBuildingId, role)];
  else path = betweenPath(role, from as CafeBuildingId, to as CafeBuildingId);
  cache.set(key, path);
  return path;
}

export function legLength(role: AgentRole, from: CafePlace, to: CafePlace): number {
  return pathLength(legPath(role, from, to));
}
