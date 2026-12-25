// Where everything stands in the coffee shop. Plain data, no React, no three.js.
// Change a number here and the room (and the agents' seats) move; no component needs editing.
//
// Units are metres. Y is up. The floor centre is the origin and the floor top is y = 0.
// Positions are [x, y, z]. The camera looks in from +x, +z (front right), so "front" means larger z.
// Two walls stand (the cut-away rule): the LEFT wall (x = -5.5, sage green, glass front door) and the
// BACK wall (z = -3.5, brick). On screen the left wall is upper left and the back wall is upper right, which
// matches the two walls in the reference picture. The right and front sides are open.
// Agents sit facing +z (towards the camera): the chair is behind, the table in front.
// See docs/CAFE_VIEW.md section 9.2.

import { BUILDING_VISITORS, type CafeBuildingDocks, type CafeBuildingId, type CafeBuildingSites, type CafePoint } from "../contracts/cafe.ts";
import { MAP } from "../replay/map.ts";

export type Vec3 = [number, number, number];

// ---- Room shell ----------------------------------------------------------------------------------------------

export const FLOOR = { width: 11, depth: 7, thickness: 0.15 } as const; // x -5.5..5.5, z -3.5..3.5
export const WALL = { height: 2.8, thickness: 0.15, capHeight: 0.06 } as const;

export const DOOR = { z: 1.0, width: 0.9, height: 2.0 } as const; // glass door in the left wall (x = -5.5)

// How the front door swings (step 12 follow-up). The leaf is hinged on its back edge (z = 0.55) at the wall's outer
// face and opens INWARD (its free edge moves to x > -5.5) by openAngle, standing out into the room along +x beside the back jamb.
// Used by room/Door.tsx.
export const DOOR_SWING = {
  hingeZ: DOOR.z - DOOR.width / 2,
  hingeX: -FLOOR.width / 2,
  openAngle: (85 * Math.PI) / 180,
  outward: false,
} as const;

// ---- Desks and agents ----------------------------------------------------------------------------------------

export type AgentRole =
  | "manager"
  | "scout_1"
  | "scout_2"
  | "scout_3"
  | "menu"
  | "analyst"
  | "pricer"
  | "forecaster"
  | "drafter"
  | "checker";

export type Team = "field" | "analysis" | "check" | "manager";

export const DESK_OFFSET_Z = 0.65; // the table spot is this far in front of the seat

export type DeskStation = {
  role: Exclude<AgentRole, "manager">;
  team: Team;
  seat: Vec3; // where the agent sits (chair centre on the floor)
  desk: Vec3; // the agent's spot at the table (laptop goes here)
  route: Vec3[]; // waypoints from the seat to the door, then outside (walking out; reverse to come back)
};

// Waypoints near the door (CAFE_VIEW 9.2: wp_door, wp_outside).
export const WP_DOOR: Vec3 = [-5.0, 0, DOOR.z];
export const WP_OUTSIDE: Vec3 = [-6.3, 0, DOOR.z];

// Walkways. Everyone ends up on the front lane (z = 1.3), walks west along it, and leaves by the door.
const LANE_Z = 1.3; // between the communal table's front chairs and the bistro chairs
const BACK_LANE_Z = -1.4; // behind the communal table's agents, in front of the booth tables
const WEST_GAP_X = -2.9; // gap between the communal table's west end and the pastry case
const LANE_END: Vec3 = [-4.6, 0, LANE_Z];

function seatAt(role: DeskStation["role"], team: Team, x: number, z: number, route: Vec3[]): DeskStation {
  return { role, team, seat: [x, 0, z], desk: [x, 0, z + DESK_OFFSET_Z], route: [...route, LANE_END, WP_DOOR, WP_OUTSIDE] };
}

// Bistro and window tables (round, white chairs): the field team. Route: straight north to the front lane.
const BISTRO_Z = 1.9;
const bistro = (role: DeskStation["role"], x: number) => seatAt(role, "field", x, BISTRO_Z, [[x, 0, LANE_Z]]);

