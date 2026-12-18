import { COMMUNAL, COUNTER, DOOR, FLOOR, LIGHT_SWITCH, WALL_MAP, type Vec3 } from "@/lib/cafe/layout";

export type Hotspot = { id: string; name: string; centre: Vec3; size: Vec3; toggle?: boolean };

const long = COUNTER.longArm;
const pastry = COUNTER.pastryCase;

export const HOTSPOTS: Hotspot[] = [
  {
    id: "counter",
    name: "Manager's counter",
    centre: [long.x, COUNTER.height / 2, (long.z0 + long.z1) / 2],
    size: [long.depth, COUNTER.height, long.z1 - long.z0],
  },
  {
    id: "pastry",
    name: "Pastry case",
    centre: [(pastry.x0 + pastry.x1) / 2, pastry.height / 2, pastry.z],
    size: [pastry.x1 - pastry.x0, pastry.height, pastry.depth],
  },
  {
    id: "door",
    name: "Front door",
    centre: [-FLOOR.width / 2, DOOR.height / 2, DOOR.z],
    size: [0.16, DOOR.height, DOOR.width],
  },
  {
    id: "map",
    name: "Wall map",
    centre: [WALL_MAP.centre[0], WALL_MAP.centre[1], -FLOOR.depth / 2 + 0.08],
    size: [WALL_MAP.width + 0.15, WALL_MAP.height + 0.15, 0.16],
  },
  {
    id: "table",
    name: "Analysis table",
    centre: [0, COMMUNAL.height / 2, COMMUNAL.z],
    size: [COMMUNAL.x1 - COMMUNAL.x0, COMMUNAL.height, COMMUNAL.depth],
  },
  {
    id: "switch",
    name: "Light switch: click to flip day and night",
    centre: [LIGHT_SWITCH.x + 0.05, LIGHT_SWITCH.y, LIGHT_SWITCH.z],
    size: [0.2, 0.3, 0.2],
    toggle: true,
  },
];

