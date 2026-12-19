import { STREET_DECOR, type StreetDecor } from "@/lib/cafe/layout";
import type { Pen } from "./block";

function treeAt(p: Pen) {
  p.box([0, 0.12, 0], [0.5, 0.24, 0.5], "potGrey");
  p.box([0, 0.26, 0], [0.42, 0.04, 0.42], "bark");
  p.cyl([0, 0.7, 0], [0.09, 0.9, 0.09], "bark");
  p.box([0, 1.2, 0], [0.55, 0.36, 0.55], "leafDark");
  p.box([0, 1.5, 0], [0.42, 0.3, 0.42], "leaf");
  p.box([0, 1.72, 0], [0.26, 0.2, 0.26], "leafLight");
}

function planterAt(p: Pen) {
  p.box([0, 0.17, 0], [0.7, 0.34, 0.4], "potGrey");
  p.box([0, 0.36, 0], [0.62, 0.06, 0.32], "bark");
  p.box([-0.15, 0.5, 0], [0.26, 0.24, 0.26], "leaf");
  p.box([0.14, 0.52, 0.02], [0.24, 0.28, 0.24], "leafLight");
  p.box([0.02, 0.66, -0.04], [0.12, 0.1, 0.12], "pink");
}

function benchAt(p: Pen) {
  for (const x of [-0.38, 0.38]) {
    p.box([x, 0.2, 0], [0.06, 0.4, 0.34], "dark");
  }
  p.box([0, 0.43, 0], [0.9, 0.05, 0.34], "wood");
  p.box([0, 0.72, -0.15], [0.9, 0.28, 0.04], "wood");
  for (const x of [-0.38, 0.38]) p.box([x, 0.6, -0.15], [0.05, 0.5, 0.05], "dark");
}

function bikeRackAt(p: Pen) {
  p.box([0, 0.01, 0], [0.5, 0.02, 0.5], "dark");
  for (const z of [-0.15, 0.15]) {
    for (const x of [-0.18, 0.18]) p.box([x, 0.26, z], [0.06, 0.52, 0.06], "steelLight");
    p.box([0, 0.52, z], [0.42, 0.06, 0.06], "steelLight");
  }
}

function bollardsAt(p: Pen) {
  for (const z of [-0.3, 0, 0.3]) {
    p.cyl([0, 0.22, z], [0.16, 0.44, 0.16], "dark");
    p.cyl([0, 0.42, z], [0.17, 0.06, 0.17], "amber");
  }
}

function lampPostAt(p: Pen) {
  p.box([0, 0.08, 0], [0.26, 0.16, 0.26], "dark");
  p.cyl([0, 1.2, 0], [0.1, 2.2, 0.1], "dark");
  p.box([0.12, 2.3, 0], [0.3, 0.07, 0.07], "dark");
  p.box([0.24, 2.18, 0], [0.24, 0.22, 0.24], "lampGlass");
  p.box([0.24, 2.33, 0], [0.3, 0.07, 0.3], "dark");
}

function binAt(p: Pen) {
  p.cyl([0, 0.27, 0], [0.4, 0.54, 0.4], "potGrey");
  p.cyl([0, 0.57, 0], [0.44, 0.06, 0.44], "dark");
  p.box([0, 0.32, 0.2], [0.16, 0.05, 0.02], "dark");
}

const MAKERS: Record<StreetDecor["kind"], (p: Pen) => void> = {
  tree: treeAt,
  planter: planterAt,
  bench: benchAt,
  bikeRack: bikeRackAt,
  bollards: bollardsAt,
  lampPost: lampPostAt,
  bin: binAt,
};

export function streetDecor(p: Pen) {
  for (const item of STREET_DECOR) MAKERS[item.kind](p.at(item.at[0], item.at[1], item.at[2], item.turn ?? 0));
}