// Communal table (green-seat chairs): the analysis team, on the back side. Route: step back, west, down the gap.
const COMMUNAL_SEAT_Z = -0.75;
const communal = (role: DeskStation["role"], x: number) =>
  seatAt(role, "analysis", x, COMMUNAL_SEAT_Z, [[x, 0, BACK_LANE_Z], [WEST_GAP_X, 0, BACK_LANE_Z], [WEST_GAP_X, 0, LANE_Z]]);

// 9 seats: the field team at bistro/window tables, the analysis team at the communal table,
// the checker in a booth on the brick wall.
export const DESKS: DeskStation[] = [
  bistro("scout_1", -4.3),
  bistro("scout_2", -2.5),
  bistro("scout_3", -0.7),
  bistro("menu", 1.1),
  communal("analyst", -1.8),
  communal("pricer", -0.6),
  communal("forecaster", 0.6),
  communal("drafter", 1.8),
  seatAt("checker", "check", 3.8, -3.05, [[2.85, 0, -2.9], [2.85, 0, BACK_LANE_Z], [WEST_GAP_X, 0, BACK_LANE_Z], [WEST_GAP_X, 0, LANE_Z]]),
];

// The manager stands behind the register, inside the L of the counter, facing the camera.
export const MANAGER = {
  role: "manager" as const,
  team: "manager" as const,
  stand: [-4.1, 0, -1.75] as Vec3,
  route: [[WEST_GAP_X, 0, -1.6], [WEST_GAP_X, 0, LANE_Z], LANE_END, WP_DOOR, WP_OUTSIDE] as Vec3[],
};

// ---- Furniture and props -------------------------------------------------------------------------------------

export const MATCHA_STATION = {
  at: [-3.95, 0, MANAGER.stand[2] - 0.65] as Vec3,
  width: 1.4,
  depth: 0.55,
  height: 0.9,
};

// L-shaped counter: a long arm along the sage wall and a short arm along the brick wall.
// Counter height 0.9, white top. The pastry case closes the L at the front, the manager works inside it.
export const COUNTER = {
  height: 0.9,
  longArm: { x: -5.1, z0: -3.45, z1: -0.9, depth: 0.7 }, // centre x of the arm; runs z0..z1
  shortArm: { z: -3.1, x0: -4.75, x1: -2.2, depth: 0.7 }, // centre z of the arm; runs x0..x1
  pastryCase: { x0: -4.75, x1: -3.1, z: -0.65, depth: 0.6, height: 1.1 },
  espressoMachines: [[-5.15, -2.15], [-5.15, -1.5]] as [number, number][], // [x, z] on the long arm
  grinders: [[-5.15, -3.05], [-5.15, -2.75]] as [number, number][],
  register: [-5.1, -1.0] as [number, number],
  sink: [-3.6, -3.1] as [number, number],
};

// Round bistro tables (the field team) and the empty ones. `side` is the second chair: -1 west, +1 east.
export const BISTRO_TABLES: { x: number; z: number; side: 1 | -1 }[] = [
  ...DESKS.filter((d) => d.team === "field").map((d) => ({ x: d.desk[0], z: d.desk[2], side: 1 as const })),
  { x: 3.1, z: 2.5, side: -1 },
  { x: 4.7, z: 1.5, side: -1 },
];

// Communal table: three tops end to end. Chairs on the front side and the east end are empty.
export const COMMUNAL = {
  x0: -2.4, x1: 2.4, z: 0, depth: 0.8, height: 0.75,
  frontChairsX: [-1.2, 1.2],
  endChairs: [[2.8, 0]] as [number, number][],
};

// Tan leather booths against the brick wall: a bench with a high back, facing +z, and a table in front.
export const BOOTHS = [
  { x: 1.7, width: 1.7, empty: true },
  { x: 3.8, width: 1.7, empty: false }, // the checker's booth
];
export const BOOTH_TABLE_Z = -2.4;

// Small two-seat table by the door.
export const DOOR_TABLE = { table: [-4.9, 0, 0.0] as Vec3, chairs: [{ at: [-4.2, 0, 0.0] as Vec3, turn: -Math.PI / 2 }, { at: [-4.9, 0, -0.62] as Vec3, turn: 0 }] };
export const DOORMAT = { x: -4.65, z: DOOR.z, width: 1.0, depth: 0.8 };

