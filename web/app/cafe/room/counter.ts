import { COUNTER } from "@/lib/cafe/layout";
import { Pen } from "./block";

const H = COUNTER.height;
const TOP = 0.06;

function espresso(p: Pen) {
  // pen faces the room; width along x
  p.box([0, 0.2, 0], [0.62, 0.4, 0.42], "steel");
  p.box([0, 0.42, 0], [0.58, 0.05, 0.4], "steelLight"); // cup rail
  for (let i = 0; i < 4; i++) p.box([-0.21 + i * 0.14, 0.5, 0], [0.09, 0.08, 0.09], "white");
  for (const x of [-0.15, 0.15]) p.box([x, 0.15, 0.22], [0.07, 0.1, 0.06], "dark"); // group heads
  p.box([0, 0.02, 0.24], [0.5, 0.03, 0.1], "dark"); // drip tray
}

function grinder(p: Pen) {
  p.box([0, 0.15, 0], [0.2, 0.3, 0.22], "dark");
  p.cyl([0, 0.4, 0], [0.17, 0.2, 0.17], "choc");
}

export function counter(p: Pen) {
  const { longArm, shortArm, pastryCase: pc, sink } = COUNTER;
  const lx0 = longArm.x - longArm.depth / 2;
  const lx1 = longArm.x + longArm.depth / 2;
  const sz0 = shortArm.z - shortArm.depth / 2;
  const sz1 = shortArm.z + shortArm.depth / 2;

  // two arms: wood cabinets, white top with a small overhang
  p.slab(lx0, lx1, 0, H - TOP, longArm.z0, longArm.z1, "wood");
  p.slab(lx0 - 0.05, lx1 + 0.07, H - TOP, H, longArm.z0 - 0.05, longArm.z1 + 0.05, "white");
  p.slab(lx1, shortArm.x1, 0, H - TOP, sz0, sz1, "wood");
  p.slab(lx1 + 0.07, shortArm.x1 + 0.05, H - TOP, H, sz0 - 0.05, sz1 + 0.07, "white");
  for (let z = longArm.z0 + 0.5; z < longArm.z1; z += 0.6) p.slab(lx1, lx1 + 0.012, 0.1, H - 0.12, z - 0.01, z + 0.01, "woodDark");
  for (let x = lx1 + 0.5; x < shortArm.x1; x += 0.6) p.slab(x - 0.01, x + 0.01, 0.1, H - 0.12, sz1, sz1 + 0.012, "woodDark");
  p.slab(-3.0, shortArm.x1, 0.05, H - TOP - 0.03, sz1, sz1 + 0.02, "steel"); // dishwasher front

  // on the long arm: machines and grinders face +x (the room)
  COUNTER.espressoMachines.forEach(([x, z]) => espresso(p.at(x, H, z, Math.PI / 2)));
  COUNTER.grinders.forEach(([x, z]) => grinder(p.at(x, H, z)));
  // register at the front end: base, tilted green screen, card reader
  const [rx, rz] = COUNTER.register;
  const reg = p.at(rx, H, rz, Math.PI / 2);
  reg.box([0, 0.06, 0], [0.34, 0.12, 0.3], "dark");
  reg.box([0, 0.24, 0], [0.3, 0.22, 0.03], "dark", -0.3);
  reg.box([0, 0.25, 0.02], [0.24, 0.16, 0.01], "screen", -0.3);
  reg.box([0.02, 0.02, 0.28], [0.14, 0.03, 0.12], "dark");

  // on the short arm: drip brewer, sink with a tap, syrup bottles, a utensil jar
  const brew = p.at(-4.35, H, shortArm.z - 0.05);
  brew.box([0, 0.2, -0.1], [0.2, 0.4, 0.14], "dark");
  brew.cyl([0, 0.08, 0.04], [0.14, 0.16, 0.14], "glass");
  p.slab(sink[0] - 0.28, sink[0] + 0.28, H, H + 0.012, sink[1] - 0.18, sink[1] + 0.2, "steel");
  p.cyl([sink[0], H + 0.15, sink[1] - 0.25], [0.04, 0.3, 0.04], "steelLight");
  p.box([sink[0], H + 0.29, sink[1] - 0.15], [0.04, 0.04, 0.2], "steelLight");
  (["red", "orange", "choc"] as const).forEach((c, i) => p.cyl([-2.85 + i * 0.12, H + 0.14, sink[1] - 0.1], [0.08, 0.28, 0.08], c));
  p.cyl([-3.0, H + 0.08, sink[1] + 0.2], [0.09, 0.16, 0.09], "steelLight");

  // pastry case: wood base, glass, steel frame, cakes and pastries on a plate shelf
  const cx = (pc.x0 + pc.x1) / 2;
  p.slab(pc.x0, pc.x1, 0, 0.55, pc.z - pc.depth / 2, pc.z + pc.depth / 2, "wood");
  p.slab(pc.x0, pc.x1, 0.55, 0.58, pc.z - pc.depth / 2, pc.z + pc.depth / 2, "white");
  p.glassBox([cx, (0.58 + pc.height) / 2, pc.z], [pc.x1 - pc.x0, pc.height - 0.58, pc.depth]);
  p.slab(pc.x0, pc.x1, pc.height - 0.04, pc.height, pc.z - pc.depth / 2, pc.z + pc.depth / 2, "steel");
  for (const x of [pc.x0 + 0.02, pc.x1 - 0.02]) for (const z of [pc.z - pc.depth / 2 + 0.02, pc.z + pc.depth / 2 - 0.02]) p.box([x, 0.82, z], [0.04, 0.5, 0.04], "steel");
  const fz = pc.z + 0.05;
  for (const [i, x] of [pc.x0 + 0.35, pc.x0 + 0.85].entries()) {
    p.cyl([x, 0.64, fz], [0.3, 0.1, 0.3], "cream");
    p.box([x, 0.71, fz], [0.06, 0.05, 0.06], i ? "choc" : "red");
  }
  for (let i = 0; i < 4; i++) p.box([pc.x0 + 1.15 + (i % 2) * 0.17, 0.62, fz - 0.1 + Math.floor(i / 2) * 0.2], [0.12, 0.06, 0.12], i % 2 ? "pastry" : "choc");
}
