import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "@/lib/cafe/futureStyles";
import { MINIMAL_ROLES } from "@/lib/cafe/minimalStyles";

const PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0);

export const AGENT_ROLES = MINIMAL_ROLES;
export const AGENT_SPACING = 1.3;
export const AGENT_COLS = 5;
export const AGENT_CELL_W = 7.0;
export const AGENT_CELL_H = 8.4;
export const AGENT_ROW_PITCH = 3.5;
const FEET0 = 0.1;

export const agentX = (i: number) => ((i % AGENT_COLS) - 2) * AGENT_SPACING;
export const agentFeetY = (i: number) => FEET0 - Math.floor(i / AGENT_COLS) * AGENT_ROW_PITCH;

type Layer = "body" | "glow";
export type Mot = { t: number; a?: number; ph?: number };
type O = { p?: V3; r?: V3; s?: number; l?: Layer; flat?: boolean; q?: THREE.Quaternion };
type F = { p?: V3; r?: V3; s?: number; m?: Mot };
type ActiveMot = { t: number; a: number; ph: number; piv: THREE.Vector3 };

export class Kit {
  private layers: Record<Layer, THREE.BufferGeometry[]> = { body: [], glow: [] };
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private mot: ActiveMot | null = null;
  phase = 0;

  f(o: F, fn: () => void) {
    const s = o.s ?? 1;
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(s, s, s));
    const next = this.stack[this.stack.length - 1].clone().multiply(local);
    const prev = this.mot;
    if (o.m) this.mot = { t: o.m.t, a: o.m.a ?? 0, ph: (o.m.ph ?? 0) + this.phase, piv: new THREE.Vector3().setFromMatrixPosition(next) };
    this.stack.push(next);
    fn();
    this.stack.pop();
    this.mot = prev;
  }

  private add(g: THREE.BufferGeometry, color: string, o: O = {}) {
    const s = o.s ?? 1;
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), o.q ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(s, s, s));
    g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(local));
    g.deleteAttribute("uv");
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    if (o.flat) flat.computeVertexNormals();
    const n = flat.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    const piv = new Float32Array(n * 3);
    const mot = new Float32Array(n * 3);
    const m = this.mot;
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      if (m) {
        piv[i * 3] = m.piv.x;
        piv[i * 3 + 1] = m.piv.y;
        piv[i * 3 + 2] = m.piv.z;
        mot[i * 3] = m.t;
        mot[i * 3 + 1] = m.ph;
        mot[i * 3 + 2] = m.a;
      }
    }
    flat.setAttribute("color", new THREE.BufferAttribute(col, 3));
    flat.setAttribute("aPiv", new THREE.BufferAttribute(piv, 3));
    flat.setAttribute("aMot", new THREE.BufferAttribute(mot, 3));
    this.layers[o.l ?? "body"].push(flat);
  }

  box(size: V3, color: string, o?: O, rad?: number) {
    this.add(new RoundedBoxGeometry(size[0], size[1], size[2], 3, rad ?? Math.min(...size) * 0.3), color, o);
  }
  cyl(rt: number, rb: number, h: number, color: string, o?: O, seg = 28) {
    this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, o);
  }
  prism(sides: number, rt: number, rb: number, h: number, color: string, o?: O) {
    this.add(new THREE.CylinderGeometry(rt, rb, h, sides), color, { ...o, r: [0, PI / sides, 0], flat: true, p: o?.p });
  }
  sph(r: number, color: string, o?: O) {
    this.add(new THREE.SphereGeometry(r, 16, 12), color, o);
  }
  tor(R: number, tube: number, color: string, o?: O, arc = PI * 2) {
    this.add(new THREE.TorusGeometry(R, tube, 8, 28, arc), color, o);
  }
  rod(a: V3, b: V3, r: number, color: string, l?: Layer) {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const mid = va.clone().addScaledVector(d, 0.5);
    this.add(new THREE.CylinderGeometry(r, r, d.length(), 8), color, { p: [mid.x, mid.y, mid.z], q: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), l });
  }
  limb(a: V3, b: V3, r: number, color: string, l?: Layer) {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const mid = va.clone().addScaledVector(d, 0.5);
    this.add(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length() - 2 * r), 3, 8), color, { p: [mid.x, mid.y, mid.z], q: new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), l });
  }

  finish(): Record<Layer, THREE.BufferGeometry | null> {
    const out = {} as Record<Layer, THREE.BufferGeometry | null>;
    for (const key of ["body", "glow"] as Layer[]) {
      const list = this.layers[key];
      out[key] = list.length ? mergeGeometries(list) : null;
      list.forEach((g) => g.dispose());
    }
    return out;
  }
}

const GLSL = `
attribute vec3 aPiv;
attribute vec3 aMot;
uniform float uTime;
mat3 kRot() {
  float ty = aMot.x;
  float t = uTime + aMot.y;
  float a = aMot.z;
  float g = 0.0;
  if (ty < 0.5) return mat3(1.0);
  if (ty < 1.5) {
    g = a * sin(t * 0.7) * (0.6 + 0.4 * sin(t * 1.9));
    return mat3(cos(g), 0.0, -sin(g), 0.0, 1.0, 0.0, sin(g), 0.0, cos(g));
  }
  if (ty < 2.5) {
    g = a * sin(t * 1.1);
    return mat3(cos(g), sin(g), 0.0, -sin(g), cos(g), 0.0, 0.0, 0.0, 1.0);
  }
  if (ty < 3.5) {
    g = a * pow(max(0.0, sin(t * 7.0)), 2.0) * step(0.2, sin(t * 0.8));
    return mat3(1.0, 0.0, 0.0, 0.0, cos(g), sin(g), 0.0, -sin(g), cos(g));
  }
  if (ty < 4.5) {
    g = a * sin(t * 1.3);
    return mat3(1.0, 0.0, 0.0, 0.0, cos(g), sin(g), 0.0, -sin(g), cos(g));
  }
  if (ty < 5.5) return mat3(1.0);
  if (ty < 6.5) {
    g = a * sin(t * 3.2);
    return mat3(cos(g), sin(g), 0.0, -sin(g), cos(g), 0.0, 0.0, 0.0, 1.0);
  }
  if (ty < 7.5) {
    float sy = mod(t, 3.8) > 3.62 ? 0.12 : 1.0;
    return mat3(1.0, 0.0, 0.0, 0.0, sy, 0.0, 0.0, 0.0, 1.0);
  }
  if (ty < 8.5) {
    g = t * a;
    return mat3(cos(g), 0.0, -sin(g), 0.0, 1.0, 0.0, sin(g), 0.0, cos(g));
  }
  float sy2 = mod(t, 1.2) > 0.7 ? 0.02 : 1.0;
  return mat3(1.0, 0.0, 0.0, 0.0, sy2, 0.0, 0.0, 0.0, 1.0);
}
vec3 kOff() {
  if (abs(aMot.x - 5.0) < 0.5) return vec3(0.0, aMot.z * sin((uTime + aMot.y) * 1.6), 0.0);
  return vec3(0.0);
}
`;