// Back wall (brick) features: windows [x0, x1], art and chalkboards [centre x, width], beams [x].
export const BACK_WALL = {
  windows: [[-1.5, 0.5], [2.3, 4.3]] as [number, number][],
  art: [{ x: 0.9, w: 0.5, h: 0.65 }] as { x: number; w: number; h: number }[],
  chalkboards: [] as { x: number; w: number; h: number; y: number }[],
  shelves: [{ x: 1.85, y: 1.45 }, { x: 1.85, y: 1.85 }],
  beams: [1.0, 4.9],
  menuBoard: { x: 4.65, y: 2.0, w: 0.5, h: 0.8 },
  prints: [{ x: 5.2, y: 1.2, w: 0.3, h: 0.4 }, { x: 4.85, y: 1.05, w: 0.22, h: 0.22 }] as { x: number; y: number; w: number; h: number }[],
  sconces: [{ x: 5.3, y: 1.9 }] as { x: number; y: number }[],
  stringLights: [{ x0: 2.45, x1: 5.35, y: 2.47, sag: 0.05 }] as { x0: number; x1: number; y: number; sag: number }[],
};

// Left wall (sage) features, positions along z: windows [z0, z1], chalkboard.
export const LEFT_WALL = {
  windows: [[-3.1, -1.3], [1.8, 3.3]] as [number, number][],
  chalkboard: { z: -0.25, w: 0.8, h: 0.9, y: 1.5 },
  beams: [-3.0, 0.0, 3.0],
  prints: [] as { z: number; y: number; w: number; h: number }[],
  sconces: [{ z: 1.65, y: 1.7 }] as { z: number; y: number }[],
  stringLights: [{ z0: -3.2, z1: -1.3, y: 2.53, sag: 0.04 }] as { z0: number; z1: number; y: number; sag: number }[],
};

const MAP_WIDTH = 3.4;
export const WALL_MAP = {
  wall: "back" as const,
  centre: [-3.3, 1.7, -3.445] as Vec3,
  width: MAP_WIDTH,
  height: (MAP_WIDTH * MAP.height) / MAP.width,
};

export const MISSION_BOARD = {
  case: { centre: [-3.45, 3.4, -3.5] as Vec3, width: 3.7, height: 0.95, depth: 0.08 },
  posts: { x: [-4.65, -2.25] as const, size: 0.08 },
  lamp: { x0: -4.95, step: 0.5, y: 3.52, width: 0.36, height: 0.5, stoppedHeight: 0.45 },
  strip: { x: -3.45, y: 3.08, width: 3.36, height: 0.2 },
  plateDepth: 0.015,
  faceZ: -3.44,
};

export const missionLampX = (i: number) => MISSION_BOARD.lamp.x0 + i * MISSION_BOARD.lamp.step;

export type PlantKind = "fiddle" | "monstera" | "snake" | "cactus" | "palm" | "fern";

export const PLANTS: { at: Vec3; big: boolean; kind: PlantKind }[] = [
  { at: [-5.05, 0, 3.05], big: true, kind: "fiddle" },
  { at: [5.0, 0, 3.0], big: true, kind: "monstera" },
  { at: [5.05, 0, 0.6], big: false, kind: "snake" },
  { at: [-2.0, 0, -3.1], big: false, kind: "cactus" },
  { at: [0.1, 0, -3.1], big: true, kind: "palm" },
  { at: [5.1, 0, -3.1], big: true, kind: "fern" },
];

export const HANGING_PLANTS: Vec3[] = [[-5.05, 0, -3.0], [-5.05, 0, 3.0], [4.9, 0, -3.0]];

export const variant = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length];

export const CHAIR_KINDS = ["bentwood", "metal", "stool", "upholstered"] as const;
export type ChairKind = (typeof CHAIR_KINDS)[number];
export const LAPTOP_KINDS = ["silver", "dark", "stickers", "tablet"] as const;
export type LaptopKind = (typeof LAPTOP_KINDS)[number];
export const CUP_KINDS = ["mug", "paper", "glass", "espresso", "latte"] as const;
export type CupKind = (typeof CUP_KINDS)[number];
export const TABLE_PLANT_KINDS = ["herb", "succulent", "flower", "cactus"] as const;
export type TablePlantKind = (typeof TABLE_PLANT_KINDS)[number];
export const SHELF_KINDS = ["cups", "beans", "books", "jars"] as const;
export type ShelfKind = (typeof SHELF_KINDS)[number];
export const PENDANT_KINDS = ["dome", "cone", "globe", "cage"] as const;
export type PendantKind = (typeof PENDANT_KINDS)[number];

