import { Pen } from "../block";
import { laptop } from "../furniture";
import { ISO_CAMERA, type Concept, type Placement } from "./concept";

// Concept: open kitchen. Cooks at stations around a central pass; the manager at the ticket rail;
// finished work slides out as plates. Checkerboard quarry floor, white tile walls.

function station(p: Pen, kind: "burner" | "grill" | "prep" | "fryer", seatLike = true) {
  void seatLike;
  p.box([0, 0.45, 0], [1.3, 0.9, 0.7], "steel");
  p.box([0, 0.92, 0], [1.34, 0.04, 0.74], "steelLight");
  if (kind === "burner") {
    for (const x of [-0.3, 0.3]) p.cyl([x, 0.96, 0], [0.34, 0.05, 0.34], "dark");
    p.cyl([-0.3, 1.08, 0], [0.26, 0.2, 0.26], "copper");
  } else if (kind === "grill") {
    p.box([0, 0.96, 0], [0.9, 0.05, 0.5], "dark");
    p.box([-0.1, 1.0, 0], [0.5, 0.04, 0.12], "red");
  } else if (kind === "prep") {
    p.box([0, 0.96, 0], [0.8, 0.04, 0.45], "wood");
    p.box([-0.2, 1.0, 0], [0.18, 0.06, 0.18], "leaf2");
    p.box([0.15, 1.0, 0.05], [0.16, 0.06, 0.16], "red");
  } else {
    for (const x of [-0.3, 0.3]) p.box([x, 0.98, 0], [0.4, 0.1, 0.5], "dark");
  }
}

export const openKitchen = (): Concept => {
  const p = new Pen();
  // floor: white tile with red tiles on a 1 m checker, dark base edge
  p.slab(-5.5, 5.5, -0.15, 0, -3.5, 3.5, "tileWhite");
  for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) p.slab(-5.5 + i, -4.5 + i, -0.15, 0.005, -3.5 + j, -2.5 + j, "tileRed");
  p.slab(-5.5, 5.65, -0.2, 0, 3.5, 3.65, "rim");
  p.slab(5.5, 5.65, -0.2, 0, -3.5, 3.65, "rim");
  // walls: white tile, red band, dark caps
  p.slab(-5.65, 5.5, 0, 2.8, -3.65, -3.5, "tileWhite");
  p.slab(-5.65, 5.5, 1.9, 2.0, -3.5, -3.48, "tileRed");
  p.slab(-5.65, 5.5, 2.8, 2.86, -3.67, -3.48, "cap");
  p.slab(-5.65, -5.5, 0, 2.8, -3.5, 3.5, "tileWhite");
  p.slab(-5.67, -5.48, 2.8, 2.86, -3.5, 3.5, "cap");
  p.slab(-5.5, -5.48, 1.9, 2.0, -3.5, 3.5, "tileRed");
  // hood and shelves with copper pots on the back wall
  p.slab(-4.5, 1.9, 2.0, 2.45, -3.5, -2.7, "steel");
  p.slab(-0.2, 0.2, 2.45, 2.8, -3.5, -3.1, "steelLight");
  p.slab(2.4, 4.2, 1.5, 1.55, -3.5, -3.25, "woodDark");
  for (let i = 0; i < 4; i++) p.cyl([2.65 + i * 0.4, 1.7, -3.37], [0.26, 0.3, 0.26], "copper");
  // the cooking line
  const agents: Placement[] = [];
  const back: [string, number, "burner" | "grill" | "prep" | "fryer"][] = [["scout_1", -3.6, "burner"], ["scout_2", -2.1, "grill"], ["scout_3", -0.6, "prep"], ["menu", 0.9, "fryer"]];
  for (const [role, x, kind] of back) {
    station(p.at(x, 0, -1.15), kind);
    laptop(p.at(x, 0.16, -1.4)); // order screen
    agents.push({ role: role as Placement["role"], at: [x, 0, -1.85], turn: 0 });
  }
  // side stations: east facing west, west facing east
  const east: [string, number][] = [["analyst", -2.0], ["pricer", -0.6], ["drafter", 0.8]];
  for (const [role, z] of east) {
    station(p.at(3.85, 0, z, -Math.PI / 2), z < -1 ? "prep" : z < 0 ? "burner" : "grill");
    agents.push({ role: role as Placement["role"], at: [4.6, 0, z], turn: -Math.PI / 2 });
  }
  station(p.at(-4.05, 0, -1.0, Math.PI / 2), "prep");
  agents.push({ role: "forecaster", at: [-4.8, 0, -1.0], turn: Math.PI / 2 });
  // the pass: a long heated steel counter, heat lamps, ticket rail with tickets, plates under cloches
  p.slab(-3.0, 3.0, 0, 0.88, -0.25, 0.65, "steel");
  p.slab(-3.05, 3.05, 0.88, 0.94, -0.3, 0.7, "steelLight");
  p.slab(-3.0, 3.0, 0.1, 0.5, 0.65, 0.68, "dark"); // shelf front
  for (const x of [-2.9, 2.9]) p.box([x, 1.2, -0.15], [0.05, 0.6, 0.05], "dark");
  p.box([0, 1.55, -0.15], [6.0, 0.06, 0.06], "steelLight"); // ticket rail
  for (let i = 0; i < 9; i++) p.box([-2.4 + i * 0.6, 1.42, -0.15], [0.12, 0.22, 0.01], i % 3 ? "paper" : "orange");
  for (const x of [-2.0, 0.0, 2.0]) {
    p.box([x, 1.75, 0.1], [0.05, 0.5, 0.05], "dark");
    p.cyl([x, 1.5, 0.1], [0.3, 0.1, 0.3], "copper");
    p.cyl([x, 1.44, 0.1], [0.2, 0.02, 0.2], "glow");
  }
  for (let i = 0; i < 6; i++) {
    const x = -2.2 + i * 0.8;
    p.cyl([x, 0.96, 0.25], [0.34, 0.03, 0.34], "white");
    if (i % 2) p.cyl([x, 1.03, 0.25], [0.24, 0.12, 0.24], "steelLight");
    else p.cyl([x, 0.99, 0.25], [0.18, 0.05, 0.18], i % 4 ? "red" : "leaf2");
  }
  // plates sliding out: a steel ramp off the front of the pass with plates on it
  p.box([1.8, 0.7, 1.0], [0.9, 0.04, 0.6], "steelLight", 0.3);
  p.cyl([1.8, 0.86, 0.95], [0.3, 0.03, 0.3], "white");
  p.cyl([1.8, 0.78, 1.15], [0.3, 0.03, 0.3], "white");
  agents.push({ role: "manager", at: [0, 0, -0.75], turn: 0 });
  agents.push({ role: "checker", at: [-3.6, 0, 0.2], turn: Math.PI / 2 });
  return {
    id: "kitchen",
    name: "2. Open kitchen",
    note: "Cooks at stations round a central pass. The manager works the ticket rail; finished work slides out as plates.",
    background: "#3a2a24",
    blocks: p.list,
    agents,
    camera: ISO_CAMERA,
  };
};
