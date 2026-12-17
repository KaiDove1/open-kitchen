import { Pen } from "../block";
import { ISO_CAMERA, type Concept, type Placement } from "./concept";
import type { ColourName } from "../colours";

// Concept: clean lab. White panels and glass; ten agents in pods round a central console (our own design).
// Pod strip colour = team: field teal, analysis amber, check green.

const CENTRE: [number, number] = [0, 0.5];
const RING = 3.0;
const ORDER: [Placement["role"], ColourName][] = [
  ["checker", "green"], ["drafter", "amber"], ["forecaster", "amber"], ["pricer", "amber"], ["analyst", "amber"],
  ["menu", "teal"], ["scout_3", "teal"], ["scout_2", "teal"], ["scout_1", "teal"],
];

export const cleanLab = (): Concept => {
  const p = new Pen();
  // floor: white panels with thin teal seams, base edge
  p.slab(-5.5, 5.5, -0.15, 0, -3.5, 3.5, "labWhite");
  for (let x = -5; x <= 5; x++) p.slab(x - 0.015, x + 0.015, 0, 0.004, -3.5, 3.5, "labGrey");
  for (let z = -3; z <= 3; z++) p.slab(-5.5, 5.5, 0, 0.004, z - 0.015, z + 0.015, "labGrey");
  p.slab(-5.5, 5.65, -0.2, 0, 3.5, 3.65, "labGrey");
  p.slab(5.5, 5.65, -0.2, 0, -3.5, 3.65, "labGrey");
  // walls: white panels, a glowing teal strip, long glass windows, dark caps
  p.slab(-5.65, 5.5, 0, 2.8, -3.65, -3.5, "labWhite");
  p.slab(-5.65, 5.5, 2.8, 2.86, -3.67, -3.48, "navy");
  p.slab(-5.5, 5.5, 1.0, 1.08, -3.5, -3.47, "labLine");
  p.slab(-5.65, -5.5, 0, 2.8, -3.5, 3.5, "labWhite");
  p.slab(-5.67, -5.48, 2.8, 2.86, -3.5, 3.5, "navy");
  p.slab(-5.5, -5.47, 1.0, 1.08, -3.5, 3.5, "labLine");
  p.glassBox([-3.0, 1.9, -3.46], [3.2, 1.2, 0.04]);
  p.glassBox([2.8, 1.9, -3.46], [3.2, 1.2, 0.04]);
  p.glassBox([-5.46, 1.9, 0.0], [0.04, 1.2, 3.6]);
  // the central console: round base, glowing ring, screen collar, a hologram column of glass
  p.cyl([CENTRE[0], 0.3, CENTRE[1]], [1.8, 0.6, 1.8], "labGrey");
  p.cyl([CENTRE[0], 0.62, CENTRE[1]], [1.9, 0.05, 1.9], "labLine");
  p.cyl([CENTRE[0], 0.7, CENTRE[1]], [1.2, 0.1, 1.2], "navy");
  p.glassCyl([CENTRE[0], 1.25, CENTRE[1]], [0.8, 1.0, 0.8], "labLine");
  p.cyl([CENTRE[0], 1.25, CENTRE[1]], [0.2, 0.6, 0.2], "glow");
  p.cyl([CENTRE[0], 0.008, CENTRE[1]], [2.8, 0.01, 2.8], "labLine"); // floor ring round the console
  const agents: Placement[] = [];
  ORDER.forEach(([role, strip], i) => {
    const a = (Math.PI * (15 + (i * 150) / 8)) / 180;
    const x = RING * Math.cos(a);
    const z = CENTRE[1] - RING * Math.sin(a);
    const turn = Math.atan2(CENTRE[0] - x, CENTRE[1] - z); // facing the console
    const pod = p.at(x, 0, z, turn);
    pod.cyl([0, 0.04, 0], [1.2, 0.08, 1.2], "labGrey");
    pod.glassBox([0, 0.85, -0.5], [1.15, 1.7, 0.05]); // glass screen behind the agent
    pod.box([0, 1.72, -0.5], [1.15, 0.07, 0.07], strip); // team strip
    pod.box([0, 0.38, 0.5], [0.9, 0.62, 0.34], "labGrey"); // little desk in front
    pod.box([0, 0.72, 0.5], [0.96, 0.05, 0.4], "labWhite");
    pod.box([0, 0.86, 0.58], [0.5, 0.26, 0.02], "navy", -0.3); // screen
    pod.box([0, 0.86, 0.595], [0.4, 0.18, 0.01], strip, -0.3);
    pod.cyl([0, 0.3, -0.1], [0.34, 0.06, 0.34], "labGrey"); // stool
    agents.push({ role, at: [x, 0.0, z], turn });
  });
  agents.push({ role: "manager", at: [0, 0, -0.75], turn: 0 });
  return {
    id: "lab",
    name: "3. Clean lab",
    note: "White panels and glass. Agents in pods round a central console; strip colour shows the team.",
    background: "#22303c",
    blocks: p.list,
    agents,
    camera: ISO_CAMERA,
  };
};
