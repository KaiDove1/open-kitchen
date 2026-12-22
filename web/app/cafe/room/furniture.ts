import type { ChairKind, CupKind, LaptopKind, PendantKind, PlantKind, TablePlantKind } from "@/lib/cafe/layout";
import { Pen } from "./block";
import type { ColourName } from "./colours";

// Small pieces, written once facing +z at the pen's own origin. Every function only adds blocks to the pen's list.

const TABLE_TOP_Y = 0.75; // every table top is 0.73 to 0.77 high

export function chair(p: Pen, seat: ColourName, frame: ColourName) {
  p.box([0, 0.46, 0], [0.42, 0.06, 0.42], seat);
  p.box([0, 0.74, -0.19], [0.42, 0.42, 0.05], frame);
  for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) p.box([sx, 0.22, sz], [0.04, 0.44, 0.04], frame);
}

export function shakers(p: Pen) {
  p.box([-0.08, 0.82, 0], [0.05, 0.1, 0.05], "white"); // salt
  p.box([0, 0.82, 0.04], [0.05, 0.1, 0.05], "dark"); // pepper
  p.box([0.08, 0.83, -0.02], [0.09, 0.12, 0.05], "steel"); // napkin box
}

export function smallPlant(p: Pen, y = 0.77) {
  p.cyl([0, y + 0.04, 0], [0.12, 0.08, 0.12], "pot");
  p.box([0, y + 0.14, 0], [0.12, 0.12, 0.12], "leaf");
  p.box([0.03, y + 0.2, 0], [0.08, 0.1, 0.08], "leaf2");
}

export function laptop(p: Pen) {
  p.box([0, 0.78, -0.03], [0.36, 0.025, 0.25], "steel");
  p.box([0, 0.9, 0.1], [0.36, 0.22, 0.02], "steelLight", 0.25);
  p.cyl([0.3, 0.81, 0.02], [0.07, 0.08, 0.07], "white"); // a cup
}

export function roundTable(p: Pen) {
  p.cyl([0, TABLE_TOP_Y, 0], [0.8, 0.04, 0.8], "wood");
  p.cyl([0, 0.37, 0], [0.07, 0.72, 0.07], "woodDark");
  p.cyl([0, 0.02, 0], [0.3, 0.04, 0.3], "woodDark");
}

export function squareTable(p: Pen, width: number, depth: number) {
  p.box([0, TABLE_TOP_Y, 0], [width, 0.04, depth], "wood");
  p.cyl([0, 0.37, 0], [0.07, 0.72, 0.07], "woodDark");
  p.box([0, 0.02, 0], [Math.min(0.4, width * 0.5), 0.04, 0.28], "woodDark");
}

// A potted plant: a pot, and leaves as leaning flat boxes around it. Big ones are taller.
export function plant(p: Pen, big: boolean) {
  const h = big ? 0.42 : 0.3;
  p.cyl([0, h / 2, 0], [big ? 0.42 : 0.32, h, big ? 0.42 : 0.32], big ? "pot" : "potGrey");
  const leaves = big ? 6 : 4;
  for (let i = 0; i < leaves; i++) {
    const q = p.at(0, 0, 0, (i * Math.PI * 2) / leaves);
    q.box([0, h + (big ? 0.34 : 0.22), 0.1], [0.16, big ? 0.7 : 0.45, 0.03], i % 2 ? "leaf2" : "leaf", 0.4);
  }
  p.box([0, h + 0.1, 0], [0.12, 0.2, 0.12], "leaf");
}

// A tan leather booth against a wall: bench, tufted back, two arms. Back edge at the pen's z.
export function booth(p: Pen, width: number) {
  p.box([0, 0.22, 0.28], [width, 0.44, 0.56], "leather");
  p.box([0, 0.48, 0.3], [width - 0.1, 0.08, 0.46], "leatherDark");
  p.box([0, 0.8, 0.07], [width, 0.7, 0.14], "leather");
  for (let x = -width / 2 + 0.3; x < width / 2; x += 0.35) p.box([x, 0.8, 0.15], [0.02, 0.6, 0.02], "leatherDark");
  for (const s of [-1, 1]) p.box([s * (width / 2 - 0.06), 0.6, 0.3], [0.12, 0.34, 0.56], "leather");
}

