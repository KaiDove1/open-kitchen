import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paintShade, pointsFromSegments, sampleSurface, shadeColours } from "./lineGeometry";
import { LINE_STYLE, lineAgentTone, lineColourTone, lineTone } from "@/lib/cafe/lineStyle";
import type { CafeRole } from "@/lib/contracts/cafe";
import { CAFE_ROBOT_LOOKS, type CafeLineTint, type CafeRobotAntenna, type CafeRobotGear, type CafeRobotHead, type CafeRobotLook } from "@/lib/contracts/cafeLook";
import type { ColourName } from "../room/colours";

const SEAT_BODY_BOTTOM = 0.47;
const BODY_H = 0.46;
const HEAD_DEPTH = 0.12;
const NECK = 0.06;

type Vec3 = [number, number, number];

function panelShape(w: number, h: number, rTop: number, rBottom: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + rBottom, y);
  s.lineTo(x + w - rBottom, y);
  s.absarc(x + w - rBottom, y + rBottom, rBottom, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rTop);
  s.absarc(x + w - rTop, y + h - rTop, rTop, 0, Math.PI / 2, false);
  s.lineTo(x + rTop, y + h);
  s.absarc(x + rTop, y + h - rTop, rTop, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rBottom);
  s.absarc(x + rBottom, y + rBottom, rBottom, Math.PI, Math.PI * 1.5, false);
  return s;
}

const roundedRect = (w: number, h: number, r: number) => panelShape(w, h, r, r);

function finish(g: THREE.BufferGeometry, at: Vec3, rot?: Vec3): THREE.BufferGeometry {
  g.deleteAttribute("uv");
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(...at);
  return g;
}

function slab(shape: THREE.Shape, depth: number, at: Vec3): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return finish(g, at);
}

function box(size: Vec3, at: Vec3, rot?: Vec3): THREE.BufferGeometry {
  return finish(new THREE.BoxGeometry(...size).toNonIndexed(), at, rot);
}

function cylinder(radius: number, height: number, at: Vec3, rot?: Vec3): THREE.BufferGeometry {
  return finish(new THREE.CylinderGeometry(radius, radius, height, 14).toNonIndexed(), at, rot);
}

function ring(radius: number, tube: number, at: Vec3): THREE.BufferGeometry {
  return finish(new THREE.TorusGeometry(radius, tube, 4, 12).toNonIndexed(), at);
}

function outline(shape: THREE.Shape, z: number): number[] {
  const pts = shape.getPoints(5);
  const out: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push(a.x, a.y, z, b.x, b.y, z);
  }
  return out;
}

type Part = { g: THREE.BufferGeometry; tone: ColourName; panel?: boolean };

const HEAD_SIZE: Record<CafeRobotHead, { w: number; h: number }> = {
  rounded: { w: 0.46, h: 0.34 },
  dome: { w: 0.46, h: 0.34 },
  wide: { w: 0.6, h: 0.28 },
  tall: { w: 0.36, h: 0.44 },
  round: { w: 0.4, h: 0.4 },
};

function headPart(kind: CafeRobotHead, at: Vec3): THREE.BufferGeometry {
  const { w, h } = HEAD_SIZE[kind];
  if (kind === "round") {
    const g = new THREE.CylinderGeometry(w / 2, w / 2, HEAD_DEPTH, 20).toNonIndexed();
    return finish(g, at, [Math.PI / 2, 0, 0]);
  }
  if (kind === "dome") return slab(panelShape(w, h, 0.17, 0.04), HEAD_DEPTH, at);
  if (kind === "tall") return slab(roundedRect(w, h, 0.07), HEAD_DEPTH, at);
  return slab(roundedRect(w, h, kind === "wide" ? 0.06 : 0.08), HEAD_DEPTH, at);
}

function antennaParts(kind: CafeRobotAntenna, top: number): Part[] {
  switch (kind) {
    case "ball":
      return [
        { g: cylinder(0.012, 0.1, [0, top + 0.05, 0]), tone: "chair" },
        { g: box([0.05, 0.05, 0.05], [0, top + 0.125, 0]), tone: "white" },
      ];
    case "twin":
      return [-1, 1].flatMap((s) => [
        { g: cylinder(0.011, 0.1, [s * 0.1, top + 0.05, 0]), tone: "chair" as ColourName },
        { g: box([0.04, 0.04, 0.04], [s * 0.1, top + 0.12, 0]), tone: "white" as ColourName },
      ]);
    case "dish":
      return [
        { g: cylinder(0.012, 0.09, [0, top + 0.045, 0]), tone: "chair" },
        { g: cylinder(0.07, 0.02, [0, top + 0.1, 0.01], [0.7, 0, 0]), tone: "white" },
      ];
    case "loop":
      return [
        { g: cylinder(0.012, 0.05, [0, top + 0.025, 0]), tone: "chair" },
        { g: box([0.015, 0.1, 0.015], [-0.045, top + 0.1, 0]), tone: "chair" },
        { g: box([0.015, 0.1, 0.015], [0.045, top + 0.1, 0]), tone: "chair" },
        { g: box([0.105, 0.015, 0.015], [0, top + 0.1425, 0]), tone: "chair" },
        { g: box([0.105, 0.015, 0.015], [0, top + 0.0575, 0]), tone: "chair" },
      ];
    case "none":
      return [];
  }
}

