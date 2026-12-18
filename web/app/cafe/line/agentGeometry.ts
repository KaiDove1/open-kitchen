import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paintShade, pointsFromSegments, sampleSurface } from "./lineGeometry";
import { LINE_STYLE, lineTone } from "@/lib/cafe/lineStyle";
import type { ColourName } from "../room/colours";

const SEAT_BODY_BOTTOM = 0.47;

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function slab(w: number, h: number, r: number, depth: number, at: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(roundedRect(w, h, r), { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  g.translate(...at);
  g.deleteAttribute("uv");
  return g;
}

function box(size: [number, number, number], at: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(...size).toNonIndexed();
  g.deleteAttribute("uv");
  g.translate(...at);
  return g;
}

function cylinder(radius: number, height: number, at: [number, number, number]): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, height, 14).toNonIndexed();
  g.deleteAttribute("uv");
  g.translate(...at);
  return g;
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

export type AgentGeometry = {
  solid: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
  face: THREE.BufferGeometry;
  dots: { positions: Float32Array; shades: Float32Array };
};

export function buildAgentGeometry(standing: boolean): AgentGeometry {
  const lift = standing ? 0.35 : 0;
  const bottom = SEAT_BODY_BOTTOM + lift;
  const bodyH = 0.46;
  const headH = 0.34;
  const headY = bottom + bodyH + 0.06 + headH / 2;
  const headDepth = 0.12;

  const white: ColourName = "white";
  const parts: { g: THREE.BufferGeometry; tone: ColourName }[] = [
    { g: slab(0.4, bodyH, 0.07, 0.26, [0, bottom + bodyH / 2, 0]), tone: white },
    { g: box([0.1, 0.07, 0.1], [0, bottom + bodyH + 0.03, 0]), tone: "chair" },
    { g: slab(0.46, headH, 0.08, headDepth, [0, headY, 0]), tone: white },
    { g: box([0.04, 0.12, 0.06], [-0.25, headY, 0]), tone: "chair" },
    { g: box([0.04, 0.12, 0.06], [0.25, headY, 0]), tone: "chair" },
    { g: box([0.06, 0.06, 0.3], [-0.25, bottom + 0.3, 0.14]), tone: "chair" },
    { g: box([0.06, 0.06, 0.3], [0.25, bottom + 0.3, 0.14]), tone: "chair" },
    { g: cylinder(0.012, 0.14, [0, headY + headH / 2 + 0.07, 0]), tone: "chair" },
    { g: box([0.05, 0.05, 0.05], [0, headY + headH / 2 + 0.16, 0]), tone: white },
  ];
  if (standing) parts.push({ g: cylinder(0.13, bottom, [0, bottom / 2, 0]), tone: "chair" });

  const solids: THREE.BufferGeometry[] = [];
  const edgeChunks: number[] = [];
  for (const p of parts) {
    paintShade(p.g, lineTone(p.tone));
    solids.push(p.g);
    const e = new THREE.EdgesGeometry(p.g, 40).getAttribute("position").array;
    for (let i = 0; i < e.length; i++) edgeChunks.push(e[i]);
  }
  const edges = new THREE.BufferGeometry();
  edges.setAttribute("position", new THREE.Float32BufferAttribute(edgeChunks, 3));

  const fz = headDepth / 2 + 0.004;
  const face: number[] = [];
  const inset = roundedRect(0.38, 0.26, 0.05);
  const insetLines = outline(inset, fz);
  for (let i = 0; i < insetLines.length; i += 3) face.push(insetLines[i], insetLines[i + 1] + headY, insetLines[i + 2]);
  for (const sx of [-1, 1]) face.push(sx * 0.09, headY + 0.03, fz, sx * 0.09, headY + 0.08, fz);
  const mouth = [-0.07, -0.035, 0, 0.035, 0.07];
  for (let i = 0; i < mouth.length - 1; i++) {
    const dip = (x: number) => -0.055 - 0.022 * (1 - (x / 0.07) ** 2);
    face.push(mouth[i], headY + dip(mouth[i]), fz, mouth[i + 1], headY + dip(mouth[i + 1]), fz);
  }
  const faceGeometry = new THREE.BufferGeometry();
  faceGeometry.setAttribute("position", new THREE.Float32BufferAttribute(face, 3));

  const solid = mergeGeometries(solids)!;
  const body = sampleSurface(solid, 0, 7, undefined, standing ? 190 : 140);
  const outlineDots = pointsFromSegments(new Float32Array(edgeChunks), 0.06);
  const faceDots = pointsFromSegments(new Float32Array(face), 0.028);
  const positions = new Float32Array(body.positions.length + outlineDots.length + faceDots.length);
  positions.set(body.positions, 0);
  positions.set(outlineDots, body.positions.length);
  positions.set(faceDots, body.positions.length + outlineDots.length);
  const shades = new Float32Array(positions.length / 3).fill(1);
  shades.set(body.shades, 0);
  return { solid, edges, face: faceGeometry, dots: { positions, shades } };
}

export const AGENT_ACCENT = LINE_STYLE.accent;
