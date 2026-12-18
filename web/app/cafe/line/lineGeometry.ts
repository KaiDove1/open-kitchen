import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Block } from "../room/block";
import { LINE_STYLE, lineHex, lineShade, lineTone } from "@/lib/cafe/lineStyle";

const MIN_EDGE_SIZE = 0.035;
const CYL_SEGMENTS = 16;

const boxTemplate = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const cylTemplate = new THREE.CylinderGeometry(0.5, 0.5, 1, CYL_SEGMENTS).toNonIndexed();
for (const g of [boxTemplate, cylTemplate]) g.deleteAttribute("uv");
const boxEdges = new THREE.EdgesGeometry(boxTemplate, 25).getAttribute("position").array as Float32Array;
const cylEdges = new THREE.EdgesGeometry(cylTemplate, 25).getAttribute("position").array as Float32Array;

export type Parts = {
  solid: THREE.BufferGeometry;
  glass: THREE.BufferGeometry | null;
  edges: THREE.BufferGeometry;
};

const matrixOf = (b: Block) => {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.tilt, b.turn, b.roll, "YXZ"));
  return new THREE.Matrix4().compose(new THREE.Vector3(...b.at), quat, new THREE.Vector3(...b.size));
};

export function paintShade(geometry: THREE.BufferGeometry, base: [number, number, number]) {
  const normals = geometry.getAttribute("normal");
  const colours = new Float32Array(normals.count * 3);
  for (let i = 0; i < normals.count; i++) {
    const s = lineShade([normals.getX(i), normals.getY(i), normals.getZ(i)]);
    colours[i * 3] = base[0] * s;
    colours[i * 3 + 1] = base[1] * s;
    colours[i * 3 + 2] = base[2] * s;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
}

export function buildRoomParts(blocks: Block[], fade = 0): Parts {
  const solids: THREE.BufferGeometry[] = [];
  const glasses: THREE.BufferGeometry[] = [];
  const edgeChunks: Float32Array[] = [];
  const v = new THREE.Vector3();
  for (const b of blocks) {
    const matrix = matrixOf(b);
    const g = (b.shape === "box" ? boxTemplate : cylTemplate).clone();
    g.applyMatrix4(matrix);
    const tone = lineTone(b.colour);
    paintShade(g, fade ? [tone[0] + (1 - tone[0]) * fade, tone[1] + (1 - tone[1]) * fade, tone[2] + (1 - tone[2]) * fade] : tone);
    (b.glass ? glasses : solids).push(g);
    if (Math.min(...b.size) < MIN_EDGE_SIZE) continue;
    const src = b.shape === "box" ? boxEdges : cylEdges;
    const out = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) {
      v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(matrix);
      out[i] = v.x;
      out[i + 1] = v.y;
      out[i + 2] = v.z;
    }
    edgeChunks.push(out);
  }
  const total = edgeChunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(total);
  let at = 0;
  for (const c of edgeChunks) {
    all.set(c, at);
    at += c.length;
  }
  const edges = new THREE.BufferGeometry();
  edges.setAttribute("position", new THREE.BufferAttribute(all, 3));
  return {
    solid: mergeGeometries(solids)!,
    glass: glasses.length ? mergeGeometries(glasses) : null,
    edges,
  };
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Sampled = { positions: Float32Array; shades: Float32Array };

export function sampleSurface(
  geometry: THREE.BufferGeometry,
  density: number,
  seed: number,
  facing?: [number, number, number],
  count?: number,
  snap = 0,
): Sampled {
  const pos = geometry.getAttribute("position");
  const tri = pos.count / 3;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const faceDir = facing ? new THREE.Vector3(...facing).normalize() : null;
  const areas = new Float32Array(tri);
  const normals = new Float32Array(tri * 3);
  let sum = 0;
  for (let t = 0; t < tri; t++) {
    a.fromBufferAttribute(pos, t * 3);
    b.fromBufferAttribute(pos, t * 3 + 1);
    c.fromBufferAttribute(pos, t * 3 + 2);
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    n.crossVectors(e1, e2);
    const area = n.length() / 2;
    n.normalize();
    normals.set([n.x, n.y, n.z], t * 3);
    if (faceDir && n.dot(faceDir) < -0.05) continue;
    areas[t] = area;
    sum += area;
  }
  const random = rng(seed);
  const wanted = count ?? Math.round(sum * density);
  const positions = new Float32Array(wanted * 3);
  const shades = new Float32Array(wanted);
  const cumulative = new Float32Array(tri);
  let run = 0;
  for (let t = 0; t < tri; t++) {
    run += areas[t];
    cumulative[t] = run;
  }
  const seen = new Set<string>();
  let kept = 0;
  for (let i = 0; i < wanted; i++) {
    const target = random() * run;
    let lo = 0;
    let hi = tri - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    a.fromBufferAttribute(pos, lo * 3);
    b.fromBufferAttribute(pos, lo * 3 + 1);
    c.fromBufferAttribute(pos, lo * 3 + 2);
    let u = random();
    let w = random();
    if (u + w > 1) {
      u = 1 - u;
      w = 1 - w;
    }
    const p = [
      a.x + (b.x - a.x) * u + (c.x - a.x) * w,
      a.y + (b.y - a.y) * u + (c.y - a.y) * w,
      a.z + (b.z - a.z) * u + (c.z - a.z) * w,
    ];
    if (snap) {
      const nx = [Math.abs(normals[lo * 3]), Math.abs(normals[lo * 3 + 1]), Math.abs(normals[lo * 3 + 2])];
      const flat = Math.max(...nx) > 0.98 ? nx.indexOf(Math.max(...nx)) : -1;
      for (let k = 0; k < 3; k++) if (k !== flat) p[k] = Math.round(p[k] / snap) * snap;
      const key = `${p[0].toFixed(3)},${p[1].toFixed(3)},${p[2].toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
    }
    positions.set(p, kept * 3);
    shades[kept] = lineShade([normals[lo * 3], normals[lo * 3 + 1], normals[lo * 3 + 2]]);
    kept++;
  }
  return { positions: positions.slice(0, kept * 3), shades: shades.slice(0, kept) };
}

export function dotColours(shades: Float32Array, base: string, boost = 1): Float32Array {
  const [r, g, b] = lineHex(base);
  const out = new Float32Array(shades.length * 3);
  const floor = LINE_STYLE.shadeFloor;
  for (let i = 0; i < shades.length; i++) {
    const k = Math.min(1, Math.max(0.12, ((shades[i] - floor) / (1 - floor)) * 0.75 + 0.25)) * boost;
    out[i * 3] = r * k;
    out[i * 3 + 1] = g * k;
    out[i * 3 + 2] = b * k;
  }
  return out;
}

export function pointsFromSegments(segments: Float32Array, spacing: number): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < segments.length; i += 6) {
    const dx = segments[i + 3] - segments[i];
    const dy = segments[i + 4] - segments[i + 1];
    const dz = segments[i + 5] - segments[i + 2];
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / spacing));
    for (let s = 0; s <= steps; s++) out.push(segments[i] + (dx * s) / steps, segments[i + 1] + (dy * s) / steps, segments[i + 2] + (dz * s) / steps);
  }
  return new Float32Array(out);
}

export function gridSegments(): Float32Array {
  const out: number[] = [];
  const x0 = -7;
  const x1 = 7;
  const z0 = -5;
  const z1 = 5;
  for (let x = x0; x <= x1; x++) out.push(x, 0.001, z0, x, 0.001, z1);
  for (let z = z0; z <= z1; z++) out.push(x0, 0.001, z, x1, 0.001, z);
  const cx = -0.5;
  const cz = -0.3;
  out.push(cx, 0, cz, cx, 7, cz);
  out.push(cx - 14, 2.2, cz, cx + 14, 2.2, cz);
  out.push(cx, 2.2, cz - 14, cx, 2.2, cz + 14);
  return new Float32Array(out);
}

export function dotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(255,255,255,0.95)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}
