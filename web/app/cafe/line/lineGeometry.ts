import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Block } from "../room/block";
import { LINE_STYLE, lineColourTone, lineHex, lineOutsideTone, lineShade, lineTone } from "@/lib/cafe/lineStyle";
import type { CafeLineTint } from "@/lib/contracts/cafeLook";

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
  tones: Record<CafeLineTint, { solid: Float32Array; glass: Float32Array | null }>;
};

const matrixOf = (b: Block) => {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(b.tilt, b.turn, b.roll, "YXZ"));
  return new THREE.Matrix4().compose(new THREE.Vector3(...b.at), quat, new THREE.Vector3(...b.size));
};

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export function shadeColours(geometry: THREE.BufferGeometry, base: [number, number, number], contact = false): Float32Array {
  const normals = geometry.getAttribute("normal");
  const positions = geometry.getAttribute("position");
  const colours = new Float32Array(normals.count * 3);
  const { contactHeight, contactDark, undersideDark } = LINE_STYLE.depth;
  for (let i = 0; i < normals.count; i++) {
    const ny = normals.getY(i);
    let s = lineShade([normals.getX(i), ny, normals.getZ(i)]);
    if (contact) {
      if (ny < -0.5) s *= 1 - undersideDark;
      else if (Math.abs(ny) < 0.5) s *= 1 - contactDark * (1 - smooth(0, contactHeight, positions.getY(i)));
    }
    colours[i * 3] = base[0] * s;
    colours[i * 3 + 1] = base[1] * s;
    colours[i * 3 + 2] = base[2] * s;
  }
  return colours;
}

export function paintShade(geometry: THREE.BufferGeometry, base: [number, number, number], contact = false) {
  geometry.setAttribute("color", new THREE.BufferAttribute(shadeColours(geometry, base, contact), 3));
}

const fadeTone = (tone: [number, number, number], fade: number): [number, number, number] =>
  fade ? [tone[0] + (1 - tone[0]) * fade, tone[1] + (1 - tone[1]) * fade, tone[2] + (1 - tone[2]) * fade] : tone;

function concat(chunks: Float32Array[]): Float32Array {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export type OutsideColour = { outside: ReadonlySet<Block> | "all"; colourFade?: number };

export function buildRoomParts(blocks: Block[], fade = 0, colour?: OutsideColour): Parts {
  const colourFade = colour?.colourFade ?? fade;
  const solids: THREE.BufferGeometry[] = [];
  const glasses: THREE.BufferGeometry[] = [];
  const colourSolid: Float32Array[] = [];
  const colourGlass: Float32Array[] = [];
  const edgeChunks: Float32Array[] = [];
  const v = new THREE.Vector3();
  for (const b of blocks) {
    const matrix = matrixOf(b);
    const g = (b.shape === "box" ? boxTemplate : cylTemplate).clone();
    g.applyMatrix4(matrix);
    paintShade(g, fadeTone(lineTone(b.colour), fade), true);
    const outside = colour && (colour.outside === "all" || colour.outside.has(b));
    const tone = outside ? lineOutsideTone(b.colour, b.accent) : lineColourTone(b.colour, b.accent);
    (b.glass ? colourGlass : colourSolid).push(shadeColours(g, fadeTone(tone, colourFade), true));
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
  const edges = new THREE.BufferGeometry();
  edges.setAttribute("position", new THREE.BufferAttribute(concat(edgeChunks), 3));
  const solid = mergeGeometries(solids)!;
  const glass = glasses.length ? mergeGeometries(glasses) : null;
  return {
    solid,
    glass,
    edges,
    tones: {
      grey: { solid: solid.getAttribute("color").array.slice() as Float32Array, glass: glass ? (glass.getAttribute("color").array.slice() as Float32Array) : null },
      colour: { solid: concat(colourSolid), glass: glass ? concat(colourGlass) : null },
    },
  };
}

export function applyTint(parts: Pick<Parts, "solid" | "glass" | "tones">, tint: CafeLineTint) {
  const tones = parts.tones[tint];
  for (const [geometry, array] of [[parts.solid, tones.solid], [parts.glass, tones.glass]] as const) {
    if (!geometry || !array) continue;
    const attr = geometry.getAttribute("color") as THREE.BufferAttribute;
    (attr.array as Float32Array).set(array);
    attr.needsUpdate = true;
  }
}

export function buildGroundShadow(blocks: Block[]): THREE.BufferGeometry | null {
  const s = LINE_STYLE.depth.groundShadow;
  const [lx, , lz] = LINE_STYLE.light;
  const away = Math.hypot(lx, lz);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const b of blocks) {
    const bottom = b.at[1] - b.size[1] / 2;
    if (b.glass || b.tilt !== 0 || b.roll !== 0) continue;
    if (bottom > s.maxBottom || bottom < s.minBottom || b.size[1] < s.minHeight) continue;
    if (Math.min(b.size[0], b.size[2]) < s.minFootprint || Math.max(b.size[0], b.size[2]) > s.maxSpan) continue;
    const grow = s.grow + s.growPerMetre * Math.min(b.size[1], s.maxGrowHeight);
    const hx = b.size[0] / 2 + grow;
    const hz = b.size[2] / 2 + grow;
    const cos = Math.cos(b.turn);
    const sin = Math.sin(b.turn);
    const cx = b.at[0] - (lx / away) * s.nudge;
    const cz = b.at[2] - (lz / away) * s.nudge;
    const base = positions.length / 3;
    for (const [ux, uz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const px = ux * hx;
      const pz = uz * hz;
      positions.push(cx + px * cos + pz * sin, s.y, cz - px * sin + pz * cos);
      uvs.push((ux + 1) / 2, (uz + 1) / 2);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  if (!positions.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
  g.setIndex(indices);
  return g;
}

export function floorGridSegments(): Float32Array {
  const f = LINE_STYLE.depth.floorGrid;
  const out: number[] = [];
  for (let x = f.x0; x <= f.x1 + 1e-6; x += f.step) out.push(x, f.y, f.z0, x, f.y, f.z1);
  for (let z = f.z0; z <= f.z1 + 1e-6; z += f.step) out.push(f.x0, f.y, z, f.x1, f.y, z);
  return new Float32Array(out);
}

export function softSquareTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  const soft = LINE_STYLE.depth.groundShadow.edgeSoftness;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const w = (y + 0.5) / size;
      const a = smooth(0, soft, Math.min(u, 1 - u)) * smooth(0, soft, Math.min(w, 1 - w));
      image.data[(y * size + x) * 4 + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

export function softDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.45, "rgba(0,0,0,0.7)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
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