export function chairOf(p: Pen, kind: ChairKind, seat: ColourName, frame: ColourName = "woodDark") {
  if (kind === "bentwood") {
    p.cyl([0, 0.46, 0], [0.42, 0.05, 0.42], seat);
    for (const sx of [-0.14, 0.14]) for (const sz of [-0.14, 0.14]) p.box([sx, 0.22, sz], [0.035, 0.44, 0.035], frame);
    for (const sx of [-0.15, 0.15]) p.box([sx, 0.7, -0.17], [0.03, 0.46, 0.03], frame);
    p.box([0, 0.9, -0.18], [0.36, 0.05, 0.03], frame);
    p.box([0, 0.74, -0.18], [0.3, 0.04, 0.03], frame);
  } else if (kind === "metal") {
    p.box([0, 0.46, 0], [0.4, 0.04, 0.4], seat);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) p.box([sx, 0.22, sz], [0.03, 0.44, 0.03], "steel");
    p.box([0, 0.14, 0], [0.34, 0.02, 0.02], "steel");
    for (const sx of [-0.17, 0.17]) p.box([sx, 0.68, -0.18], [0.03, 0.44, 0.03], "steel");
    for (const y of [0.64, 0.78]) p.box([0, y, -0.18], [0.38, 0.06, 0.02], "steelLight");
  } else if (kind === "stool") {
    p.cyl([0, 0.46, 0], [0.38, 0.05, 0.38], seat);
    for (const sx of [-0.13, 0.13]) for (const sz of [-0.13, 0.13]) p.box([sx, 0.22, sz], [0.04, 0.44, 0.04], frame);
    p.cyl([0, 0.2, 0], [0.3, 0.02, 0.3], "steel");
  } else {
    p.box([0, 0.43, 0], [0.46, 0.12, 0.44], seat);
    p.box([0, 0.74, -0.19], [0.46, 0.46, 0.08], seat);
    for (const sx of [-0.2, 0.2]) {
      p.box([sx, 0.62, 0], [0.04, 0.04, 0.4], frame);
      p.box([sx, 0.19, 0.17], [0.04, 0.38, 0.04], frame);
      p.box([sx, 0.19, -0.17], [0.04, 0.38, 0.04], frame);
      p.box([sx, 0.555, 0.17], [0.04, 0.14, 0.04], frame);
    }
  }
}

export function laptopOf(p: Pen, kind: LaptopKind) {
  if (kind === "silver") {
    p.box([0, 0.78, -0.03], [0.36, 0.025, 0.25], "steel");
    p.box([0, 0.9, 0.1], [0.36, 0.22, 0.02], "steelLight", 0.25);
    p.box([0, 0.9, 0.085], [0.3, 0.17, 0.01], "screen", 0.25);
  } else if (kind === "dark") {
    p.box([0, 0.78, -0.03], [0.36, 0.025, 0.25], "dark");
    p.box([0, 0.9, 0.1], [0.36, 0.22, 0.02], "dark", 0.25);
    p.box([0, 0.9, 0.085], [0.3, 0.17, 0.01], "navy", 0.25);
    p.box([0, 0.792, 0.04], [0.12, 0.004, 0.05], "steel");
  } else if (kind === "stickers") {
    p.box([0, 0.78, -0.03], [0.38, 0.025, 0.26], "teal");
    p.box([0, 0.9, 0.1], [0.38, 0.22, 0.02], "teal", 0.25);
    p.box([0, 0.9, 0.085], [0.32, 0.17, 0.01], "screen", 0.25);
    p.box([-0.1, 0.92, 0.115], [0.07, 0.07, 0.01], "red", 0.25);
    p.box([0.07, 0.88, 0.118], [0.09, 0.05, 0.01], "glow", 0.25);
    p.box([0.12, 0.96, 0.113], [0.05, 0.05, 0.01], "pink", 0.25);
    p.box([-0.04, 0.85, 0.12], [0.05, 0.04, 0.01], "white", 0.25);
  } else {
    p.box([0, 0.785, 0.02], [0.12, 0.03, 0.14], "dark");
    p.box([0, 0.9, 0.1], [0.3, 0.2, 0.015], "dark", 0.25);
    p.box([0, 0.9, 0.09], [0.26, 0.16, 0.01], "lilac", 0.25);
    p.box([0, 0.82, 0.14], [0.04, 0.12, 0.02], "steel", 0.25);
  }
}

