import type { Block, Vec3 } from "../block";
import { DESKS, MANAGER, type AgentRole } from "@/lib/cafe/layout";
import { buildCoffeeShop } from "../coffeeShop";

// One concept = a list of blocks (the room), where the 10 agents stand, and a camera.
export type Placement = { role: AgentRole; at: Vec3; turn: number }; // turn 0 faces +z (the camera)

export type Concept = {
  id: string;
  name: string;
  note: string;
  background: string;
  blocks: Block[];
  agents: Placement[];
  camera: { position: Vec3; target: Vec3; fov: number };
};

export const ISO_CAMERA = { position: [10.5, 10.5, 12.8] as Vec3, target: [0, 0.3, 0] as Vec3, fov: 30 }; // a little further back than /cafe: these canvases are wide

export const coffeeShop = (): Concept => ({
  id: "coffee",
  name: "1. Coffee shop",
  note: "Regulars on laptops at bistro tables, a communal table and a booth. Manager at the register.",
  background: "#2d1e2f",
  blocks: buildCoffeeShop({ withFloor: true }),
  agents: [
    { role: "manager", at: MANAGER.stand, turn: 0 },
    ...DESKS.map((d) => ({ role: d.role as AgentRole, at: d.seat, turn: 0 })),
  ],
  camera: ISO_CAMERA,
});