export const LIGHT_SWITCH = { x: -FLOOR.width / 2, y: 1.2, z: 0.4 } as const;
export const RUG = { x: 2.75, z: -2.15, width: 3.9, depth: 1.9 } as const;
export const UMBRELLA_STAND = { x: -5.2, z: 1.8 } as const;
const WALL_CLOCK_Y = 1.8;
const WALL_CLOCK_SIZE = 0.42;
const WALL_CLOCK_PANEL_HEIGHT = 0.17;
export const WALL_CLOCK = {
  wall: "left" as const,
  z: -0.975,
  y: WALL_CLOCK_Y,
  size: WALL_CLOCK_SIZE,
  panel: { width: 0.5, height: WALL_CLOCK_PANEL_HEIGHT, y: WALL_CLOCK_Y - (WALL_CLOCK_SIZE + 0.1) / 2 - WALL_CLOCK_PANEL_HEIGHT / 2 },
};
export const COUNTER_HERBS: [number, number][] = [[-2.4, -3.2], [-2.35, -2.95]];

// Black pendant lamps hang over the gaps between agents. From the camera a lamp 2 m up appears about 0.76 m
// further "up the screen" (towards -x, -z) than where it hangs, so these are placed so no shade covers a head.
export const LAMPS: Vec3[] = [
  [-1.64, 0, 0.0], [-0.44, 0, 0.0], [0.76, 0, 0.0], [1.96, 0, 0.0],
  [-2.64, 0, 2.7], [0.96, 0, 2.7],
  [3.1, 0, -2.0],
];

export const CLICKABLE_PROPS = {
  cup: { at: [-4.08, COUNTER.height, -2.9] as Vec3 },
  plant: { at: [5.0, 0, -0.9] as Vec3 },
  bell: { at: [-1.1, 0.75, 0.3] as Vec3 },
  radio: { at: [-4.6, COUNTER.pastryCase.height, COUNTER.pastryCase.z] as Vec3, turn: 0.5 },
  lamp: { at: [-4.98, 0.75, -0.2] as Vec3, turn: 0.8 },
  vacuum: { home: [3.9, 0, -0.2] as Vec3, loopRadius: 0.35 },
  cookieJar: { at: [-3.22, COUNTER.pastryCase.height, COUNTER.pastryCase.z + 0.03] as Vec3 },
  blinds: { window: 0, top: 2.22, drop: 1.15, rolled: 0.3 },
};

export const TOOL_STREET = {
  frontX: -11.2,
  dockX: -10.6,
  walkX: -10.1,
  farWalk: { x0: -11.2, x1: -10.0, z0: -5.6, z1: 11.9 },
  road: { x0: -10.0, x1: -7.7 },
  nearWalk: { x0: -7.7, x1: -5.65 },
  z0: -3.65,
  z1: 12.2,
  frontWalk: { x1: 5.65, z0: 3.65, z1: 5.15 },
  crossing: { z0: DOOR.z - 0.4, z1: DOOR.z + 0.4 },
  lane: { z0: DOOR.z - 0.3, z1: DOOR.z + 0.3 },
} as const;

type ToolSpot = { z: number; reach: number; signY: number; signReach: number; slotZ?: number };

export const BUILDING_SCALE = 1.35;

const TOOL_SPOTS: Record<CafeBuildingId, ToolSpot> = {
  square: { z: -3.95, reach: 1.27, signY: 2.63, signReach: 1.0 },
  web: { z: -0.1, reach: 1.42, signY: 2.43, signReach: 1.04 },
  weather: { z: 3.4, reach: 1.04, signY: 2.43, signReach: 0.79 },
  calendar: { z: 6.63, reach: 0.96, signY: 1.89, signReach: 0.93 },
  phone: { z: 9.93, reach: 0.6, signY: 2.45, signReach: 0.6, slotZ: 10.48 },
};