function gearParts(kind: CafeRobotGear, bottom: number, headTop: number): Part[] {
  const chest = bottom + BODY_H;
  switch (kind) {
    case "bow_tie":
      return [
        { g: box([0.09, 0.08, 0.03], [-0.065, chest - 0.05, 0.145], [0, 0, 0.25]), tone: "red" },
        { g: box([0.09, 0.08, 0.03], [0.065, chest - 0.05, 0.145], [0, 0, -0.25]), tone: "red" },
        { g: box([0.04, 0.05, 0.04], [0, chest - 0.05, 0.15]), tone: "dark" },
      ];
    case "satchel":
      return [
        { g: box([0.04, 0.4, 0.014], [0, bottom + 0.3, 0.14], [0, 0, 0.78]), tone: "leatherDark" },
        { g: box([0.15, 0.13, 0.07], [0.12, bottom + 0.13, 0.17]), tone: "leather" },
        { g: box([0.15, 0.04, 0.08], [0.12, bottom + 0.2, 0.17]), tone: "leatherDark" },
      ];
    case "chef_hat":
      return [
        { g: cylinder(0.16, 0.05, [0, headTop + 0.025, 0]), tone: "white" },
        { g: box([0.2, 0.1, 0.2], [0, headTop + 0.1, 0]), tone: "white" },
        { g: box([0.08, 0.08, 0.2], [-0.14, headTop + 0.09, 0]), tone: "white" },
        { g: box([0.08, 0.08, 0.2], [0.14, headTop + 0.09, 0]), tone: "white" },
      ];
    case "magnifier":
      return [
        { g: ring(0.065, 0.014, [0.1, bottom + 0.3, 0.2]), tone: "steel" },
        { g: box([0.024, 0.12, 0.024], [0.158, bottom + 0.21, 0.2], [0, 0, 0.5]), tone: "woodDark" },
      ];
    case "price_tag":
      return [
        { g: box([0.012, 0.14, 0.012], [0, chest - 0.08, 0.145]), tone: "dark" },
        { g: box([0.11, 0.15, 0.02], [0, chest - 0.2, 0.15]), tone: "cream" },
        { g: box([0.026, 0.026, 0.022], [0, chest - 0.14, 0.152]), tone: "dark" },
      ];
    case "umbrella":
      return [
        { g: cylinder(0.014, 0.6, [0.3, bottom + 0.15, 0.04]), tone: "dark" },
        { g: cylinder(0.04, 0.22, [0.3, bottom + 0.35, 0.04]), tone: "navy" },
        { g: box([0.05, 0.03, 0.03], [0.275, bottom - 0.16, 0.04]), tone: "woodDark" },
        { g: box([0.03, 0.04, 0.03], [0.3, bottom + 0.48, 0.04]), tone: "steel" },
      ];
    case "pen":
      return [
        { g: box([0.1, 0.08, 0.02], [0.1, bottom + 0.3, 0.14]), tone: "paper" },
        { g: box([0.018, 0.22, 0.018], [0.12, bottom + 0.4, 0.15], [0, 0, -0.2]), tone: "navy" },
        { g: box([0.024, 0.04, 0.024], [0.145, bottom + 0.51, 0.15], [0, 0, -0.2]), tone: "steel" },
      ];
    case "clipboard":
      return [
        { g: box([0.2, 0.27, 0.02], [-0.04, bottom + 0.2, 0.17]), tone: "wood" },
        { g: box([0.17, 0.22, 0.012], [-0.04, bottom + 0.2, 0.182]), tone: "paper" },
        { g: box([0.08, 0.04, 0.03], [-0.04, bottom + 0.34, 0.18]), tone: "steel" },
        { g: box([0.12, 0.012, 0.014], [-0.04, bottom + 0.24, 0.19]), tone: "dark" },
        { g: box([0.12, 0.012, 0.014], [-0.04, bottom + 0.19, 0.19]), tone: "dark" },
      ];
  }
}

export type AgentGeometry = {
  solid: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
  face: THREE.BufferGeometry;
  dots: { positions: Float32Array; shades: Float32Array };
  tones: Record<CafeLineTint, Float32Array>;
  centre: Vec3;
};