export function motionize(mat: THREE.Material, time: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${GLSL}`)
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = kRot() * vec3( normal );")
      .replace("#include <begin_vertex>", "vec3 transformed = kRot() * ( position - aPiv ) + aPiv + kOff();");
  };
  mat.customProgramCacheKey = () => "agentMotion";
}

export type Expr = "calm" | "happy" | "focus" | "curious" | "smug" | "sleepy" | "alert" | "flat" | "proud" | "wink";
type Kind = "manager" | "scout1" | "scout2" | "scout3" | "menu" | "analyst" | "pricer" | "forecaster" | "drafter" | "checker";

export type Pal = { main: string; alt: string; dark: string; paper: string; accent: string; accent2: string; trim: string[]; skin: string };

type RoleSpec = {
  kind: Kind;
  h: number;
  lean: number;
  fwd: number;
  yaw: number;
  tilt: number;
  expr: Expr;
  L: V3;
  R: V3;
  eL?: V3;
  eR?: V3;
  hm?: Mot;
  blink: boolean;
};

const GROUP = [0, 1, 1, 1, 2, 2, 2, 2, 3, 3];

const ROLES: RoleSpec[] = [
  { kind: "manager", h: 1.06, lean: -0.04, fwd: 0, yaw: -0.15, tilt: 0.05, expr: "proud", L: [-0.64, 1.15, 0.1], eL: [-0.2, 0.0, -0.12], R: [0.62, 1.5, 0.34], blink: true },
  { kind: "scout1", h: 0.98, lean: 0.06, fwd: 0, yaw: 0.2, tilt: -0.06, expr: "alert", L: [-0.55, 1.22, 0.26], R: [0.7, 2.05, 0.2], hm: { t: 1, a: 0.5 }, blink: false },
  { kind: "scout2", h: 1.0, lean: 0, fwd: 0.1, yaw: 0, tilt: 0.04, expr: "curious", L: [-0.3, 1.55, 0.42], R: [0.3, 1.55, 0.42], hm: { t: 4, a: 0.1 }, blink: false },
  { kind: "scout3", h: 1.02, lean: 0, fwd: 0, yaw: -0.2, tilt: 0.0, expr: "happy", L: [-0.62, 1.15, 0.1], eL: [-0.2, 0.0, -0.12], R: [0.52, 2.18, 0.3], hm: { t: 1, a: 0.4, ph: 2 }, blink: false },
  { kind: "menu", h: 0.98, lean: -0.05, fwd: 0, yaw: 0.1, tilt: -0.04, expr: "happy", L: [-0.56, 1.88, 0.3], R: [0.62, 1.55, 0.32], blink: true },
  { kind: "analyst", h: 1.0, lean: 0.03, fwd: 0, yaw: 0.12, tilt: 0.0, expr: "focus", L: [-0.46, 1.7, 0.25], R: [0.12, 1.92, 0.46], hm: { t: 4, a: 0.06 }, blink: false },
  { kind: "pricer", h: 0.97, lean: 0.02, fwd: 0, yaw: -0.1, tilt: 0.06, expr: "smug", L: [-0.52, 1.12, 0.1], eL: [-0.18, 0.0, -0.1], R: [0.62, 1.98, 0.3], blink: true },
  { kind: "forecaster", h: 1.04, lean: 0.09, fwd: 0, yaw: 0.1, tilt: 0.12, expr: "sleepy", L: [-0.5, 1.3, 0.2], R: [0.65, 1.55, 0.3], hm: { t: 2, a: 0.1 }, blink: false },
  { kind: "drafter", h: 0.97, lean: 0, fwd: 0.1, yaw: 0, tilt: 0.0, expr: "focus", L: [-0.3, 1.5, 0.4], R: [0.26, 1.55, 0.44], blink: true },
  { kind: "checker", h: 1.0, lean: -0.03, fwd: 0, yaw: 0.1, tilt: -0.05, expr: "wink", L: [-0.36, 1.4, 0.4], R: [0.58, 1.95, 0.38], blink: true },
];

type Ctx = { k: Kit; r: RoleSpec; i: number; pal: Pal };
type HeadInfo = { hw: number; mid: number; front: number };
type HeadFn = (c: Ctx) => HeadInfo;

const faceCol = (c: Ctx) => (c.i === 0 ? c.pal.accent2 : c.pal.accent);
const trimOf = (c: Ctx) => c.pal.trim[GROUP[c.i]];
const GL = { l: "glow" as const };

function face(k: Kit, expr: Expr, o: { p: V3; w: number; col: string; blink: boolean }) {
  const eyeY = 0.1;
  const ex = 0.2;
  k.f({ p: o.p, s: o.w }, () => {
    const eye = (x: number, fn: () => void) => k.f({ p: [x, eyeY, 0], m: o.blink ? { t: 7 } : undefined }, fn);
    const dot = (x: number, r: number) => eye(x, () => k.cyl(r, r, 0.03, o.col, { ...GL, r: [PI / 2, 0, 0] }, 14));
    const lift = (x: number, rz: number, w: number, h: number) => eye(x, () => k.box([w, h, 0.03], o.col, { ...GL, r: [0, 0, rz] }, h / 2.2));
    const hat = (x: number) => eye(x, () => k.tor(0.065, 0.02, o.col, { ...GL, p: [0, -0.03, 0] }, PI));
    const cup = (x: number) => eye(x, () => k.tor(0.065, 0.02, o.col, { ...GL, p: [0, 0.03, 0], r: [0, 0, PI] }, PI));
    const line = (x: number, y: number, w: number, rz = 0) => k.box([w, 0.035, 0.03], o.col, { ...GL, p: [x, y, 0], r: [0, 0, rz] }, 0.016);
    const smile = (x: number, y: number, R: number, rz = 0) => k.tor(R, 0.02, o.col, { ...GL, p: [x, y + R * 0.55, 0], r: [0, 0, PI + rz] }, PI);
    const ring = (x: number, y: number, R: number) => k.tor(R, 0.016, o.col, { ...GL, p: [x, y, 0] });
    switch (expr) {
      case "calm":
        dot(-ex, 0.065);
        dot(ex, 0.065);
        line(0, -0.17, 0.18);
        break;
      case "happy":
        dot(-ex, 0.055);
        dot(ex, 0.055);
        smile(0, -0.2, 0.11);
        break;
      case "focus":
        lift(-ex, -0.22, 0.12, 0.04);
        lift(ex, 0.22, 0.12, 0.04);
        line(0, -0.17, 0.14);
        break;
      case "curious":
        dot(-ex, 0.045);
        dot(ex, 0.075);
        ring(0.02, -0.18, 0.035);
        break;
      case "smug":
        lift(-ex, 0, 0.12, 0.045);
        lift(ex, 0, 0.12, 0.045);
        smile(0.06, -0.2, 0.08, 0.2);
        break;
      case "sleepy":
        cup(-ex);
        cup(ex);
        line(0, -0.17, 0.07);
        break;
      case "alert":
        lift(-ex, 0, 0.05, 0.14);
        lift(ex, 0, 0.05, 0.14);
        ring(0, -0.18, 0.03);
        break;
      case "proud":
        hat(-ex);
        hat(ex);
        smile(0, -0.2, 0.11);
        break;
      case "wink":
        dot(-ex, 0.055);
        hat(ex);
        smile(0, -0.2, 0.1);
        break;
      default:
        dot(-ex, 0.055);
        dot(ex, 0.055);
        line(0, -0.17, 0.26);
    }
  });
}

function lineFace(k: Kit, expr: Expr, o: { p: V3; w: number; col: string; blink: boolean }) {
  k.f({ p: o.p, s: o.w }, () => {
    const seg = (x: number, y: number, w: number, rz: number, t = 0.06) =>
      k.f({ p: [x, y, 0], m: o.blink ? { t: 7 } : undefined }, () => k.box([w, t, 0.03], o.col, { ...GL, r: [0, 0, rz] }, t / 2.2));
    const arcLine = (up: boolean) => k.tor(0.7, 0.03, o.col, { ...GL, p: [0, up ? -0.62 : 0.62, 0], r: [0, 0, up ? PI / 2 - 0.4 : -PI / 2 - 0.4] }, 0.8);
    switch (expr) {
      case "happy":
      case "proud":
        arcLine(true);
        break;
      case "focus":
        seg(-0.28, 0, 0.5, -0.2);
        seg(0.28, 0, 0.5, 0.2);
        break;
      case "curious":
        seg(0, -0.02, 0.8, 0);
        k.cyl(0.05, 0.05, 0.03, o.col, { ...GL, p: [0.25, 0.18, 0], r: [PI / 2, 0, 0] }, 12);
        break;
      case "smug":
        seg(0, 0, 0.8, 0.14);
        break;
      case "sleepy":
        seg(0, -0.04, 0.34, 0, 0.035);
        break;
      case "alert":
        seg(0, 0, 0.8, 0);
        seg(-0.28, 0.14, 0.04, PI / 2, 0.07);
        seg(0.28, 0.14, 0.04, PI / 2, 0.07);
        break;
      case "wink":
        seg(-0.22, 0, 0.36, 0);
        k.tor(0.12, 0.028, o.col, { ...GL, p: [0.28, -0.04, 0] }, PI);
        break;
      default:
        seg(0, 0, 0.8, 0);
    }
  });
}

function visorFace(k: Kit, expr: Expr, o: { p: V3; w: number; col: string; blink: boolean }) {
  k.f({ p: o.p, s: o.w }, () => {
    const bar = (x: number, w: number, h: number, rz: number, y = 0) => k.f({ p: [x, y, 0], m: o.blink ? { t: 7 } : undefined }, () => k.box([w, h, 0.03], o.col, { ...GL, r: [0, 0, rz] }, h / 2.2));
    const arc = (x: number) => k.f({ p: [x, -0.04, 0], m: o.blink ? { t: 7 } : undefined }, () => k.tor(0.09, 0.028, o.col, { ...GL }, PI));
    const ex = 0.24;
    switch (expr) {
      case "happy":
      case "proud":
        arc(-ex);
        arc(ex);
        break;
      case "focus":
        bar(-ex, 0.2, 0.06, -0.3);
        bar(ex, 0.2, 0.06, 0.3);
        break;
      case "sleepy":
        bar(-ex, 0.2, 0.03, 0);
        bar(ex, 0.2, 0.03, 0);
        break;
      case "alert":
        bar(-ex, 0.07, 0.2, 0);
        bar(ex, 0.07, 0.2, 0);
        break;
      case "curious":
        bar(-ex, 0.18, 0.05, 0.1);
        bar(ex, 0.2, 0.12, 0);
        break;
      case "smug":
        bar(-ex, 0.2, 0.05, 0, -0.03);
        bar(ex, 0.2, 0.05, 0, 0.03);
        break;
      case "wink":
        bar(-ex, 0.2, 0.06, 0);
        arc(ex);
        break;
      default:
        bar(-ex, 0.2, 0.07, 0);
        bar(ex, 0.2, 0.07, 0);
    }
  });
}

function glyph(k: Kit, kind: Kind, col: string, p: V3, s: number) {
  k.f({ p, s }, () => {
    switch (kind) {
      case "manager":
        k.cyl(0.09, 0.065, 0.15, col, { ...GL, p: [-0.03, 0, 0] }, 12);
        k.tor(0.045, 0.014, col, { ...GL, p: [0.07, 0, 0], r: [0, 0, -PI / 2] }, PI);
        break;
      case "scout1":
      case "scout2":
      case "scout3":
        k.tor(0.12, 0.016, col, GL);
        k.cyl(0, 0.045, 0.12, col, { ...GL, p: [0.04, 0.04, 0], r: [0, 0, -0.78] }, 8);
        k.cyl(0.045, 0, 0.12, col, { ...GL, p: [-0.04, -0.04, 0], r: [0, 0, -0.78] }, 8);
        k.sph(0.02, col, GL);
        break;
      case "menu":
        [0.07, 0, -0.07].forEach((y, n) => k.box([0.2 - n * 0.03, 0.03, 0.02], col, { ...GL, p: [0, y, 0] }, 0.01));
        break;
      case "analyst":
        [0.1, 0.18, 0.26].forEach((h, n) => k.box([0.05, h, 0.02], col, { ...GL, p: [(n - 1) * 0.09, -0.1 + h / 2, 0] }, 0.01));
        break;
      case "pricer":
        k.box([0.18, 0.24, 0.02], col, { ...GL, r: [0, 0, 0.5] }, 0.02);
        break;
      case "forecaster":
        k.sph(0.065, col, GL);
        for (let a = 0; a < 4; a++)
          k.rod([Math.cos(a * 1.57 + 0.78) * 0.1, Math.sin(a * 1.57 + 0.78) * 0.1, 0], [Math.cos(a * 1.57 + 0.78) * 0.16, Math.sin(a * 1.57 + 0.78) * 0.16, 0], 0.012, col, "glow");
        break;
      case "drafter":
        k.rod([-0.1, -0.1, 0], [0.08, 0.08, 0], 0.022, col, "glow");
        k.box([0.08, 0.025, 0.02], col, { ...GL, p: [-0.1, -0.13, 0] }, 0.01);
        break;
      default:
        k.rod([-0.1, 0, 0], [-0.03, -0.08, 0], 0.02, col, "glow");
        k.rod([-0.03, -0.08, 0], [0.1, 0.1, 0], 0.02, col, "glow");
    }
  });
}

function prop(c: Ctx) {
  const { k, r, pal } = c;
  const P = pal.paper;
  const D = pal.dark;
  const A = pal.accent;
  const A2 = pal.accent2;
  switch (r.kind) {
    case "manager":
      k.f({ p: r.R }, () => {
        k.cyl(0.1, 0.075, 0.2, P, { p: [0, 0.1, 0] }, 20);
        k.cyl(0.1, 0.1, 0.05, pal.trim[0], { p: [0, 0.1, 0] }, 20);
        k.cyl(0.092, 0.092, 0.02, D, { p: [0, 0.2, 0] }, 20);
        k.tor(0.06, 0.018, P, { p: [0.12, 0.1, 0], r: [0, 0, -PI / 2] }, PI);
        [-0.03, 0.03].forEach((x, n) => k.f({ p: [x, 0.3, 0], m: { t: 5, a: 0.03, ph: n * 2 } }, () => k.box([0.018, 0.09, 0.018], P, GL, 0.008)));
      });
      break;
    case "scout1":
      k.f({ p: r.L }, () => {
        k.box([0.13, 0.2, 0.06], D, { p: [0, 0.08, 0] }, 0.03);
        k.cyl(0.025, 0.025, 0.02, A, { ...GL, p: [0, 0.12, 0.034], r: [PI / 2, 0, 0] }, 10);
      });
      k.f({ p: [r.R[0] + 0.05, r.R[1] + 0.55, r.R[2]], m: { t: 5, a: 0.04 } }, () => {
        k.box([0.34, 0.08, 0.22], pal.main, undefined, 0.035);
        k.sph(0.04, A, { ...GL, p: [0, -0.06, 0.1] });
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            k.rod([sx * 0.1, 0, sz * 0.07], [sx * 0.22, 0.04, sz * 0.12], 0.012, D);
            k.f({ p: [sx * 0.22, 0.06, sz * 0.12], m: { t: 8, a: 14 } }, () => k.box([0.22, 0.008, 0.03], D, undefined, 0.004));
          }
      });
      k.rod([r.R[0], r.R[1] + 0.08, r.R[2]], [r.R[0] + 0.05, r.R[1] + 0.5, r.R[2]], 0.008, A, "glow");
      break;
    case "scout2":
      k.f({ p: [0, 1.58, 0.46], r: [-0.35, 0, 0] }, () => {
        k.box([0.66, 0.46, 0.025], P, undefined, 0.01);
        k.box([0.5, 0.012, 0.02], pal.alt, { p: [0, -0.06, 0.014] }, 0.004);
        k.rod([-0.2, -0.12, 0.016], [-0.06, 0.02, 0.016], 0.014, A, "glow");
        k.rod([-0.06, 0.02, 0.016], [0.08, -0.07, 0.016], 0.014, A, "glow");
        k.rod([0.08, -0.07, 0.016], [0.2, 0.1, 0.016], 0.014, A, "glow");
        k.cyl(0, 0.05, 0.12, A2, { ...GL, p: [0.2, 0.17, 0.03], r: [PI / 2, 0, 0] }, 10);
      });
      break;
    case "scout3":
      k.f({ p: r.R, m: { t: 2, a: 0.12 } }, () => {
        for (const x of [-0.08, 0.08]) {
          k.cyl(0.075, 0.075, 0.26, D, { p: [x, 0.08, 0.05], r: [PI / 2, 0, 0] }, 16);
          k.cyl(0.055, 0.055, 0.01, A, { ...GL, p: [x, 0.08, 0.185], r: [PI / 2, 0, 0] }, 12);
        }
        k.box([0.1, 0.05, 0.12], pal.alt, { p: [0, 0.08, 0.02] }, 0.02);
      });
      break;
    case "menu":
      k.f({ p: r.L, m: { t: 2, a: 0.05 } }, () => {
        k.box([0.44, 0.6, 0.035], P, { p: [0, 0.26, 0] }, 0.02);
        k.box([0.36, 0.06, 0.02], A, { ...GL, p: [0, 0.46, 0.022] }, 0.01);
        [0.34, 0.24, 0.14, 0.04].forEach((y, n) => k.box([0.3 - n * 0.03, 0.025, 0.02], D, { p: [-0.02, y, 0.022] }, 0.008));
      });
      k.f({ p: r.R }, () => k.box([0.1, 0.03, 0.12], pal.skin, { p: [0, 0.08, 0] }, 0.012));
      break;
    case "analyst":
      k.f({ p: [r.L[0] + 0.05, r.L[1] + 0.34, r.L[2]], m: { t: 5, a: 0.025 } }, () => {
        k.box([0.7, 0.54, 0.04], P, undefined, 0.02);
        k.box([0.56, 0.015, 0.02], D, { p: [0, -0.18, 0.024] }, 0.005);
        k.box([0.015, 0.36, 0.02], D, { p: [-0.28, 0, 0.024] }, 0.005);
        [0.1, 0.18, 0.28, 0.22].forEach((h, n) => k.box([0.07, h, 0.02], n === 2 ? A2 : A, { ...GL, p: [-0.16 + n * 0.12, -0.17 + h / 2, 0.026] }, 0.01));
        k.rod([-0.2, -0.05, 0.03], [0.18, 0.15, 0.03], 0.01, D);
      });
      break;
    case "pricer":
      k.f({ p: r.R, m: { t: 6, a: 0.12 } }, () => {
        k.box([0.32, 0.42, 0.03], P, { p: [0, 0.3, 0], r: [0, 0, 0.25] }, 0.02);
        k.cyl(0.03, 0.03, 0.04, D, { p: [-0.03, 0.46, 0.01], r: [PI / 2, 0, 0] }, 12);
        [0.34, 0.24].forEach((y, n) => k.box([0.2 - n * 0.06, 0.04, 0.02], A, { ...GL, p: [-0.02 - y * 0.12, y, 0.022], r: [0, 0, 0.25] }, 0.01));
        k.rod([0, 0.08, 0], [-0.04, 0.46, 0], 0.006, D);
      });
      break;
    case "forecaster":
      k.f({ p: [r.R[0] + 0.02, r.R[1] + 0.36, r.R[2] + 0.05], m: { t: 5, a: 0.03 } }, () => {
        k.box([0.58, 0.42, 0.05], pal.alt, undefined, 0.025);
        k.box([0.5, 0.34, 0.02], D, { p: [0, 0, 0.03] }, 0.012);
        k.sph(0.065, A2, { ...GL, p: [-0.14, 0.06, 0.045] });
        k.sph(0.06, P, { ...GL, p: [0.0, 0.03, 0.045] });
        k.sph(0.075, P, { ...GL, p: [0.08, 0.05, 0.045] });
        k.box([0.2, 0.05, 0.02], P, { ...GL, p: [0.04, 0.0, 0.045] }, 0.02);
        [0.04, 0.08, 0.06, 0.11, 0.08].forEach((h, n) => k.box([0.04, h, 0.02], A, { ...GL, p: [-0.17 + n * 0.085, -0.13 + h / 2, 0.045] }, 0.008));
      });
      k.f({ p: r.L }, () => k.box([0.1, 0.04, 0.1], pal.skin, { p: [0, 0.05, 0] }, 0.015));
      break;
    case "drafter":
      k.f({ p: r.L }, () => {
        k.box([0.42, 0.54, 0.02], P, { p: [0, 0.08, 0], r: [-0.25, 0, 0] }, 0.01);
        [0.28, 0.2, 0.12, 0.04, -0.04].forEach((y, n) => k.box([0.3 - (n % 2) * 0.08, 0.02, 0.02], D, { p: [-0.02, y, 0.04 + y * -0.1], r: [-0.25, 0, 0] }, 0.006));
      });
      k.f({ p: r.R, m: { t: 3, a: 0.28 } }, () => {
        k.rod([0, 0, 0], [0.1, 0.34, -0.02], 0.022, D);
        k.sph(0.024, A, { ...GL, p: [0, -0.01, 0] });
      });
      break;
    default:
      k.f({ p: r.R, m: { t: 2, a: 0.14 } }, () => {
        k.tor(0.14, 0.03, D, { p: [0, 0.3, 0] });
        k.cyl(0.125, 0.125, 0.012, A2, { ...GL, p: [0, 0.3, 0], r: [PI / 2, 0, 0] }, 24);
        k.rod([0, 0.16, 0], [0, 0.0, 0], 0.025, D);
        k.rod([0.02, 0.38, 0.02], [0.07, 0.34, 0.02], 0.01, P, "glow");
      });
      k.f({ p: r.L, m: { t: 3, a: 0.16 } }, () => {
        k.box([0.44, 0.58, 0.035], pal.alt, { p: [0, 0.12, 0] }, 0.02);
        k.box([0.36, 0.48, 0.02], P, { p: [0, 0.12, 0.022] }, 0.01);
        k.box([0.16, 0.06, 0.03], D, { p: [0, 0.4, 0.03] }, 0.015);
        [0.26, 0.14, 0.02].forEach((y) => {
          k.box([0.05, 0.05, 0.02], A, { ...GL, p: [-0.12, y, 0.04] }, 0.015);
          k.box([0.16, 0.025, 0.02], D, { p: [0.05, y, 0.034] }, 0.008);
        });
      });
  }
}

function arms(c: Ctx, o: { sx: number; sy: number; col: string; th: number; robot?: boolean }) {
  const { k, r, pal } = c;
  for (const side of [-1, 1]) {
    const t = side < 0 ? r.L : r.R;
    const eh = (side < 0 ? r.eL : r.eR) ?? [side * 0.1, -0.14, -0.04];
    const s: V3 = [side * o.sx, o.sy, 0];
    const el: V3 = [(s[0] + t[0]) / 2 + eh[0], (s[1] + t[1]) / 2 + eh[1], (s[2] + t[2]) / 2 + eh[2]];
    if (o.robot) {
      k.rod(s, el, o.th * 0.6, o.col);
      k.sph(o.th * 1.15, pal.dark, { p: el });
      k.rod(el, t, o.th * 0.6, o.col);
      k.box([o.th * 2.4, o.th * 2, o.th * 2], pal.dark, { p: t }, o.th * 0.6);
    } else {
      k.limb(s, el, o.th, o.col);
      k.limb(el, t, o.th * 0.92, o.col);
      k.sph(o.th * 1.25, pal.skin, { p: t });
    }
    k.sph(o.th * 1.3, o.col, { p: s });
  }
}

function headset(c: Ctx, h: HeadInfo) {
  const { k, pal } = c;
  for (const s of [-1, 1]) k.box([0.1, 0.24, 0.22], pal.dark, { p: [s * (h.hw + 0.04), h.mid, 0] }, 0.045);
  k.rod([h.hw + 0.06, h.mid - 0.08, 0.06], [h.hw * 0.45, h.mid - 0.3, h.front + 0.04], 0.014, pal.dark);
  k.sph(0.035, pal.accent2, { ...GL, p: [h.hw * 0.45, h.mid - 0.3, h.front + 0.04] });
}

type BodyKind = "apron" | "overall" | "coat" | "suit" | "plain";
type Humanoid = { head: HeadFn; body: BodyKind };

function humanoid(c: Ctx, h: Humanoid) {
  const { k, r, pal } = c;
  const t = trimOf(c);
  const NECK = 1.98;
  const coat = h.body === "coat";
  for (const s of [-1, 1]) {
    k.limb([s * 0.19, 1.0, 0], [s * 0.21, 0.14, 0], coat ? 0.1 : 0.11, pal.alt);
    k.box([0.26, 0.14, 0.4], pal.dark, { p: [s * 0.21, 0.07, 0.07] }, 0.06);
  }
  k.f({ p: [0, 1.05, 0], r: [r.fwd, 0, r.lean] }, () =>
    k.f({ p: [0, -1.05, 0] }, () => {
      k.box([0.7, 0.34, 0.44], pal.alt, { p: [0, 1.12, 0] }, 0.12);
      k.box([0.78, 0.9, 0.48], pal.main, { p: [0, 1.5, 0] }, 0.2);
      k.tor(0.2, 0.035, t, { p: [0, 1.95, 0], r: [PI / 2, 0, 0] });
      if (h.body === "apron") {
        k.box([0.56, 0.72, 0.04], pal.alt, { p: [0, 1.36, 0.25] }, 0.015);
        k.box([0.3, 0.2, 0.04], pal.alt, { p: [0, 1.8, 0.25] }, 0.015);
        k.box([0.14, 0.075, 0.02], t, { ...GL, p: [0.14, 1.62, 0.28] }, 0.01);
      } else if (h.body === "overall") {
        for (const s of [-1, 1]) k.box([0.1, 0.86, 0.04], pal.alt, { p: [s * 0.2, 1.52, 0.25] }, 0.015);
        k.box([0.34, 0.2, 0.04], pal.alt, { p: [0, 1.3, 0.25] }, 0.015);
        k.box([0.12, 0.05, 0.02], t, { ...GL, p: [0, 1.32, 0.275] }, 0.01);
      } else if (h.body === "coat") {
        k.box([0.84, 0.5, 0.52], pal.main, { p: [0, 0.9, 0] }, 0.18);
        k.box([0.07, 0.8, 0.02], t, { ...GL, p: [0, 1.4, 0.245] }, 0.01);
      } else if (h.body === "suit") {
        for (const s of [-1, 1]) k.box([0.22, 0.1, 0.34], pal.alt, { p: [s * 0.42, 1.92, 0], r: [0, 0, s * -0.2] }, 0.04);
        k.box([0.06, 0.7, 0.02], t, { ...GL, p: [0, 1.48, 0.245] }, 0.01);
      } else {
        k.cyl(0.05, 0.05, 0.025, t, { ...GL, p: [0.2, 1.72, 0.245], r: [PI / 2, 0, 0] }, 12);
      }
      k.cyl(0.11, 0.13, 0.18, pal.dark, { p: [0, 1.96, 0] });
      arms(c, { sx: 0.46, sy: 1.78, col: pal.main, th: 0.1 });
      prop(c);
      k.f({ p: [0, NECK, 0], r: [0, 0, r.tilt], m: r.hm }, () => {
        const info = h.head(c);
        if (r.kind === "manager") headset(c, info);
      });
    }),
  );
}

const screenHead: HeadFn = (c) => {
  const { k, r, pal } = c;
  const w = 0.9;
  const hh = 0.66;
  const d = 0.32;
  const cy = hh / 2 + 0.08;
  k.box([w, hh, d], pal.main, { p: [0, cy, 0] }, 0.14);
  k.box([w - 0.12, hh - 0.12, 0.04], pal.dark, { p: [0, cy, d / 2 - 0.005] }, 0.06);
  face(k, r.expr, { p: [0, cy, d / 2 + 0.02], w: w - 0.2, col: faceCol(c), blink: r.blink });
  k.box([0.08, 0.03, 0.02], trimOf(c), { ...GL, p: [0.3, cy - hh / 2 + 0.035, d / 2 + 0.02] }, 0.01);
  return { hw: w / 2, mid: cy, front: d / 2 };
};

const CUPS = ["espresso", "takeaway", "tumbler", "takeaway", "latte", "mug", "espresso", "latte", "mug", "tumbler"] as const;

const cupHead: HeadFn = (c) => {
  const { k, r, pal, i } = c;
  const kind = CUPS[i];
  const tint = trimOf(c);
  const fcol = faceCol(c);
  const band = (y: number, z: number, w: number, hgt: number) => {
    k.box([w, hgt, 0.05], pal.dark, { p: [0, y, z] }, 0.05);
    face(k, r.expr, { p: [0, y, z + 0.03], w: w * 0.78, col: fcol, blink: r.blink });
  };
  if (kind === "espresso") {
    k.cyl(0.58, 0.58, 0.05, pal.paper, { p: [0, 0.03, 0] });
    k.cyl(0.48, 0.34, 0.54, pal.main, { p: [0, 0.32, 0] });
    k.cyl(0.46, 0.46, 0.02, pal.dark, { p: [0, 0.59, 0] });
    k.tor(0.13, 0.04, pal.main, { p: [0.47, 0.34, 0], r: [0, 0, -PI / 2] }, PI);
    k.cyl(0.49, 0.49, 0.06, tint, { p: [0, 0.5, 0] });
    band(0.28, 0.4, 0.66, 0.34);
    return { hw: 0.48, mid: 0.32, front: 0.4 };
  }
  if (kind === "takeaway") {
    k.cyl(0.43, 0.33, 0.78, pal.main, { p: [0, 0.42, 0] });
    k.cyl(0.4, 0.37, 0.34, tint, { p: [0, 0.42, 0] });
    k.cyl(0.47, 0.47, 0.07, pal.dark, { p: [0, 0.84, 0] });
    k.cyl(0.32, 0.45, 0.1, pal.dark, { p: [0, 0.92, 0] });
    band(0.44, 0.385, 0.6, 0.3);
    return { hw: 0.42, mid: 0.45, front: 0.38 };
  }
  if (kind === "tumbler") {
    k.cyl(0.38, 0.32, 0.82, pal.main, { p: [0, 0.43, 0] });
    k.cyl(0.4, 0.4, 0.07, pal.dark, { p: [0, 0.86, 0] });
    k.rod([0.08, 0.88, 0], [0.18, 1.2, 0], 0.025, tint);
    k.cyl(0.39, 0.39, 0.05, tint, { p: [0, 0.12, 0] });
    band(0.5, 0.36, 0.56, 0.3);
    return { hw: 0.4, mid: 0.45, front: 0.36 };
  }
  if (kind === "latte") {
    k.cyl(0.35, 0.3, 0.3, "#7a5640", { p: [0, 0.2, 0] });
    k.cyl(0.36, 0.35, 0.3, "#d8b890", { p: [0, 0.5, 0] });
    k.cyl(0.37, 0.36, 0.22, pal.paper, { p: [0, 0.76, 0] });
    band(0.44, 0.35, 0.52, 0.32);
    return { hw: 0.37, mid: 0.45, front: 0.35 };
  }
  k.cyl(0.4, 0.4, 0.64, pal.main, { p: [0, 0.34, 0] });
  k.cyl(0.38, 0.38, 0.02, pal.dark, { p: [0, 0.67, 0] });
  k.tor(0.15, 0.045, pal.main, { p: [0.42, 0.34, 0], r: [0, 0, -PI / 2] }, PI);
  k.cyl(0.41, 0.41, 0.07, tint, { p: [0, 0.1, 0] });
  band(0.36, 0.4, 0.58, 0.3);
  return { hw: 0.4, mid: 0.34, front: 0.4 };
};

function promptFace(c: Ctx, p: V3, w: number) {
  const { k, r } = c;
  const col = faceCol(c);
  k.f({ p, s: w }, () => {
    const chev = (x: number) => {
      k.rod([x - 0.06, 0.11, 0], [x + 0.06, 0, 0], 0.022, col, "glow");
      k.rod([x + 0.06, 0, 0], [x - 0.06, -0.11, 0], 0.022, col, "glow");
    };
    const cursor = (x: number, wd: number) => k.f({ p: [x, -0.1, 0], m: { t: 9 } }, () => k.box([wd, 0.04, 0.02], col, GL, 0.015));
    switch (r.expr) {
      case "focus":
        chev(-0.34);
        chev(-0.2);
        cursor(0.04, 0.2);
        break;
      case "happy":
        chev(-0.3);
        cursor(-0.06, 0.16);
        k.tor(0.09, 0.018, col, { ...GL, p: [0.28, 0.0, 0], r: [0, 0, PI] }, PI);
        break;
      case "curious":
        chev(-0.3);
        k.tor(0.06, 0.018, col, { ...GL, p: [0.0, 0.05, 0] }, PI * 1.5);
        k.sph(0.02, col, { ...GL, p: [0.0, -0.1, 0] });
        break;
      case "sleepy":
        chev(-0.3);
        [0, 0.12, 0.24].forEach((x) => k.sph(0.022, col, { ...GL, p: [x - 0.08, -0.1, 0] }));
        break;
      case "alert":
        chev(-0.3);
        k.box([0.035, 0.18, 0.02], col, { ...GL, p: [0.0, 0.04, 0] }, 0.015);
        k.sph(0.025, col, { ...GL, p: [0.0, -0.12, 0] });
        break;
      case "smug":
      case "proud":
        chev(-0.3);
        cursor(-0.06, 0.16);
        k.rod([0.14, 0.05, 0], [0.34, 0.1, 0], 0.016, col, "glow");
        break;
      case "wink":
        chev(-0.3);
        cursor(-0.04, 0.22);
        k.sph(0.025, col, { ...GL, p: [0.3, 0.08, 0] });
        break;
      default:
        chev(-0.3);
        cursor(-0.04, 0.3);
    }
  });
}

const terminalHead: HeadFn = (c) => {
  const { k, pal } = c;
  const cy = 0.5;
  k.box([0.92, 0.76, 0.34], pal.main, { p: [0, cy, 0] }, 0.08);
  k.box([0.62, 0.56, 0.4], pal.alt, { p: [0, cy + 0.02, -0.3] }, 0.08);
  k.box([0.74, 0.58, 0.04], pal.dark, { p: [0, cy + 0.04, 0.16] }, 0.05);
  promptFace(c, [0, cy + 0.06, 0.195], 0.68);
  k.cyl(0.032, 0.032, 0.02, trimOf(c), { ...GL, p: [0.34, cy - 0.3, 0.17], r: [PI / 2, 0, 0] }, 12);
  for (const x of [-0.12, -0.04, 0.04]) k.box([0.05, 0.012, 0.02], pal.alt, { p: [x - 0.26, cy - 0.32, 0.175] }, 0.005);
  return { hw: 0.46, mid: cy, front: 0.17 };
};

const tabletHead: HeadFn = (c) => {
  const { k, r, pal, i } = c;
  const cy = 0.5;
  k.box([0.8, 0.84, 0.1], pal.main, { p: [0, cy, 0] }, 0.07);
  k.box([0.7, 0.74, 0.03], pal.dark, { p: [0, cy, 0.05] }, 0.04);
  glyph(k, r.kind, pal.accent2, [0, cy + 0.26, 0.075], 1.2);
  face(k, r.expr, { p: [0, cy - 0.1, 0.075], w: 0.62, col: faceCol(c), blink: r.blink });
  k.cyl(0.015, 0.015, 0.02, pal.alt, { p: [0, cy + 0.39, 0.07], r: [PI / 2, 0, 0] }, 8);
  k.box([0.2, 0.025, 0.02], trimOf(c), { ...GL, p: [0, cy - 0.34, 0.07] }, 0.01);
  void i;
  return { hw: 0.4, mid: cy, front: 0.05 };
};

const PRISMS = [
  { n: 6, rt: 0.46, rb: 0.46, h: 0.7 },
  { n: 4, rt: 0.36, rb: 0.56, h: 0.68 },
  { n: 0, rt: 0.64, rb: 0.9, h: 0.92 },
  { n: 6, rt: 0.56, rb: 0.38, h: 0.68 },
  { n: 5, rt: 0.5, rb: 0.5, h: 0.72 },
  { n: 8, rt: 0.46, rb: 0.46, h: 0.62 },
  { n: 3, rt: 0.62, rb: 0.62, h: 0.7 },
  { n: 0, rt: 0.9, rb: 0.88, h: 0.58 },
  { n: 6, rt: 0.4, rb: 0.52, h: 0.82 },
  { n: 5, rt: 0.54, rb: 0.4, h: 0.7 },
];

const prismHead: HeadFn = (c) => {
  const { k, r, pal, i } = c;
  const s = PRISMS[i];
  const cy = s.h / 2 + 0.08;
  let front = 0;
  k.f({ r: [0, i % 2 ? -0.42 : 0.42, 0] }, () => {
    if (s.n === 0) {
      k.box([s.rt, s.h, 0.5], pal.main, { p: [0, cy, 0] }, 0.04);
      front = 0.25;
    } else {
      k.prism(s.n, s.rt, s.rb, s.h, pal.main, { p: [0, cy, 0] });
      front = ((s.rt + s.rb) / 2) * Math.cos(PI / s.n);
    }
    const hw = s.n === 0 ? s.rt / 2 : Math.max(s.rt, s.rb) * (s.n === 3 ? 0.9 : 1);
    k.box([Math.min(0.72, hw * 1.45), 0.24, 0.05], pal.dark, { p: [0, cy + 0.02, front + 0.005] }, 0.05);
    lineFace(k, r.expr, { p: [0, cy + 0.02, front + 0.04], w: Math.min(0.5, hw), col: faceCol(c), blink: r.blink });
  });
  const hw2 = s.n === 0 ? s.rt / 2 : Math.max(s.rt, s.rb) * (s.n === 3 ? 0.9 : 1);
  return { hw: Math.min(hw2, 0.5), mid: cy, front };
};

function holoBadge(c: Ctx, p: V3) {
  const { k, r, pal } = c;
  k.f({ p, m: { t: 5, a: 0.04 } }, () => {
    k.tor(0.2, 0.014, pal.accent2, GL);
    k.cyl(0.19, 0.19, 0.01, pal.dark, { p: [0, 0, -0.01], r: [PI / 2, 0, 0] }, 24);
    glyph(k, r.kind, pal.accent2, [0, 0, 0.01], 0.8);
  });
}

const helmetHead: HeadFn = (c) => {
  const { k, r, pal } = c;
  const cy = 0.4;
  k.prism(8, 0.4, 0.5, 0.64, pal.main, { p: [0, cy, 0] });
  k.box([0.34, 0.12, 0.5], pal.alt, { p: [0, cy + 0.36, -0.02], r: [0.1, 0, 0] }, 0.05);
  k.box([0.72, 0.28, 0.1], pal.dark, { p: [0, cy + 0.02, 0.43] }, 0.07);
  visorFace(k, r.expr, { p: [0, cy + 0.02, 0.485], w: 0.62, col: faceCol(c), blink: r.blink });
  k.box([0.14, 0.03, 0.02], trimOf(c), { ...GL, p: [0, cy - 0.2, 0.46] }, 0.01);
  holoBadge(c, c.i % AGENT_COLS === 4 ? [0, cy + 0.72, 0.05] : [0.7, cy + 0.36, 0.05]);
  return { hw: 0.5, mid: cy, front: 0.45 };
};

const MIXED: HeadFn[] = [screenHead, prismHead, helmetHead, prismHead, tabletHead, terminalHead, cupHead, screenHead, terminalHead, helmetHead];
const mixedHead: HeadFn = (c) => MIXED[c.i](c);

function applianceLegs(c: Ctx, hgt = 0.42) {
  const { k, pal } = c;
  for (const s of [-1, 1]) {
    k.cyl(0.07, 0.07, hgt, pal.dark, { p: [s * 0.22, hgt / 2, 0] }, 12);
    k.box([0.26, 0.1, 0.36], pal.dark, { p: [s * 0.22, 0.05, 0.05] }, 0.04);
  }
}

function screenPanel(c: Ctx, p: V3, w: number, hgt: number, fw: number, fy = 0) {
  const { k, r, pal } = c;
  k.box([w, hgt, 0.05], pal.dark, { p }, 0.05);
  face(k, r.expr, { p: [p[0], p[1] + fy, p[2] + 0.03], w: fw, col: faceCol(c), blink: r.blink });
}

type Shoulder = { sx: number; sy: number };

function applianceBody(c: Ctx): Shoulder {
  const { k, pal, r } = c;
  const t = trimOf(c);
  const steel = pal.main;
  const wood = pal.alt;
  switch (r.kind) {
    case "manager":
      k.box([1.1, 0.78, 0.62], steel, { p: [0, 0.81, 0] }, 0.08);
      k.box([1.1, 0.78, 0.62], wood, { p: [0, 1.58, 0] }, 0.08);
      k.box([1.14, 0.1, 0.66], pal.dark, { p: [0, 2.0, 0] }, 0.04);
      [-0.28, 0.28].forEach((x) => k.cyl(0.11, 0.08, 0.14, pal.paper, { p: [x, 2.12, 0] }, 14));
      screenPanel(c, [0, 1.62, 0.33], 0.66, 0.46, 0.5);
      for (const x of [-0.18, 0.18]) {
        k.box([0.2, 0.2, 0.22], pal.dark, { p: [x, 1.05, 0.34] }, 0.04);
        k.rod([x, 1.0, 0.45], [x, 0.9, 0.7], 0.035, pal.dark);
      }
      [-0.42, 0.42].forEach((x) => {
        k.cyl(0.1, 0.1, 0.04, pal.dark, { p: [x, 1.18, 0.33], r: [PI / 2, 0, 0] }, 16);
        k.cyl(0.075, 0.075, 0.02, pal.accent2, { ...GL, p: [x, 1.18, 0.355], r: [PI / 2, 0, 0] }, 16);
      });
      k.box([0.9, 0.05, 0.4], pal.dark, { p: [0, 0.5, 0.34] }, 0.02);
      k.box([0.7, 0.04, 0.02], t, { ...GL, p: [0, 0.96, 0.32] }, 0.01);
      applianceLegs(c);
      return { sx: 0.6, sy: 1.5 };
    case "scout1":
      k.cyl(0.38, 0.5, 0.8, steel, { p: [0, 0.82, 0] });
      k.cyl(0.14, 0.38, 0.18, steel, { p: [0, 1.3, 0] });
      k.sph(0.07, pal.dark, { p: [0, 1.44, 0] });
      k.rod([-0.38, 1.0, 0], [-0.7, 1.4, 0], 0.06, steel);
      k.tor(0.3, 0.05, pal.dark, { p: [0.42, 0.95, 0], r: [0, 0, -PI / 2] }, PI);
      k.cyl(0.5, 0.5, 0.05, t, { p: [0, 0.5, 0] });
      screenPanel(c, [0, 0.86, 0.45], 0.62, 0.4, 0.46);
      applianceLegs(c);
      return { sx: 0.5, sy: 1.0 };
    case "scout2":
      k.box([0.74, 0.52, 0.56], pal.dark, { p: [0, 0.68, 0] }, 0.08);
      k.cyl(0.42, 0.26, 0.56, pal.accent2, { p: [0, 1.22, 0] });
      k.cyl(0.4, 0.4, 0.04, pal.dark, { p: [0, 1.52, 0] });
      k.f({ p: [0, 1.58, 0], m: { t: 8, a: 2.2 } }, () => {
        k.rod([0, 0, 0], [0.42, 0, 0], 0.03, steel);
        k.sph(0.06, t, { p: [0.45, 0, 0] });
      });
      screenPanel(c, [0, 0.68, 0.29], 0.52, 0.34, 0.4);
      applianceLegs(c);
      return { sx: 0.4, sy: 0.95 };
    case "scout3":
      k.prism(8, 0.3, 0.46, 0.52, steel, { p: [0, 0.68, 0] });
      k.prism(8, 0.46, 0.3, 0.52, wood, { p: [0, 1.2, 0] });
      k.cyl(0, 0.2, 0.22, pal.dark, { p: [0, 1.57, 0] }, 8);
      k.tor(0.22, 0.045, pal.dark, { p: [0.48, 1.15, 0], r: [0, 0, -PI / 2] }, PI);
      screenPanel(c, [0, 0.68, 0.43], 0.5, 0.34, 0.4);
      applianceLegs(c);
      return { sx: 0.42, sy: 1.0 };
    case "menu":
      k.box([1.0, 1.55, 0.14], wood, { p: [0, 1.2, 0] }, 0.05);
      k.box([0.86, 1.4, 0.05], "#2c3338", { p: [0, 1.2, 0.08] }, 0.03);
      face(k, r.expr, { p: [0, 1.72, 0.11], w: 0.56, col: pal.paper, blink: r.blink });
      [1.28, 1.12, 0.96].forEach((y, n) => k.box([0.5 - n * 0.06, 0.03, 0.02], pal.paper, { p: [-0.04, y, 0.11] }, 0.01));
      k.cyl(0.08, 0.06, 0.1, t, { ...GL, p: [0.28, 1.0, 0.11], r: [PI / 2, 0, 0] }, 10);
      applianceLegs(c);
      return { sx: 0.5, sy: 1.5 };
    case "analyst":
      k.box([0.92, 1.2, 0.54], steel, { p: [0, 1.02, 0] }, 0.08);
      k.cyl(0.36, 0.08, 0.34, pal.paper, { p: [0, 1.8, 0] });
      k.cyl(0.4, 0.4, 0.04, pal.dark, { p: [0, 1.99, 0] });
      k.box([0.72, 0.84, 0.05], pal.dark, { p: [0, 1.04, 0.29] }, 0.05);
      face(k, r.expr, { p: [0, 1.28, 0.325], w: 0.48, col: faceCol(c), blink: r.blink });
      [0.1, 0.18, 0.12, 0.26].forEach((h, n) => k.box([0.08, h, 0.02], n === 3 ? pal.accent2 : pal.accent, { ...GL, p: [-0.2 + n * 0.14, 0.7 + h / 2, 0.325] }, 0.01));
      applianceLegs(c);
      return { sx: 0.47, sy: 1.3 };
    case "pricer":
      k.box([1.08, 0.6, 0.64], steel, { p: [0, 0.74, 0] }, 0.08);
      k.box([0.92, 0.09, 0.52], pal.dark, { p: [0, 1.1, 0.04], r: [-0.3, 0, 0] }, 0.03);
      [-0.28, -0.1, 0.08].forEach((x) => [0, 1].forEach((row) => k.box([0.12, 0.05, 0.1], pal.paper, { p: [x, 1.14 + row * 0.06, 0.06 - row * 0.14], r: [-0.3, 0, 0] }, 0.02)));
      k.rod([0, 1.1, -0.15], [0, 1.4, -0.15], 0.05, pal.dark);
      k.box([0.74, 0.56, 0.1], pal.dark, { p: [0, 1.72, -0.12], r: [-0.12, 0, 0] }, 0.06);
      face(k, r.expr, { p: [0, 1.72, -0.06], w: 0.52, col: faceCol(c), blink: r.blink });
      k.box([0.6, 0.04, 0.02], t, { ...GL, p: [0, 0.6, 0.33] }, 0.01);
      k.sph(0.07, pal.accent2, { ...GL, p: [0.4, 2.05, -0.12] });
      applianceLegs(c);
      return { sx: 0.52, sy: 1.0 };
    case "forecaster":
      for (const s of [-1, 1]) k.rod([s * 0.4, 0.42, 0], [s * 0.4, 2.1, 0], 0.035, wood);
      k.cyl(0.3, 0.3, 0.45, pal.paper, { p: [0, 1.88, 0] });
      k.cyl(0.3, 0.3, 0.2, pal.accent2, { p: [0, 1.8, 0] });
      k.cyl(0.26, 0.26, 0.56, pal.main, { p: [0, 1.3, 0] });
      k.cyl(0.22, 0.34, 0.5, pal.paper, { p: [0, 0.72, 0] });
      k.cyl(0.22, 0.22, 0.2, "#6a4a38", { p: [0, 0.6, 0] });
      [0, 1].forEach((n) => k.f({ p: [0, 1.58 - n * 0.02, 0], m: { t: 5, a: 0.03, ph: n * 2.5 } }, () => k.sph(0.035, pal.accent2, { ...GL, p: [0, -0.1 - n * 0.3, 0.0] })));
      screenPanel(c, [0, 1.3, 0.25], 0.38, 0.34, 0.34);
      return { sx: 0.33, sy: 1.2 };
    case "drafter":
      k.box([1.0, 0.7, 0.62], steel, { p: [0, 0.8, 0] }, 0.08);
      k.box([0.74, 0.06, 0.12], pal.dark, { p: [0, 1.17, 0.12] }, 0.025);
      k.cyl(0.22, 0.22, 0.5, pal.paper, { p: [0, 1.3, -0.34], r: [0, 0, PI / 2] }, 20);
      k.f({ p: [0, 1.17, 0.12], m: { t: 2, a: 0.04 } }, () => {
        k.box([0.52, 0.66, 0.02], pal.paper, { p: [0, 0.34, 0] }, 0.01);
        [0.5, 0.4, 0.3, 0.2].forEach((y, n) => k.box([0.34 - (n % 2) * 0.1, 0.025, 0.02], pal.dark, { p: [-0.04, y, 0.014] }, 0.008));
        k.box([0.12, 0.04, 0.02], t, { ...GL, p: [0.14, 0.6, 0.014] }, 0.01);
      });
      screenPanel(c, [0, 0.82, 0.33], 0.6, 0.38, 0.44);
      applianceLegs(c);
      return { sx: 0.5, sy: 1.0 };
    default:
      k.box([1.04, 0.2, 0.72], wood, { p: [0, 0.52, 0] }, 0.05);
      k.box([0.5, 0.9, 0.42], steel, { p: [0, 1.1, 0] }, 0.08);
      screenPanel(c, [0, 1.0, 0.23], 0.4, 0.36, 0.3);
      k.box([0.74, 0.46, 0.42], steel, { p: [0, 1.78, 0] }, 0.08);
      k.cyl(0.19, 0.19, 0.04, pal.dark, { p: [0, 1.78, 0.22], r: [PI / 2, 0, 0] }, 24);
      k.cyl(0.15, 0.15, 0.02, pal.paper, { p: [0, 1.78, 0.24], r: [PI / 2, 0, 0] }, 24);
      k.f({ p: [0, 1.78, 0.26], m: { t: 2, a: 0.7 } }, () => k.rod([0, 0, 0], [0, 0.13, 0], 0.016, pal.accent2, "glow"));
      k.cyl(0.46, 0.46, 0.05, pal.paper, { p: [0, 2.06, 0] });
      applianceLegs(c, 0.36);
      return { sx: 0.4, sy: 1.1 };
  }
}

function appliance(c: Ctx) {
  const { k, r, pal } = c;
  const body = () => {
    const sh = applianceBody(c);
    arms(c, { sx: sh.sx, sy: sh.sy, col: pal.alt, th: 0.07 });
    prop(c);
  };
  if (r.kind === "forecaster") k.f({ m: { t: 2, a: 0.05 } }, body);
  else body();
}

function mascot(c: Ctx) {
  const { k, r, pal, i } = c;
  const t = trimOf(c);
  const sx = 0.5;
  for (const s of [-1, 1]) {
    k.limb([s * 0.15, 0.5, 0], [s * 0.17, 0.12, 0], 0.06, pal.dark);
    k.box([0.24, 0.12, 0.34], pal.dark, { p: [s * 0.17, 0.06, 0.06] }, 0.05);
  }
  k.f({ p: [0, 0.5, 0], r: [r.fwd, 0, r.lean] }, () =>
    k.f({ p: [0, -0.5, 0] }, () => {
      k.cyl(0.54, 0.38, 1.24, pal.main, { p: [0, 1.12, 0] });
      k.cyl(0.5, 0.42, 0.44, pal.accent2, { p: [0, 0.82, 0] });
      k.box([0.46, 0.4, 0.04], pal.alt, { p: [0, 0.8, 0.49] }, 0.03);
      k.box([0.15, 0.08, 0.02], t, { ...GL, p: [0.12, 0.95, 0.52] }, 0.01);
      k.cyl(0.56, 0.52, 0.1, t, { p: [0, 1.74, 0] });
      k.cyl(0.36, 0.55, 0.14, pal.dark, { p: [0, 1.84, 0] });
      k.cyl(0.36, 0.36, 0.05, pal.dark, { p: [0, 1.93, 0] });
      k.box([0.12, 0.04, 0.12], pal.dark, { p: [0.22, 1.96, 0] }, 0.015);
      k.box([0.74, 0.5, 0.04], pal.paper, { p: [0, 1.36, 0.5] }, 0.05);
      face(k, r.expr, { p: [0, 1.38, 0.53], w: 0.66, col: "#2b2622", blink: r.blink });
      [-1, 1].forEach((s) => k.cyl(0.07, 0.07, 0.02, "#f0a99a", { p: [s * 0.3, 1.26, 0.525], r: [PI / 2, 0, 0] }, 12));
      arms(c, { sx, sy: 1.25, col: pal.dark, th: 0.055 });
      prop(c);
      if (r.kind === "manager") {
        for (const s of [-1, 1]) k.box([0.1, 0.24, 0.2], pal.alt, { p: [s * 0.56, 1.36, 0] }, 0.045);
        k.rod([0.58, 1.3, 0.06], [0.3, 1.0, 0.44], 0.014, pal.alt);
        k.sph(0.035, pal.accent2, { ...GL, p: [0.3, 1.0, 0.44] });
      }
    }),
  );
  void i;
}

function robot(c: Ctx) {
  const { k, r, pal, i } = c;
  const rover = r.kind === "scout1" || r.kind === "scout2" || r.kind === "scout3" || r.kind === "menu" || r.kind === "forecaster";
  const tall = r.kind === "manager";
  const t = trimOf(c);
  const headY = rover ? 1.5 : tall ? 1.92 : 1.78;
  if (rover) {
    k.box([1.0, 0.34, 0.7], pal.main, { p: [0, 0.4, 0] }, 0.12);
    k.box([0.8, 0.05, 0.02], t, { ...GL, p: [0, 0.42, 0.36] }, 0.02);
    for (const s of [-1, 1]) {
      k.cyl(0.19, 0.19, 0.12, pal.dark, { p: [s * 0.4, 0.2, 0.26], r: [PI / 2, 0, 0] }, 20);
      k.cyl(0.07, 0.07, 0.13, pal.alt, { p: [s * 0.4, 0.2, 0.26], r: [PI / 2, 0, 0] }, 12);
    }
    k.box([0.68, 0.05, 0.3], pal.alt, { p: [0, 0.62, 0.44] }, 0.02);
    k.box([0.68, 0.05, 0.02], pal.alt, { p: [0, 0.67, 0.58] }, 0.01);
    k.cyl(0.09, 0.11, headY - 0.7, pal.dark, { p: [0, 0.6 + (headY - 0.7) / 2, 0] }, 14);
  } else {
    k.cyl(0.46, 0.5, 0.2, pal.dark, { p: [0, 0.1, 0] });
    k.tor(0.46, 0.02, t, { ...GL, p: [0, 0.2, 0], r: [PI / 2, 0, 0] });
    k.box([0.52, headY - 0.5, 0.42], pal.main, { p: [0, 0.2 + (headY - 0.5) / 2 + 0.1, 0] }, 0.14);
    k.box([0.2, 0.06, 0.02], t, { ...GL, p: [0, 0.8, 0.22] }, 0.02);
  }
  const hd = rover ? 0.62 : 0.56;
  k.f({ p: [0, headY, 0], r: [0, r.yaw * 0.5, 0] }, () => {
    k.box([0.9, hd, 0.4], pal.main, { p: [0, 0.2, 0] }, 0.14);
    k.box([0.78, hd - 0.1, 0.04], pal.dark, { p: [0, 0.2, 0.2] }, 0.06);
    face(k, r.expr, { p: [0, 0.2, 0.225], w: 0.64, col: faceCol(c), blink: r.blink });
    k.rod([0.3, 0.2 + hd / 2, 0], [0.34, 0.2 + hd / 2 + 0.2, 0], 0.016, pal.dark);
    k.sph(0.04, i % 2 ? pal.accent : pal.accent2, { ...GL, p: [0.34, 0.2 + hd / 2 + 0.22, 0] });
    if (r.kind === "forecaster") {
      k.f({ p: [-0.3, 0.2 + hd / 2 + 0.06, 0], r: [-0.5, 0, 0.3], m: { t: 2, a: 0.25 } }, () => k.cyl(0.0, 0.2, 0.08, pal.paper, undefined, 16));
    }
    if (r.kind === "manager") headset(c, { hw: 0.45, mid: 0.2, front: 0.2 });
  });
  arms(c, { sx: 0.28, sy: rover ? 1.28 : headY - 0.22, col: pal.alt, th: 0.06, robot: true });
  prop(c);
}

export type AgentStyle = {
  n: number;
  name: string;
  pitch: string;
  bg: string;
  ink: string;
  pal: Pal;
  hs?: number[];
  build: (c: Ctx) => void;
};

const CALM = ["#ffc66b", "#7fc8ff", "#9be3b4", "#ff8f9c"];

const DARK_BG = "linear-gradient(160deg, #2c3038, #14161b)";
const LIGHT_INK = "#e8ecf2";
const DARK_INK = "#1b2430";

export const AGENT_STYLES: AgentStyle[] = [
  {
    n: 1,
    name: "Screen-Face Baristas",
    pitch: "Each head is a flat monitor with a glowing face: dots, a line, a smile, its own mood.",
    bg: DARK_BG,
    ink: LIGHT_INK,
    pal: { main: "#d8dce2", alt: "#3b4452", dark: "#12161c", paper: "#f4f1ea", accent: "#7fe8d4", accent2: "#ffc66b", trim: CALM, skin: "#e9e4da" },
    build: (c) => humanoid(c, { head: screenHead, body: "apron" }),
  },
  {
    n: 2,
    name: "Appliance Crew",
    pitch: "The body is a cafe machine: espresso, kettle, grinder, register, scale, cold-brew tower.",
    bg: "linear-gradient(160deg, #e4ded2, #bdb5a6)",
    ink: DARK_INK,
    pal: { main: "#c7cbd0", alt: "#9a7b5c", dark: "#2f2b28", paper: "#f3efe6", accent: "#ffb15c", accent2: "#5fc3d6", trim: ["#e0884a", "#4fa3b8", "#7fa86a", "#c4647a"], skin: "#d9d3c6" },
    hs: [1, 1.25, 1.22, 1.22, 1.0, 1.0, 1.1, 1.0, 1.08, 1.0],
    build: appliance,
  },
  {
    n: 3,
    name: "Cup Heads",
    pitch: "Heads are cups: espresso, takeaway, tumbler, latte glass, mug, each with a screen band.",
    bg: "linear-gradient(160deg, #46566a, #232c38)",
    ink: LIGHT_INK,
    pal: { main: "#f1ece2", alt: "#34455a", dark: "#1a2028", paper: "#fbf8f1", accent: "#8fd8ff", accent2: "#ffc66b", trim: ["#d9825c", "#6fb7d6", "#8cc09a", "#c98aa0"], skin: "#f1ece2" },
    build: (c) => humanoid(c, { head: cupHead, body: "apron" }),
  },
  {
    n: 4,
    name: "Terminal People",
    pitch: "A boxy CRT head. The face is a prompt, a blinking cursor, and a status light.",
    bg: "linear-gradient(160deg, #1a201c, #0b0e0c)",
    ink: "#cfe8d8",
    pal: { main: "#d3cdbd", alt: "#3d4440", dark: "#0d110f", paper: "#e6e2d4", accent: "#78f0a8", accent2: "#ffd27a", trim: ["#ffd27a", "#78f0a8", "#7fd0ff", "#ff9e8a"], skin: "#cfc9ba" },
    build: (c) => humanoid(c, { head: terminalHead, body: "overall" }),
  },
  {
    n: 5,
    name: "Tablet-Head Staff",
    pitch: "A thin tablet head shows a small face and the role's icon, like a kiosk host.",
    bg: "linear-gradient(160deg, #eef0f4, #c4cad4)",
    ink: DARK_INK,
    pal: { main: "#f6f7f9", alt: "#5b6573", dark: "#1a1e26", paper: "#ffffff", accent: "#7fc0ff", accent2: "#ffb86b", trim: ["#ff9e6b", "#5aa9ff", "#6bc79a", "#c08ae0"], skin: "#e6e9ee" },
    build: (c) => humanoid(c, { head: tabletHead, body: "plain" }),
  },
  {
    n: 6,
    name: "Counter Bots",
    pitch: "Small rovers with trays and pedestal arms: semi-industrial cafe robots with display faces.",
    bg: "linear-gradient(160deg, #5b6776, #38414d)",
    ink: LIGHT_INK,
    pal: { main: "#e9e6df", alt: "#6d7886", dark: "#262b33", paper: "#f6f3ec", accent: "#ffc15a", accent2: "#7fd0ff", trim: CALM, skin: "#d6d3cc" },
    build: robot,
  },
  {
    n: 7,
    name: "Paper-Cup Mascots",
    pitch: "The whole body is a paper cup with a face, tiny limbs, a sleeve apron and a name tag.",
    bg: "linear-gradient(160deg, #eadfca, #cdbb9c)",
    ink: DARK_INK,
    pal: { main: "#f6f2ea", alt: "#4c6b5c", dark: "#3b3128", paper: "#fffdf8", accent: "#e8735a", accent2: "#b98a5e", trim: ["#e8735a", "#4fa3b8", "#7fa86a", "#d99a3c"], skin: "#f6f2ea" },
    build: mascot,
  },
  {
    n: 8,
    name: "Prism Heads",
    pitch: "Faceted heads: hexagon, wedge, slab, triangle. One glowing eye line carries the mood.",
    bg: "linear-gradient(160deg, #2e3640, #161a20)",
    ink: LIGHT_INK,
    pal: { main: "#e4e1d8", alt: "#424b57", dark: "#14181e", paper: "#f2efe6", accent: "#9fe8ff", accent2: "#ffb86b", trim: CALM, skin: "#dcd8cd" },
    build: (c) => humanoid(c, { head: prismHead, body: "coat" }),
  },
  {
    n: 9,
    name: "Holo-Badge Humans",
    pitch: "Angular helmets with a visor. A floating holo badge shows the role's icon.",
    bg: "linear-gradient(160deg, #262d40, #11141f)",
    ink: LIGHT_INK,
    pal: { main: "#d3d9e4", alt: "#3a4560", dark: "#0e111a", paper: "#eef1f7", accent: "#a6c4ff", accent2: "#ff9e7a", trim: ["#ff9e7a", "#a6c4ff", "#8fe0c0", "#e0a6ff"], skin: "#c8cfdc" },
    build: (c) => humanoid(c, { head: helmetHead, body: "suit" }),
  },
  {
    n: 10,
    name: "Mixed Crew",
    pitch: "The wildcard: each role keeps the head that suits it best, on one shared calm body.",
    bg: "linear-gradient(160deg, #323842, #181b21)",
    ink: LIGHT_INK,
    pal: { main: "#ece8df", alt: "#46505e", dark: "#14171c", paper: "#f7f4ec", accent: "#86e0cc", accent2: "#ffc66b", trim: CALM, skin: "#e2ded3" },
    build: (c) => humanoid(c, { head: mixedHead, body: "apron" }),
  },
];

export type AgentGeometry = { body: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null };

export function buildAgentCell(style: AgentStyle): AgentGeometry {
  const k = new Kit();
  for (let i = 0; i < AGENT_ROLES.length; i++) {
    const r = ROLES[i];
    k.phase = i * 1.7 + style.n * 0.9;
    const s = r.h * (style.hs?.[i] ?? 1);
    k.f({ p: [agentX(i), agentFeetY(i), 0], r: [0, r.yaw, 0], s }, () => style.build({ k, r, i, pal: style.pal }));
  }
  return k.finish();
}
