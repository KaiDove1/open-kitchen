import { MATCHA_STATION } from "@/lib/cafe/layout";
import { Pen, placeScaled } from "./block";

const TOP = MATCHA_STATION.height;
const TRAY_Y = 0.015;

function cart(p: Pen) {
  const { width, depth } = MATCHA_STATION;
  p.box([0, TOP - 0.03, 0], [width, 0.06, depth], "wood");
  p.box([0, 0.26, 0], [width - 0.08, 0.04, depth - 0.06], "woodDark");
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) p.box([sx * (width / 2 - 0.05), (TOP - 0.06) / 2, sz * (depth / 2 - 0.05)], [0.06, TOP - 0.06, 0.06], "woodDark");
  }
  p.box([-0.2, 0.06, 0], [0.22, 0.12, 0.2], "matchaDeep");
  p.box([-0.2, 0.135, 0], [0.22, 0.03, 0.2], "matcha");
  p.cyl([0.22, 0.1, 0], [0.18, 0.2, 0.18], "cream");
  p.cyl([0.22, 0.215, 0], [0.16, 0.03, 0.16], "bambooDark");
}

function tray(p: Pen) {
  p.box([0, TRAY_Y, 0], [0.5, 0.03, 0.32], "bambooDark");
  for (const sz of [-1, 1]) p.box([0, TRAY_Y + 0.02, sz * 0.15], [0.5, 0.025, 0.02], "bambooDark");
  for (const sx of [-1, 1]) p.box([sx * 0.24, TRAY_Y + 0.02, 0], [0.02, 0.025, 0.28], "bambooDark");
}

function chawan(p: Pen) {
  p.cyl([0, 0.015, 0], [0.1, 0.03, 0.1], "terracotta");
  p.cyl([0, 0.075, 0], [0.2, 0.09, 0.2], "matcha");
  p.cyl([0, 0.125, 0], [0.22, 0.02, 0.22], "matchaBright");
  p.cyl([0, 0.135, 0], [0.17, 0.01, 0.17], "matchaDeep");
}

function chasen(p: Pen) {
  p.cyl([0, 0.01, 0], [0.11, 0.02, 0.11], "cream");
  p.cyl([0, 0.05, 0], [0.06, 0.06, 0.06], "cream");
  p.cyl([0, 0.12, 0], [0.09, 0.08, 0.09], "bamboo");
  p.cyl([0, 0.1, 0], [0.095, 0.02, 0.095], "bambooDark");
  p.cyl([0, 0.2, 0], [0.04, 0.08, 0.04], "bambooDark");
}

function chashaku(p: Pen) {
  p.box([0, 0.006, 0], [0.2, 0.012, 0.024], "bamboo");
  p.box([0.1, 0.01, 0], [0.04, 0.012, 0.04], "bamboo");
  p.box([-0.09, 0.012, 0], [0.012, 0.012, 0.024], "bambooDark");
}

function natsume(p: Pen) {
  p.cyl([0, 0.055, 0], [0.11, 0.11, 0.11], "matchaDeep");
  p.cyl([0, 0.12, 0], [0.115, 0.04, 0.115], "matcha");
  p.cyl([0, 0.142, 0], [0.04, 0.012, 0.04], "bambooDark");
  p.cyl([0, 0.07, 0], [0.115, 0.018, 0.115], "bamboo");
}

function kettle(p: Pen) {
  p.cyl([0, 0.07, 0], [0.2, 0.14, 0.2], "dark");
  p.cyl([0, 0.15, 0], [0.12, 0.03, 0.12], "dark");
  p.cyl([0, 0.175, 0], [0.04, 0.03, 0.04], "copper");
  p.box([0, 0.19, 0], [0.22, 0.02, 0.02], "dark");
  p.box([0.13, 0.1, 0], [0.1, 0.03, 0.03], "dark", 0, 0.5);
  p.box([-0.12, 0.15, 0], [0.05, 0.04, 0.04], "dark");
}

function sign(p: Pen) {
  p.box([0, 0.14, -0.17], [0.2, 0.14, 0.02], "matchaDeep");
  p.box([0, 0.14, -0.158], [0.16, 0.1, 0.01], "matcha");
  p.cyl([0, 0.14, -0.15], [0.06, 0.012, 0.06], "cream");
}

function placed(p: Pen, draw: (pen: Pen) => void, scale: number, x: number, y: number, z: number, turn = 0) {
  const pen = new Pen();
  draw(pen);
  p.list.push(...placeScaled(pen.list, scale, [x, y, z], turn));
}

export function matchaStation(p: Pen) {
  const [ax, ay, az] = MATCHA_STATION.at;
  cart(p.at(ax, ay, az));
  const top = ay + TOP;
  placed(p, tray, 1.2, ax, top, az + 0.02);
  const trayTop = top + 0.03 * 1.2;
  placed(p, chawan, 1.7, ax - 0.1, trayTop, az);
  placed(p, chasen, 1.8, ax + 0.17, trayTop, az - 0.03);
  placed(p, chashaku, 1.8, ax - 0.02, trayTop, az + 0.15, 0.2);
  placed(p, natsume, 2.0, ax + 0.52, top, az + 0.02);
  placed(p, kettle, 1.9, ax - 0.52, top, az, -Math.PI / 2);
  placed(p, sign, 1.6, ax, top, az);
}