export function buildAgentGeometry(standing: boolean, look: CafeRobotLook, role = ""): AgentGeometry {
  const lift = standing ? 0.35 : 0;
  const bottom = SEAT_BODY_BOTTOM + lift;
  const { w: headW, h: headH } = HEAD_SIZE[look.head];
  const headY = bottom + BODY_H + NECK + headH / 2;
  const headTop = headY + headH / 2;

  const white: ColourName = "white";
  const parts: Part[] = [
    { g: slab(roundedRect(0.4, BODY_H, 0.07), 0.26, [0, bottom + BODY_H / 2, 0]), tone: white, panel: true },
    { g: box([0.1, 0.07, 0.1], [0, bottom + BODY_H + 0.03, 0]), tone: "chair" },
    { g: headPart(look.head, [0, headY, 0]), tone: white, panel: true },
    { g: box([0.04, 0.12, 0.06], [-(headW / 2 + 0.02), headY, 0]), tone: "chair" },
    { g: box([0.04, 0.12, 0.06], [headW / 2 + 0.02, headY, 0]), tone: "chair" },
    { g: box([0.06, 0.06, 0.3], [-0.25, bottom + 0.3, 0.14]), tone: "chair" },
    { g: box([0.06, 0.06, 0.3], [0.25, bottom + 0.3, 0.14]), tone: "chair" },
    ...antennaParts(look.antenna, headTop),
    ...gearParts(look.gear, bottom, headTop),
  ];
  if (standing) parts.push({ g: cylinder(0.13, bottom, [0, bottom / 2, 0]), tone: "chair" });

  const solids: THREE.BufferGeometry[] = [];
  const colourChunks: Float32Array[] = [];
  const edgeChunks: number[] = [];
  for (const p of parts) {
    paintShade(p.g, lineTone(p.tone));
    solids.push(p.g);
    colourChunks.push(shadeColours(p.g, p.panel ? lineAgentTone(role, p.tone) : lineColourTone(p.tone)));
    const e = new THREE.EdgesGeometry(p.g, 40).getAttribute("position").array;
    for (let i = 0; i < e.length; i++) edgeChunks.push(e[i]);
  }
  const edges = new THREE.BufferGeometry();
  edges.setAttribute("position", new THREE.Float32BufferAttribute(edgeChunks, 3));

  const fz = HEAD_DEPTH / 2 + 0.004;
  const face: number[] = [];
  const inset = roundedRect(Math.min(0.38, headW - 0.08), Math.min(0.26, headH - 0.1), 0.05);
  const insetLines = outline(inset, fz);
  for (let i = 0; i < insetLines.length; i += 3) face.push(insetLines[i], insetLines[i + 1] + headY, insetLines[i + 2]);
  const eyeX = Math.min(0.09, headW * 0.2);
  for (const sx of [-1, 1]) face.push(sx * eyeX, headY + 0.03, fz, sx * eyeX, headY + 0.08, fz);
  const mouth = [-0.07, -0.035, 0, 0.035, 0.07];
  for (let i = 0; i < mouth.length - 1; i++) {
    const dip = (x: number) => -0.055 - 0.022 * (1 - (x / 0.07) ** 2);
    face.push(mouth[i], headY + dip(mouth[i]), fz, mouth[i + 1], headY + dip(mouth[i + 1]), fz);
  }
  const faceGeometry = new THREE.BufferGeometry();
  faceGeometry.setAttribute("position", new THREE.Float32BufferAttribute(face, 3));

  const solid = mergeGeometries(solids)!;
  const grey = (solid.getAttribute("color").array as Float32Array).slice();
  const colour = new Float32Array(grey.length);
  let at = 0;
  for (const c of colourChunks) {
    colour.set(c, at);
    at += c.length;
  }
  solid.computeBoundingBox();
  const c = solid.boundingBox!.getCenter(new THREE.Vector3());

  const body = sampleSurface(solid, 0, 7, undefined, standing ? 210 : 160);
  const outlineDots = pointsFromSegments(new Float32Array(edgeChunks), 0.06);
  const faceDots = pointsFromSegments(new Float32Array(face), 0.028);
  const positions = new Float32Array(body.positions.length + outlineDots.length + faceDots.length);
  positions.set(body.positions, 0);
  positions.set(outlineDots, body.positions.length);
  positions.set(faceDots, body.positions.length + outlineDots.length);
  const shades = new Float32Array(positions.length / 3).fill(1);
  shades.set(body.shades, 0);
  return { solid, edges, face: faceGeometry, dots: { positions, shades }, tones: { grey, colour }, centre: [c.x, c.y, c.z] };
}

const cache = new Map<string, AgentGeometry>();

export function agentGeometryFor(role: string, standing: boolean): AgentGeometry {
  const key = `${role}:${standing ? "standing" : "seated"}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = buildAgentGeometry(standing, CAFE_ROBOT_LOOKS[role as CafeRole], role);
    cache.set(key, hit);
  }
  return hit;
}

export function applyAgentTint(geometry: AgentGeometry, tint: CafeLineTint) {
  const attr = geometry.solid.getAttribute("color") as THREE.BufferAttribute;
  (attr.array as Float32Array).set(geometry.tones[tint]);
  attr.needsUpdate = true;
}

export const AGENT_ACCENT = LINE_STYLE.accent;