export function cupOf(p: Pen, kind: CupKind, y = 0.77) {
  if (kind === "mug") {
    p.cyl([0, y + 0.04, 0], [0.07, 0.08, 0.07], "white");
    p.box([0.045, y + 0.04, 0], [0.025, 0.05, 0.015], "white");
  } else if (kind === "paper") {
    p.cyl([0, y + 0.05, 0], [0.065, 0.1, 0.065], "cream");
    p.cyl([0, y + 0.05, 0], [0.07, 0.04, 0.07], "orange");
    p.cyl([0, y + 0.105, 0], [0.07, 0.015, 0.07], "dark");
  } else if (kind === "glass") {
    p.glassCyl([0, y + 0.06, 0], [0.07, 0.12, 0.07]);
    p.cyl([0, y + 0.03, 0], [0.055, 0.06, 0.055], "choc");
  } else if (kind === "espresso") {
    p.cyl([0, y + 0.005, 0], [0.12, 0.01, 0.12], "white");
    p.cyl([0, y + 0.03, 0], [0.06, 0.05, 0.06], "cream");
  } else {
    p.cyl([0, y + 0.035, 0], [0.11, 0.07, 0.11], "sageLight");
    p.cyl([0, y + 0.072, 0], [0.09, 0.01, 0.09], "cream");
  }
}

export function tablePlant(p: Pen, kind: TablePlantKind, y = 0.77) {
  if (kind === "herb") {
    p.cyl([0, y + 0.04, 0], [0.13, 0.08, 0.13], "terracotta");
    for (let i = 0; i < 4; i++) p.at(0, 0, 0, (i * Math.PI) / 2).box([0, y + 0.13, 0.03], [0.05, 0.12, 0.03], i % 2 ? "leafLight" : "leaf", 0.3);
  } else if (kind === "succulent") {
    p.box([0, y + 0.035, 0], [0.12, 0.07, 0.12], "potGrey");
    for (let i = 0; i < 5; i++) p.at(0, 0, 0, (i * Math.PI * 2) / 5).box([0, y + 0.1, 0.03], [0.04, 0.06, 0.02], "cactus", 0.6);
    p.box([0, y + 0.09, 0], [0.05, 0.05, 0.05], "leafLight");
  } else if (kind === "flower") {
    p.cyl([0, y + 0.04, 0], [0.1, 0.08, 0.1], "white");
    p.box([0, y + 0.13, 0], [0.015, 0.14, 0.015], "leaf");
    p.box([0, y + 0.22, 0], [0.07, 0.05, 0.07], "pink");
    p.box([0.04, y + 0.17, 0.01], [0.05, 0.04, 0.05], "mustard");
  } else {
    p.cyl([0, y + 0.035, 0], [0.1, 0.07, 0.1], "terracotta");
    p.cyl([0, y + 0.13, 0], [0.06, 0.12, 0.06], "cactus");
    p.box([0.05, y + 0.14, 0], [0.04, 0.03, 0.03], "cactus");
    p.box([0, y + 0.2, 0], [0.025, 0.02, 0.025], "pink");
  }
}

