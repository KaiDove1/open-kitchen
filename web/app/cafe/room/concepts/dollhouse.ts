import { Pen } from "../block";
import { chair, laptop } from "../furniture";
import type { Concept, Placement } from "./concept";

// Concept: dollhouse cutaway. A side view of a two-floor building cut open at the front.
// Upstairs: scouts (left) and analysts (right). Downstairs: a lobby with a door (left), stairs, the back office (right).
const Z0 = -1.5; // back wall
const Z1 = 1.5; // front edge (open)
const FLOOR_Y = 2.6; // top of the ground-floor ceiling (floor of the upper rooms is FLOOR_Y + 0.2)
const UP = FLOOR_Y + 0.2;

function desk(p: Pen, x: number, y: number, z: number, screens: boolean) {
  p.box([x, y + 0.75, z], [0.9, 0.04, 0.5], "wood");
  p.box([x - 0.4, y + 0.36, z], [0.05, 0.72, 0.44], "woodDark");
  p.box([x + 0.4, y + 0.36, z], [0.05, 0.72, 0.44], "woodDark");
  laptop(p.at(x, y, z));
  if (screens) p.box([x + 0.3, y + 0.9, z + 0.1], [0.04, 0.22, 0.3], "teal");
}

export const dollhouse = (): Concept => {
  const p = new Pen();
  const agents: Placement[] = [];
  // ground, base edge, back wall per room (colour tells the team), side walls, dividers
  p.slab(-6.2, 6.2, -0.3, 0, Z0 - 0.3, Z1 + 0.6, "street");
  p.slab(-5.5, 5.5, -0.15, 0.0, Z0, Z1, "wood");
  p.slab(-5.5, -2.0, 0, FLOOR_Y, Z0 - 0.15, Z0, "cream"); // lobby
  p.slab(-2.0, 0.4, 0, FLOOR_Y, Z0 - 0.15, Z0, "tileWhite"); // stair hall
  p.slab(0.4, 5.5, 0, FLOOR_Y, Z0 - 0.15, Z0, "sageDark"); // back office
  p.slab(-5.5, -2.0, UP, UP + 2.6, Z0 - 0.15, Z0, "sage"); // scouts
  p.slab(-2.0, 0.4, UP, UP + 2.6, Z0 - 0.15, Z0, "tileWhite");
  p.slab(0.4, 5.5, UP, UP + 2.6, Z0 - 0.15, Z0, "sky"); // analysts
  for (const x of [-5.65, 5.5]) p.slab(x, x + 0.15, 0, UP + 2.6, Z0 - 0.15, Z1, "brick");
  for (const x of [-2.0, 0.4]) {
    p.slab(x - 0.07, x + 0.07, 0, FLOOR_Y, Z0, Z1, "cream");
    p.slab(x - 0.07, x + 0.07, UP, UP + 2.6, Z0, Z1, "cream");
  }
  // floors between: left and right slabs, open over the stairs
  p.slab(-5.5, -2.0, FLOOR_Y, UP, Z0, Z1, "woodDark");
  p.slab(0.4, 5.5, FLOOR_Y, UP, Z0, Z1, "woodDark");
  p.slab(-5.5, 5.5, UP + 2.6, UP + 2.8, Z0 - 0.15, Z1, "cap"); // ceiling slab
  // roof: two tilted slabs and a chimney
  p.box([-2.9, UP + 3.55, 0], [6.0, 0.22, 3.8], "tileRed", 0, 0.27);
  p.box([2.9, UP + 3.55, 0], [6.0, 0.22, 3.8], "tileRed", 0, -0.27);
  p.slab(3.6, 4.2, UP + 3.0, UP + 5.2, Z0 + 0.3, Z0 + 0.9, "brick");
  // stairs: eight solid steps climbing east from the lobby edge to the upper floor
  for (let i = 0; i < 8; i++) {
    const x0 = -2.0 + i * 0.3;
    p.slab(x0, x0 + 0.3, 0, 0.325 * (i + 1), Z0 + 0.2, Z0 + 1.4, i % 2 ? "wood" : "woodDark");
  }
  // stair handrail up the stairwell
  p.box([-0.8, 1.85, Z0 + 1.45], [2.6, 0.05, 0.05], "dark", 0, 0.92);
  // door and window in the back wall, plants
  p.slab(-4.3, -3.4, 0.0, 2.0, Z0 + 0.005, Z0 + 0.06, "woodDark");
  p.slab(-4.2, -3.5, 0.15, 1.9, Z0 + 0.06, Z0 + 0.08, "glass");
  p.slab(2.3, 4.0, 1.0, 2.1, Z0 + 0.005, Z0 + 0.06, "cap");
  p.slab(2.35, 3.95, 1.05, 2.05, Z0 + 0.06, Z0 + 0.08, "sky");
  p.slab(-4.8, -2.4, UP + 1.0, UP + 2.2, Z0 + 0.005, Z0 + 0.06, "cap");
  p.slab(-4.75, -2.45, UP + 1.05, UP + 2.15, Z0 + 0.06, Z0 + 0.08, "sky");
  p.slab(1.0, 5.2, UP + 1.0, UP + 2.2, Z0 + 0.005, Z0 + 0.06, "cap");
  p.slab(1.05, 5.15, UP + 1.05, UP + 2.15, Z0 + 0.06, Z0 + 0.08, "glass");
  // team signs: a coloured strip over each room's back wall
  p.slab(-5.4, -2.1, UP + 2.4, UP + 2.5, Z0 + 0.005, Z0 + 0.07, "teal");
  p.slab(0.5, 5.4, UP + 2.4, UP + 2.5, Z0 + 0.005, Z0 + 0.07, "amber");
  p.slab(0.5, 5.4, FLOOR_Y - 0.2, FLOOR_Y - 0.1, Z0 + 0.005, Z0 + 0.07, "green");
  // upstairs left: scouts (4) at desks along the back
  const scouts: [Placement["role"], number][] = [["scout_1", -5.0], ["scout_2", -4.2], ["scout_3", -3.4], ["menu", -2.6]];
  for (const [role, x] of scouts) {
    desk(p, x, UP, Z0 + 1.15, false);
    chair(p.at(x, UP, Z0 + 0.5), "seatGreen", "woodDark");
    agents.push({ role, at: [x, UP, Z0 + 0.5], turn: 0 });
  }
  // upstairs right: analysts (3) with extra screens
  const analysts: [Placement["role"], number][] = [["analyst", 1.3], ["pricer", 2.9], ["forecaster", 4.5]];
  for (const [role, x] of analysts) {
    desk(p, x, UP, Z0 + 1.15, true);
    chair(p.at(x, UP, Z0 + 0.5), "chair", "woodDark");
    agents.push({ role, at: [x, UP, Z0 + 0.5], turn: 0 });
  }
  // downstairs right: back office (drafter, checker at desks; manager standing at a counter)
  for (const [role, x] of [["drafter", 1.5], ["checker", 3.0]] as [Placement["role"], number][]) {
    desk(p, x, 0, Z0 + 1.15, true);
    chair(p.at(x, 0, Z0 + 0.5), "chair", "woodDark");
    agents.push({ role, at: [x, 0, Z0 + 0.5], turn: 0 });
  }
  p.slab(4.3, 5.3, 0, 0.9, Z0 + 0.5, Z0 + 1.2, "steel");
  agents.push({ role: "manager", at: [4.8, 0, Z0 + 0.15], turn: 0 });
  p.slab(-5.2, -4.6, 0, 0.5, Z0 + 0.8, Z0 + 1.2, "leather"); // lobby bench
  return {
    id: "dollhouse",
    name: "4. Dollhouse cutaway",
    note: "Side view of a two-floor building: scouts and analysts upstairs, back office downstairs, stairs between.",
    background: "#2d1e2f",
    blocks: p.list,
    agents,
    camera: { position: [0, 5.5, 19], target: [0, 3.4, 0], fov: 30 },
  };
};