const DOCK_ZS: Record<CafeBuildingId, readonly number[]> = {
  square: [-2.8, -3.6, -4.4],
  web: [1.1, 0.3, -0.5, -1.3],
  weather: [3.4],
  calendar: [6.63],
  phone: [10.48],
};

function docksFor(id: CafeBuildingId): CafeBuildingDocks {
  return Object.fromEntries(BUILDING_VISITORS[id].map((role, i) => [role, [TOOL_STREET.dockX, 0, DOCK_ZS[id][i]] as CafePoint]));
}

function toolSite(id: CafeBuildingId, footprint: readonly [number, number], height: number): CafeBuildingSites[CafeBuildingId] {
  const spot = TOOL_SPOTS[id];
  const x = TOOL_STREET.frontX - spot.reach;
  const slotZ = spot.slotZ ?? spot.z;
  return {
    at: [x, 0, spot.z],
    facing: Math.PI / 2,
    footprint,
    height,
    sign: [x + spot.signReach + 0.05, spot.signY, slotZ],
    docks: docksFor(id),
    path: [
      WP_OUTSIDE,
      [TOOL_STREET.walkX, 0, DOOR.z],
      [TOOL_STREET.walkX, 0, slotZ],
      [TOOL_STREET.dockX, 0, slotZ],
    ] as CafePoint[],
  };
}

export const TOOL_BUILDING_SITES: CafeBuildingSites = {
  square: toolSite("square", [2.3, 2.0], 3.0),
  web: toolSite("web", [2.7, 2.2], 3.5),
  weather: toolSite("weather", [1.5, 1.5], 3.5),
  calendar: toolSite("calendar", [1.9, 1.8], 4.2),
  phone: toolSite("phone", [1.2, 1.6], 3.1),
};

export const WEATHER_SUN_LOCAL = { x: 0.18, y: 2.3, radius: 0.36 } as const;

const weatherSite = TOOL_BUILDING_SITES.weather;
export const WEATHER_SUN: Vec3 = [
  weatherSite.at[0],
  WEATHER_SUN_LOCAL.y * BUILDING_SCALE,
  weatherSite.at[2] - WEATHER_SUN_LOCAL.x * BUILDING_SCALE,
];

export type StreetDecorKind = "tree" | "planter" | "bench" | "bikeRack" | "bollards" | "lampPost" | "bin";
export type StreetDecor = { kind: StreetDecorKind; at: Vec3; turn?: number };

const FAR_STRIP_X = -10.95;
const NEAR_STRIP_X = -6.3;
const FACE_FAR_FROM_NEAR = -Math.PI / 2;

export const TELEPHONE_POLE = { x: -6.5, z: 4.1 } as const;
export const TELEPHONE_POLE_HALF = { x: 1, z: 0.4 } as const;

export const STREET_DECOR: StreetDecor[] = [
  { kind: "tree", at: [FAR_STRIP_X, 0, -5.2] },
  { kind: "lampPost", at: [FAR_STRIP_X, 0, -2.1] },
  { kind: "bikeRack", at: [FAR_STRIP_X, 0, 1.9] },
  { kind: "lampPost", at: [FAR_STRIP_X, 0, 4.9] },
  { kind: "tree", at: [FAR_STRIP_X, 0, 8.4] },
  { kind: "lampPost", at: [FAR_STRIP_X, 0, 11.6] },
  { kind: "bollards", at: [-10.5, 0, 11.9] },
  { kind: "bin", at: [NEAR_STRIP_X, 0, 5.45] },
  { kind: "bench", at: [NEAR_STRIP_X, 0, 6.15], turn: FACE_FAR_FROM_NEAR },
  { kind: "planter", at: [NEAR_STRIP_X, 0, 8.6] },
  { kind: "bench", at: [NEAR_STRIP_X, 0, 9.8], turn: FACE_FAR_FROM_NEAR },
  { kind: "bin", at: [NEAR_STRIP_X, 0, 10.6] },
  { kind: "tree", at: [NEAR_STRIP_X, 0, 11.7] },
];