export function floorPlant(p: Pen, kind: PlantKind, big: boolean) {
  if (kind === "fern") {
    plant(p, big);
  } else if (kind === "fiddle") {
    p.cyl([0, 0.2, 0], [0.38, 0.4, 0.38], "terracotta");
    p.box([0, 0.75, 0], [0.04, 0.7, 0.04], "woodDark");
    for (let i = 0; i < 6; i++) p.at(0, 0, 0, (i * Math.PI * 2) / 6).box([0, 0.75 + (i % 3) * 0.2, 0.12], [0.24, 0.3, 0.03], i % 2 ? "leaf" : "leafDark", 0.5);
  } else if (kind === "monstera") {
    p.cyl([0, 0.17, 0], [0.4, 0.34, 0.4], "potGrey");
    for (let i = 0; i < 7; i++) {
      const q = p.at(0, 0, 0, (i * Math.PI * 2) / 7);
      q.box([0, 0.6 + (i % 3) * 0.12, 0.05], [0.02, 0.5 + (i % 3) * 0.12, 0.02], "leafDark");
      q.box([0, 0.78 + (i % 3) * 0.14, 0.2], [0.34, 0.03, 0.3], i % 2 ? "leaf" : "leafDark", 0.4);
      q.box([0, 0.77 + (i % 3) * 0.14, 0.34], [0.08, 0.035, 0.1], "leafLight", 0.4);
    }
  } else if (kind === "snake") {
    p.cyl([0, 0.15, 0], [0.3, 0.3, 0.3], "white");
    const blades: [number, number, number][] = [[-0.08, 0.7, 0.04], [0.02, 0.95, -0.02], [0.09, 0.6, 0.05], [-0.02, 0.8, 0.09], [0.06, 0.85, -0.07], [-0.1, 0.55, -0.05]];
    blades.forEach(([x, h, z], i) => {
      p.box([x, 0.3 + h / 2, z], [0.07, h, 0.025], i % 2 ? "leafDark" : "cactus", 0.05);
      p.box([x, 0.3 + h * 0.5, z + 0.015], [0.015, h * 0.9, 0.01], "mustard");
    });
  } else if (kind === "cactus") {
    p.cyl([0, 0.15, 0], [0.34, 0.3, 0.34], "terracotta");
    p.cyl([0, 0.55, 0], [0.2, 0.6, 0.2], "cactus");
    p.box([0.16, 0.6, 0], [0.16, 0.06, 0.07], "cactus");
    p.box([0.22, 0.7, 0], [0.07, 0.2, 0.07], "cactus");
    p.box([-0.14, 0.5, 0], [0.12, 0.06, 0.07], "cactus");
    p.box([-0.19, 0.58, 0], [0.07, 0.16, 0.07], "cactus");
    p.box([0, 0.88, 0], [0.07, 0.05, 0.07], "pink");
  } else {
    p.cyl([0, 0.21, 0], [0.4, 0.42, 0.4], "potGrey");
    p.cyl([0, 0.8, 0], [0.07, 0.8, 0.07], "woodDark");
    for (let i = 0; i < 7; i++) p.at(0, 0, 0, (i * Math.PI * 2) / 7).box([0, 1.2, 0.3], [0.1, 0.03, 0.6], i % 2 ? "leaf2" : "leaf", 0.35);
  }
}

export function hangingPlant(p: Pen) {
  p.box([0, 2.35, 0], [0.02, 0.28, 0.02], "dark");
  p.cyl([0, 2.15, 0], [0.22, 0.14, 0.22], "terracotta");
  for (let i = 0; i < 6; i++) {
    const q = p.at(0, 0, 0, (i * Math.PI * 2) / 6);
    q.box([0, 2.27, 0.1], [0.1, 0.1, 0.12], i % 2 ? "leaf" : "leafLight", -0.3);
    q.box([0.02, 1.98 - (i % 3) * 0.12, 0.12], [0.04, 0.34 + (i % 3) * 0.24, 0.03], i % 2 ? "leafDark" : "leaf2");
  }
}

export function pendantShade(p: Pen, kind: PendantKind) {
  p.box([0, 2.35, 0], [0.02, 0.8, 0.02], "dark");
  if (kind === "dome") {
    p.cyl([0, 2.0, 0], [0.16, 0.1, 0.16], "dark");
    p.cyl([0, 1.92, 0], [0.42, 0.14, 0.42], "dark");
  } else if (kind === "cone") {
    p.cyl([0, 2.0, 0], [0.14, 0.1, 0.14], "copper");
    p.cyl([0, 1.95, 0], [0.26, 0.08, 0.26], "copper");
    p.cyl([0, 1.88, 0], [0.4, 0.07, 0.4], "copper");
  } else if (kind === "globe") {
    p.cyl([0, 2.0, 0], [0.1, 0.1, 0.1], "steel");
    p.glassBox([0, 1.86, 0], [0.3, 0.3, 0.3], "cream");
  } else {
    p.cyl([0, 2.0, 0], [0.14, 0.1, 0.14], "teal");
    p.cyl([0, 1.92, 0], [0.34, 0.12, 0.34], "teal");
    for (const s of [-1, 1]) p.box([s * 0.15, 1.86, 0], [0.015, 0.1, 0.34], "dark");
  }
}

export function pendantBulb(p: Pen, kind: PendantKind) {
  p.cyl([0, kind === "globe" ? 1.86 : 1.84, 0], [kind === "globe" ? 0.12 : 0.3, kind === "globe" ? 0.12 : 0.03, kind === "globe" ? 0.12 : 0.3], "glow");
}

export function sconceShade(p: Pen, x: number, y: number) {
  p.box([x, y, 0.015], [0.1, 0.14, 0.03], "dark");
  p.box([x, y, 0.07], [0.03, 0.03, 0.1], "dark");
  p.cyl([x, y + 0.04, 0.12], [0.14, 0.1, 0.14], "copper");
}

export function sconceBulb(p: Pen, x: number, y: number) {
  p.cyl([x, y - 0.02, 0.12], [0.08, 0.04, 0.08], "glow");
}
