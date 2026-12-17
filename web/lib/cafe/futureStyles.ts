import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type V3 = [number, number, number];
export type Layer = "body" | "glow" | "glass";
type Opt = { p?: V3; r?: V3; s?: V3; q?: THREE.Quaternion; layer?: Layer };

const PI = Math.PI;
const UP = new THREE.Vector3(0, 1, 0);
const HEAD_Y = 2.4;
const SKINS = ["#f1c9a5", "#a96d47", "#6b4430", "#e3b48a"];
const EYE = "#1a1520";

export class Parts {
  layers: Record<Layer, THREE.BufferGeometry[]> = { body: [], glow: [], glass: [] };
  k = 1;

  private put(g: THREE.BufferGeometry, color: string, o: Opt = {}) {
    const q = o.q ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0])));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), q, new THREE.Vector3(...(o.s ?? [1, 1, 1])));
    g.applyMatrix4(m);
    g.deleteAttribute("uv");
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    const c = new THREE.Color(color);
    const n = flat.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    flat.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    this.layers[o.layer ?? "body"].push(flat);
  }

  box(size: V3, color: string, o?: Opt, rad?: number) {
    this.put(new RoundedBoxGeometry(size[0], size[1], size[2], 3, rad ?? Math.min(...size) * 0.3), color, o);
  }
  cap(r: number, len: number, color: string, o?: Opt) {
    this.put(new THREE.CapsuleGeometry(r, len, 4, 12), color, o);
  }
  sph(r: number, color: string, o?: Opt) {
    this.put(new THREE.SphereGeometry(r, 22, 16), color, o);
  }
  dome(r: number, theta: number, color: string, o?: Opt) {
    this.put(new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, theta), color, o);
  }
  cyl(rt: number, rb: number, h: number, color: string, o?: Opt) {
    this.put(new THREE.CylinderGeometry(rt, rb, h, 24), color, o);
  }
  cone(r: number, h: number, color: string, o?: Opt) {
    this.put(new THREE.ConeGeometry(r, h, 14), color, o);
  }
  tor(radius: number, tube: number, color: string, o?: Opt, arc = PI * 2) {
    this.put(new THREE.TorusGeometry(radius, tube, 10, 36, arc), color, o);
  }
  limb(a: V3, b: V3, r: number, color: string, layer?: Layer) {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const mid = va.clone().addScaledVector(d, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    this.put(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length() - 2 * r), 4, 12), color, { p: [mid.x, mid.y, mid.z], q, layer });
  }
  rod(a: V3, b: V3, r: number, color: string, layer?: Layer) {
    const va = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(va);
    const mid = va.clone().addScaledVector(d, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
    this.put(new THREE.CylinderGeometry(r, r, d.length(), 8), color, { p: [mid.x, mid.y, mid.z], q, layer });
  }

  finish(): Record<Layer, THREE.BufferGeometry | null> {
    const out = {} as Record<Layer, THREE.BufferGeometry | null>;
    for (const key of ["body", "glow", "glass"] as Layer[]) {
      const list = this.layers[key];
      const merged = list.length ? mergeGeometries(list) : null;
      list.forEach((g) => g.dispose());
      if (merged) merged.scale(this.k, this.k, this.k);
      out[key] = merged;
    }
    return out;
  }
}

export type MatSpec = { metal: number; rough: number; coat: number; env: number; opacity?: number };

export type FutureStyle = {
  n: number;
  name: string;
  note: string;
  bg: string;
  cast: string[];
  mat: MatSpec;
  build: (p: Parts, role: number) => void;
};

type Look = { skin: string; suit: string; suit2: string; boot: string; glove?: string; legs?: string; bulk: number };
type Anchors = { b: number; handL: V3; handR: V3 };
type Pal = { prop: string; dark: string; glow: string; accent: string };
type Extras = { cape?: boolean; coat?: string; noMonocle?: boolean; hem?: string };

const skin = (role: number, n: number) => SKINS[(role * 2 + n) % 4];

function person(p: Parts, role: number, o: Look): Anchors {
  const b = o.bulk;
  const lx = 0.2 * b;
  for (const s of [-1, 1]) {
    p.limb([s * lx, 1.1, 0], [s * (lx + 0.02), 0.22, 0.02], 0.16 * b, o.legs ?? o.suit);
    p.box([0.32 * b, 0.22, 0.48], o.boot, { p: [s * (lx + 0.02), 0.11, 0.08] }, 0.1);
    p.sph(0.18 * b, o.suit2, { p: [s * 0.47 * b, 1.86, 0] });
  }
  p.box([0.78 * b, 0.32, 0.5], o.suit2, { p: [0, 1.15, 0] }, 0.14);
  p.box([0.82 * b, 0.98, 0.52], o.suit, { p: [0, 1.52, 0] }, 0.22);
  p.cyl(0.14, 0.16, 0.2, o.skin, { p: [0, 2.0, 0] });
  p.sph(0.44, o.skin, { p: [0, HEAD_Y, 0], s: [1, 1.08, 0.98] });
  const down = (s: number): [V3, V3] => [[s * 0.6 * b, 1.5, 0.03], [s * 0.6 * b, 1.08, 0.1]];
  const front = (s: number): [V3, V3] => [[s * 0.64 * b, 1.45, 0.14], [s * 0.34 * b, 1.5, 0.42]];
  const left = role === 2 ? front(-1) : down(-1);
  const right = role === 1 ? front(1) : down(1);
  for (const [s, [elbow, hand]] of [[-1, left], [1, right]] as [number, [V3, V3]][]) {
    p.limb([s * 0.47 * b, 1.86, 0], elbow, 0.12 * b, o.suit);
    p.limb(elbow, hand, 0.1 * b, o.suit);
    p.sph(0.11, o.glove ?? o.skin, { p: hand });
  }
  return { b, handL: left[1], handR: right[1] };
}

function face(p: Parts, eyeColor = EYE, mouth = true, glowEyes = false) {
  for (const s of [-1, 1]) {
    p.sph(0.05, eyeColor, { p: [s * 0.15, HEAD_Y + 0.03, 0.385], s: [1, 1.4, 0.5], layer: glowEyes ? "glow" : "body" });
  }
  if (mouth) p.box([0.12, 0.025, 0.02], "#7a3b3b", { p: [0, HEAD_Y - 0.16, 0.4] }, 0.01);
}

function spikes(p: Parts, color: string, n: number, tilt = 0.5, h = 0.34, y = HEAD_Y + 0.38) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    p.cone(0.1, h, color, { p: [Math.cos(a) * 0.26, y, Math.sin(a) * 0.26 - 0.04], r: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt] });
  }
}

function roleProps(p: Parts, role: number, a: Anchors, pal: Pal, ex: Extras = {}) {
  const b = a.b;
  if (role === 0) {
    p.box([0.56 * b, 0.74, 0.28], pal.dark, { p: [0, 1.58, -0.4] }, 0.1);
    p.box([0.3, 0.05, 0.02], pal.glow, { p: [0, 1.7, -0.55], layer: "glow" });
    p.rod([0.18, 1.95, -0.42], [0.26, 2.55, -0.44], 0.015, pal.prop);
    p.sph(0.045, pal.glow, { p: [0.26, 2.57, -0.44], layer: "glow" });
    p.box([0.12, 0.12, 0.36], pal.prop, { p: [a.handR[0], a.handR[1], a.handR[2] + 0.2] }, 0.05);
    p.box([0.08, 0.08, 0.04], pal.glow, { p: [a.handR[0], a.handR[1], a.handR[2] + 0.4], layer: "glow" }, 0.02);
    p.sph(0.15, pal.prop, { p: [0.95, 2.55, 0.15] });
    p.tor(0.23, 0.025, pal.glow, { p: [0.95, 2.55, 0.15], r: [PI / 2, 0, 0], layer: "glow" });
    p.sph(0.055, pal.glow, { p: [0.95, 2.55, 0.28], layer: "glow" });
  }
  if (role === 1) {
    const coat = ex.coat ?? pal.prop;
    if (ex.cape) {
      p.box([1.25 * b, 1.7, 0.07], coat, { p: [0, 1.15, -0.36], r: [0.1, 0, 0] }, 0.03);
      p.box([0.9 * b, 0.12, 0.3], coat, { p: [0, 1.98, -0.05] }, 0.05);
    } else {
      p.cyl(0.46 * b, 0.76 * b, 1.15, coat, { p: [0, 0.82, 0], s: [1, 1, 0.72] });
      p.tor(0.76 * b, 0.02, ex.hem ?? pal.glow, { p: [0, 0.26, 0], r: [PI / 2, 0, 0], s: [1, 0.72, 1], layer: "glow" });
    }
    p.cyl(0.08, 0.08, 0.03, pal.glow, { p: [-0.27, 1.78, 0.27], r: [PI / 2, 0, 0], layer: "glow" });
    p.tor(0.1, 0.016, pal.accent, { p: [-0.27, 1.78, 0.275] });
    p.box([0.5, 0.36, 0.04], pal.dark, { p: [a.handR[0], a.handR[1] + 0.08, a.handR[2] + 0.05], r: [-0.35, 0, 0.1] }, 0.03);
    p.box([0.42, 0.28, 0.01], pal.glow, { p: [a.handR[0], a.handR[1] + 0.09, a.handR[2] + 0.075], r: [-0.35, 0, 0.1], layer: "glow" }, 0.005);
  }
  if (role === 2) {
    p.box([0.46, 0.6, 0.04], pal.dark, { p: [a.handL[0] - 0.03, a.handL[1] + 0.12, a.handL[2] + 0.04], r: [-0.3, 0, -0.08] }, 0.03);
    p.box([0.38, 0.46, 0.01], pal.glow, { p: [a.handL[0] - 0.03, a.handL[1] + 0.12, a.handL[2] + 0.065], r: [-0.3, 0, -0.08], layer: "glow" }, 0.005);
    p.box([0.14, 0.06, 0.05], pal.accent, { p: [a.handL[0] - 0.03, a.handL[1] + 0.43, a.handL[2] + 0.0], r: [-0.3, 0, -0.08] }, 0.02);
    if (!ex.noMonocle) {
      p.tor(0.1, 0.016, pal.accent, { p: [0.16, HEAD_Y + 0.04, 0.4] });
      p.cyl(0.09, 0.09, 0.012, pal.glow, { p: [0.16, HEAD_Y + 0.04, 0.4], r: [PI / 2, 0, 0], layer: "glow" });
      p.rod([0.26, HEAD_Y + 0.03, 0.38], [0.44, HEAD_Y + 0.02, 0.1], 0.012, pal.accent);
      p.box([0.36, 0.22, 0.012], pal.glow, { p: [0.66, HEAD_Y + 0.3, 0.42], r: [0, -0.4, 0], layer: "glass" }, 0.005);
      for (let i = 0; i < 3; i++) {
        p.box([0.26 - i * 0.06, 0.025, 0.012], pal.glow, { p: [0.66, HEAD_Y + 0.37 - i * 0.07, 0.43], r: [0, -0.4, 0], layer: "glow" }, 0.005);
      }
    }
  }
}

const orbital: FutureStyle = {
  n: 1,
  name: "Orbital Crew",
  note: "White-and-chrome space-station crew with glass visors and cyan light strips.",
  bg: "radial-gradient(circle at 50% 35%, #2a3a52, #0d121c 75%)",
  cast: ["Scout: full helmet, side lamps", "Manager: open cap, comms halo, long coat", "Checker: clear dome, HUD lens"],
  mat: { metal: 0.35, rough: 0.28, coat: 0.6, env: 1 },
  build(p, role) {
    const white = "#f1f4f8";
    const chrome = "#aeb9c6";
    const dark = "#171f2c";
    const glow = "#5fd8ff";
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.88, 1.0, 0.94][role];
    const a = person(p, role, { skin: skin(role, 1), suit: white, suit2: chrome, boot: chrome, glove: white, bulk: b });
    p.tor(0.3, 0.07, chrome, { p: [0, 1.98, 0], r: [PI / 2, 0, 0] });
    p.box([0.84 * b, 0.07, 0.54], chrome, { p: [0, 1.08, 0] }, 0.03);
    p.box([0.22, 0.05, 0.02], glow, { p: [0, 1.72, 0.27], layer: "glow" });
    if (role === 0) {
      p.sph(0.52, white, { p: [0, HEAD_Y, -0.01], s: [1, 1.05, 1] });
      p.box([0.66, 0.34, 0.2], dark, { p: [0, HEAD_Y + 0.02, 0.45] }, 0.14);
      p.box([0.44, 0.05, 0.02], glow, { p: [0, HEAD_Y + 0.02, 0.56], layer: "glow" }, 0.01);
      for (const s of [-1, 1]) p.sph(0.07, glow, { p: [s * 0.52, HEAD_Y, 0.05], layer: "glow" });
    }
    if (role === 1) {
      p.dome(0.5, 1.25, white, { p: [0, HEAD_Y - 0.02, -0.04], r: [-0.3, 0, 0] });
      p.tor(0.64, 0.03, glow, { p: [0, HEAD_Y + 0.05, -0.32], layer: "glow" });
      face(p);
    }
    if (role === 2) {
      p.dome(0.5, 1.2, white, { p: [0, HEAD_Y - 0.02, -0.05], r: [-0.35, 0, 0] });
      p.sph(0.55, "#ffffff", { p: [0, HEAD_Y, 0], layer: "glass" });
      face(p);
    }
    roleProps(p, role, a, { prop: chrome, dark, glow, accent: chrome }, { coat: "#dfe6ee" });
  },
};

const neon: FutureStyle = {
  n: 2,
  name: "Neon Street",
  note: "Cyberpunk streetwear: dark jackets, LED trims, bright hair and cyber eyes.",
  bg: "radial-gradient(circle at 50% 40%, #3a1346, #0a0612 75%)",
  cast: ["Scout: hoodie, goggles, pink spikes", "Manager: neon trench coat, yellow mohawk", "Checker: face mask, red cyber eye"],
  mat: { metal: 0.2, rough: 0.45, coat: 0.3, env: 0.8 },
  build(p, role) {
    const cy = "#27f0ff";
    const pk = "#ff3d9a";
    const yl = "#ffe93d";
    const acc = [cy, pk, yl][role];
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.92, 1.05, 0.96][role];
    const dark = "#1b1b26";
    const a = person(p, role, { skin: skin(role, 2), suit: dark, suit2: "#2a2a3a", boot: "#0f0f16", legs: "#23232f", bulk: b });
    for (const s of [-1, 1]) {
      p.rod([s * (0.2 * b + 0.16), 1.1, 0.0], [s * (0.2 * b + 0.18), 0.28, 0.02], 0.014, acc, "glow");
      p.box([0.04, 0.8, 0.02], acc, { p: [s * 0.22, 1.52, 0.27], layer: "glow" }, 0.01);
    }
    p.box([0.84 * b, 0.04, 0.54], acc, { p: [0, 1.04, 0], layer: "glow" }, 0.015);
    if (role === 0) {
      p.sph(0.5, "#262633", { p: [0, 2.3, -0.16], s: [1, 0.95, 0.9] });
      spikes(p, pk, 7, 0.5, 0.3, HEAD_Y + 0.36);
      p.box([0.7, 0.16, 0.12], "#14141c", { p: [0, HEAD_Y + 0.14, 0.38] }, 0.06);
      for (const s of [-1, 1]) p.cyl(0.075, 0.075, 0.03, cy, { p: [s * 0.18, HEAD_Y + 0.14, 0.45], r: [PI / 2, 0, 0], layer: "glow" });
      face(p);
    }
    if (role === 1) {
      for (let i = 0; i < 6; i++) p.cone(0.09, 0.4 - Math.abs(i - 2.5) * 0.04, yl, { p: [0, HEAD_Y + 0.44, -0.2 + i * 0.1], r: [0, 0, 0] });
      p.box([0.62, 0.12, 0.1], "#0c0c12", { p: [0, HEAD_Y + 0.04, 0.4] }, 0.05);
      p.box([0.5, 0.025, 0.02], pk, { p: [0, HEAD_Y + 0.04, 0.455], layer: "glow" }, 0.01);
      p.box([0.12, 0.025, 0.02], "#7a3b3b", { p: [0, HEAD_Y - 0.16, 0.4] }, 0.01);
      p.box([1.0 * b, 0.28, 0.34], "#14141c", { p: [0, 2.0, -0.02] }, 0.1);
    }
    if (role === 2) {
      p.dome(0.46, 1.3, "#111118", { p: [0, HEAD_Y, -0.01] });
      p.rod([-0.3, HEAD_Y + 0.28, 0.2], [-0.42, HEAD_Y - 0.05, 0.12], 0.015, yl, "glow");
      p.box([0.5, 0.2, 0.14], "#12121a", { p: [0, HEAD_Y - 0.17, 0.32] }, 0.07);
      for (let i = 0; i < 3; i++) p.box([0.34, 0.015, 0.02], yl, { p: [0, HEAD_Y - 0.12 - i * 0.05, 0.4], layer: "glow" }, 0.005);
      face(p, EYE, false);
    }
    roleProps(p, role, a, { prop: "#2b2b3c", dark: "#101018", glow: acc, accent: acc }, { coat: "#171722", hem: pk });
  },
};

const retro: FutureStyle = {
  n: 3,
  name: "Space-Age '62",
  note: "Retro-futurism: bubble helmets, antenna balls, orange and cream jumpsuits.",
  bg: "radial-gradient(circle at 50% 30%, #3d6f78, #17353d 80%)",
  cast: ["Scout: orange suit, crew cut", "Manager: cream suit, teal cape, silver hair", "Checker: teal suit, round specs, bun"],
  mat: { metal: 0.1, rough: 0.35, coat: 0.8, env: 0.9 },
  build(p, role) {
    const orange = "#ff7a2f";
    const cream = "#f6ead2";
    const teal = "#2fb5a8";
    const suit = [orange, cream, teal][role];
    const trim = [cream, teal, cream][role];
    p.k = [0.96, 1.06, 0.99][role];
    const b = [0.92, 1.0, 0.95][role];
    const a = person(p, role, { skin: skin(role, 3), suit, suit2: trim, boot: trim, glove: cream, bulk: b });
    p.tor(0.34, 0.09, trim, { p: [0, 1.96, 0], r: [PI / 2, 0, 0] });
    p.cyl(0.11, 0.11, 0.03, "#ffb938", { p: [0, 1.74, 0.27], r: [PI / 2, 0, 0], layer: "glow" });
    p.cyl(0.05, 0.05, 0.035, "#ff3b2f", { p: [0.22, 1.5, 0.27], r: [PI / 2, 0, 0], layer: "glow" });
    p.sph(0.62, "#ffffff", { p: [0, HEAD_Y + 0.02, 0], layer: "glass" });
    p.rod([0, HEAD_Y + 0.6, 0], [0, HEAD_Y + 0.85, 0], 0.016, "#c9c9c9");
    p.sph(0.06, "#ff3b2f", { p: [0, HEAD_Y + 0.88, 0], layer: "glow" });
    face(p);
    const hair = ["#5a3a22", "#d7dce2", "#2a1d17"][role];
    p.dome(0.46, role === 0 ? 1.0 : 1.25, hair, { p: [0, HEAD_Y, -0.01], r: [-0.15, 0, 0] });
    if (role === 2) {
      p.sph(0.16, hair, { p: [0, HEAD_Y + 0.5, -0.12] });
      for (const s of [-1, 1]) p.tor(0.085, 0.014, orange, { p: [s * 0.16, HEAD_Y + 0.04, 0.4] });
    }
    roleProps(p, role, a, { prop: cream, dark: "#5b4b3a", glow: "#ffb938", accent: orange }, { cape: true, coat: teal, noMonocle: true });
  },
};

const holo: FutureStyle = {
  n: 4,
  name: "Hologram Staff",
  note: "Translucent digital beings with scan lines, a projector pad and floating data cubes.",
  bg: "radial-gradient(circle at 50% 45%, #0b3a4a, #03090f 80%)",
  cast: ["Scout: mint, drone", "Manager: blue, long coat", "Checker: amber, HUD lens"],
  mat: { metal: 0, rough: 0.2, coat: 0, env: 0.5, opacity: 0.5 },
  build(p, role) {
    const hue = ["#4ff0d0", "#7aa6ff", "#ffcf5a"][role];
    const deep = ["#1fae98", "#4a6fe0", "#d19a22"][role];
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.9, 1.02, 0.95][role];
    const a = person(p, role, { skin: hue, suit: hue, suit2: deep, boot: deep, glove: hue, bulk: b });
    p.cyl(0.8, 0.85, 0.05, hue, { p: [0, 0.02, 0.05], layer: "glow" });
    p.tor(0.78, 0.018, "#ffffff", { p: [0, 0.06, 0.05], r: [PI / 2, 0, 0], layer: "glow" });
    for (let i = 0; i < 9; i++) {
      const y = 0.4 + i * 0.27;
      const r = y > 2.0 ? 0.47 : y > 1.0 ? 0.53 * b : 0.38 * b;
      p.tor(r, 0.01, "#ffffff", { p: [0, y, 0.01], r: [PI / 2, 0, 0], layer: "glow" });
    }
    p.tor(0.3, 0.02, "#ffffff", { p: [0, HEAD_Y + 0.62, 0], r: [PI / 2, 0, 0], layer: "glow" });
    face(p, "#ffffff", true, true);
    for (let i = 0; i < 6; i++) {
      const ang = i * 1.7 + role;
      p.box([0.07, 0.07, 0.07], hue, { p: [Math.cos(ang) * 0.85, 0.7 + i * 0.4, Math.sin(ang) * 0.3], r: [ang, ang, 0], layer: "glow" }, 0.01);
    }
    roleProps(p, role, a, { prop: deep, dark: deep, glow: "#ffffff", accent: hue }, { coat: deep, hem: "#ffffff" });
  },
};

const android: FutureStyle = {
  n: 5,
  name: "Porcelain Androids",
  note: "Smooth ivory shells, dark ball joints, glowing seams and a blank face plate.",
  bg: "radial-gradient(circle at 50% 35%, #4a4252, #14111a 80%)",
  cast: ["Scout: blue seams, ear antenna", "Manager: gold seams, long coat, crest", "Checker: red seams, lens"],
  mat: { metal: 0.05, rough: 0.18, coat: 1, env: 1 },
  build(p, role) {
    const seam = ["#43b7ff", "#ffc247", "#ff4a5c"][role];
    const ivory = "#f4f1ec";
    const joint = "#2a2d36";
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.88, 1.02, 0.94][role];
    const a = person(p, role, { skin: ivory, suit: ivory, suit2: joint, boot: joint, glove: ivory, bulk: b });
    p.sph(0.17, joint, { p: [0, 1.98, 0] });
    p.box([0.58, 0.4, 0.12], "#14161c", { p: [0, HEAD_Y - 0.02, 0.34] }, 0.1);
    for (const s of [-1, 1]) {
      p.cap(0.02, 0.1, seam, { p: [s * 0.14, HEAD_Y, 0.41], r: [0, 0, PI / 2 + s * 0.15], layer: "glow" });
      p.tor(0.1, 0.016, seam, { p: [s * 0.45, HEAD_Y, 0], r: [0, PI / 2, 0], layer: "glow" });
      p.tor(0.17 * b, 0.014, seam, { p: [s * 0.2 * b, 0.62, 0.01], r: [PI / 2, 0, 0], layer: "glow" });
    }
    p.tor(0.17, 0.016, seam, { p: [0, 1.96, 0], r: [PI / 2, 0, 0], layer: "glow" });
    p.tor(0.41 * b, 0.016, seam, { p: [0, 1.3, 0], r: [PI / 2, 0, 0], s: [1, 0.64, 1], layer: "glow" });
    p.box([0.025, 0.7, 0.02], seam, { p: [0, 1.6, 0.27], layer: "glow" }, 0.01);
    if (role === 0) {
      p.rod([-0.45, HEAD_Y + 0.05, 0], [-0.52, HEAD_Y + 0.55, 0], 0.015, joint);
      p.sph(0.05, seam, { p: [-0.52, HEAD_Y + 0.58, 0], layer: "glow" });
    }
    if (role === 1) p.dome(0.47, 0.7, joint, { p: [0, HEAD_Y + 0.02, -0.02] });
    roleProps(p, role, a, { prop: "#3a3e4a", dark: "#20232c", glow: seam, accent: seam }, { coat: "#23262f", hem: seam });
  },
};

const exo: FutureStyle = {
  n: 6,
  name: "Exo Crew",
  note: "Heavy exosuits: yellow plating, steel pistons, glowing chest cores and work lamps.",
  bg: "radial-gradient(circle at 50% 40%, #5a4a22, #15110a 80%)",
  cast: ["Scout: light frame, thruster pack", "Manager: heavy plates, banner skirt", "Checker: gauntlet scanner, flip visor"],
  mat: { metal: 0.5, rough: 0.42, coat: 0.2, env: 0.9 },
  build(p, role) {
    const yellow = "#f2b01e";
    const steel = "#59626e";
    const dark = "#2a2f36";
    const glow = "#ff8a1a";
    p.k = [0.93, 1.0, 0.96][role];
    const b = [1.15, 1.38, 1.25][role];
    const a = person(p, role, { skin: skin(role, 4), suit: yellow, suit2: steel, boot: dark, glove: dark, legs: steel, bulk: b });
    for (const s of [-1, 1]) {
      p.sph(0.3, yellow, { p: [s * 0.55 * b, 1.9, 0], s: [1, 0.8, 1] });
      p.rod([s * 0.2 * b, 1.0, 0.2], [s * 0.22 * b, 0.45, 0.22], 0.03, "#c8ccd2");
      p.box([0.36 * b, 0.05, 0.32], dark, { p: [s * 0.22 * b, 0.4, 0.04] }, 0.02);
      p.box([0.36 * b, 0.05, 0.32], dark, { p: [s * 0.22 * b, 0.55, 0.04] }, 0.02);
      p.box([0.12, 0.2, 0.1], steel, { p: [s * 0.44, HEAD_Y - 0.1, 0.12] }, 0.04);
    }
    p.tor(0.13, 0.03, "#c8ccd2", { p: [0, 1.6, 0.27] });
    p.cyl(0.1, 0.1, 0.03, glow, { p: [0, 1.6, 0.275], r: [PI / 2, 0, 0], layer: "glow" });
    p.dome(0.49, 1.2, yellow, { p: [0, HEAD_Y + 0.02, -0.02], r: [-0.15, 0, 0] });
    p.box([0.1, 0.1, 0.1], "#fff6c9", { p: [0, HEAD_Y + 0.32, 0.42], layer: "glow" }, 0.04);
    face(p);
    if (role === 0) {
      for (const s of [-1, 1]) p.cyl(0.08, 0.11, 0.3, steel, { p: [s * 0.2, 1.1, -0.45], r: [0.3, 0, 0] });
      p.box([0.7, 0.14, 0.12], dark, { p: [0, HEAD_Y + 0.12, 0.4] }, 0.05);
      for (const s of [-1, 1]) p.cyl(0.05, 0.05, 0.03, "#8ae0ff", { p: [s * 0.2, HEAD_Y + 0.12, 0.47], r: [PI / 2, 0, 0], layer: "glow" });
    }
    if (role === 2) {
      p.box([0.64, 0.24, 0.04], "#6dffb0", { p: [0, HEAD_Y + 0.03, 0.5], layer: "glass" }, 0.02);
      p.box([0.3, 0.18, 0.3], dark, { p: [-0.62 * b, 1.3, 0.1] }, 0.06);
    }
    roleProps(p, role, a, { prop: steel, dark, glow, accent: yellow }, { coat: yellow, hem: glow, noMonocle: true });
  },
};

const solar: FutureStyle = {
  n: 7,
  name: "Solarpunk Grove",
  note: "Linen and leaf-green clothes, warm wood, soft golden glow and small plants.",
  bg: "radial-gradient(circle at 50% 35%, #fff2c4, #7fa874 85%)",
  cast: ["Scout: sun hat, leaf drone", "Manager: leaf cape, big curls", "Checker: wooden specs, bun, sprout"],
  mat: { metal: 0, rough: 0.85, coat: 0, env: 0.7 },
  build(p, role) {
    const linen = "#f3efe4";
    const green = "#5fae6a";
    const deepGreen = "#2f6b43";
    const wood = "#b98a5a";
    const glow = "#ffd37a";
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.9, 1.04, 0.94][role];
    const a = person(p, role, { skin: skin(role, 5), suit: role === 1 ? green : linen, suit2: wood, boot: "#7a5535", legs: role === 2 ? deepGreen : linen, bulk: b });
    p.tor(0.3, 0.05, deepGreen, { p: [0, 1.98, 0], r: [PI / 2, 0, 0] });
    p.cyl(0.07, 0.07, 0.03, glow, { p: [0, 1.74, 0.27], r: [PI / 2, 0, 0], layer: "glow" });
    face(p, EYE);
    const hair = ["#6b4a2e", "#1f1612", "#2a2018"][role];
    if (role === 0) {
      p.cyl(0.3, 0.32, 0.22, "#e6c98a", { p: [0, HEAD_Y + 0.34, 0] });
      p.cyl(0.74, 0.74, 0.04, "#e6c98a", { p: [0, HEAD_Y + 0.24, 0] });
      p.tor(0.32, 0.03, deepGreen, { p: [0, HEAD_Y + 0.28, 0], r: [PI / 2, 0, 0] });
      p.sph(0.1, "#8fe07d", { p: [1.0, 2.5, 0.2], s: [1.8, 0.4, 1], layer: "glow" });
    }
    if (role === 1) {
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * PI * 2;
        p.sph(0.2, hair, { p: [Math.cos(ang) * 0.34, HEAD_Y + 0.12 + Math.sin(ang) * 0.3, -0.06] });
      }
      for (let i = 0; i < 5; i++) p.sph(0.22, green, { p: [-0.5 + i * 0.25, 1.95 - Math.abs(i - 2) * 0.05, -0.1], s: [1, 0.4, 1.2] });
    }
    if (role === 2) {
      p.dome(0.46, 1.1, hair, { p: [0, HEAD_Y + 0.02, -0.04], r: [-0.25, 0, 0] });
      p.sph(0.17, hair, { p: [0, HEAD_Y + 0.5, -0.12] });
      for (const s of [-1, 1]) p.tor(0.1, 0.017, wood, { p: [s * 0.16, HEAD_Y + 0.03, 0.4] });
      p.rod([0, HEAD_Y + 0.03, 0.4], [0, HEAD_Y + 0.03, 0.41], 0.01, wood);
      p.rod([0.5, 2.0, 0], [0.5, 2.2, 0.0], 0.015, deepGreen);
      p.sph(0.07, "#8fe07d", { p: [0.43, 2.26, 0], s: [1.5, 0.5, 1] });
      p.sph(0.07, "#8fe07d", { p: [0.57, 2.28, 0], s: [1.5, 0.5, 1] });
    }
    roleProps(p, role, a, { prop: wood, dark: "#7a5535", glow, accent: deepGreen }, { cape: true, coat: deepGreen, noMonocle: true });
  },
};

const grid: FutureStyle = {
  n: 8,
  name: "Grid Runners",
  note: "Glossy black suits with bright light lines, glowing helmet bands and back discs.",
  bg: "radial-gradient(circle at 50% 40%, #0c2a3a, #010306 80%)",
  cast: ["Scout: cyan lines, drone", "Manager: orange lines, long coat", "Checker: yellow lines, HUD lens"],
  mat: { metal: 0.6, rough: 0.14, coat: 0.5, env: 1.2 },
  build(p, role) {
    const line = ["#18e6ff", "#ff8a1a", "#fff27a"][role];
    const black = "#0b0d12";
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.88, 1.02, 0.94][role];
    const a = person(p, role, { skin: black, suit: black, suit2: "#151a24", boot: "#07080b", glove: "#151a24", bulk: b });
    for (const s of [-1, 1]) {
      p.rod([s * 0.2 * b, 1.1, 0.16 * b], [s * 0.22 * b, 0.25, 0.18 * b], 0.014, line, "glow");
      p.rod([s * 0.47 * b, 1.86, 0.1], [s * 0.62 * b, 1.1, 0.16], 0.014, line, "glow");
      p.rod([s * 0.1, 1.95, 0.27], [s * 0.3 * b, 1.1, 0.27], 0.014, line, "glow");
    }
    p.tor(0.3, 0.02, line, { p: [0, 1.98, 0], r: [PI / 2, 0, 0], layer: "glow" });
    p.tor(0.3, 0.05, line, { p: [0, 1.5, -0.34], layer: "glow" }, PI * 2);
    p.sph(0.49, "#10131a", { p: [0, HEAD_Y, -0.01], s: [1, 1.06, 1] });
    p.box([0.62, 0.3, 0.14], "#030406", { p: [0, HEAD_Y + 0.0, 0.42] }, 0.1);
    p.tor(0.5, 0.016, line, { p: [0, HEAD_Y, -0.01], r: [0, PI / 2, 0], s: [1, 1.06, 1], layer: "glow" });
    for (const s of [-1, 1]) p.cap(0.022, 0.1, line, { p: [s * 0.14, HEAD_Y, 0.5], r: [0, 0, PI / 2], layer: "glow" });
    roleProps(p, role, a, { prop: "#1a2230", dark: "#05070a", glow: line, accent: line }, { coat: "#0b0d12", hem: line, noMonocle: true });
    if (role === 2) {
      p.tor(0.1, 0.016, line, { p: [0.16, HEAD_Y + 0.02, 0.5], layer: "glow" });
    }
  },
};

const pilots: FutureStyle = {
  n: 9,
  name: "Sky Pilots",
  note: "Anime sci-fi flight crew: jumpsuits, headsets with mic booms, big bright eyes.",
  bg: "radial-gradient(circle at 50% 30%, #6fb1ff, #1c2f6b 85%)",
  cast: ["Scout: orange suit, goggles, spiky hair", "Manager: navy suit, white cape, ponytail", "Checker: teal suit, bob, HUD lens"],
  mat: { metal: 0.05, rough: 0.5, coat: 0.3, env: 0.8 },
  build(p, role) {
    const suit = ["#ff7b3a", "#243a63", "#1f9d9a"][role];
    const hairC = ["#a8561f", "#3a2a5a", "#0f5f6f"][role];
    p.k = [0.97, 1.08, 1.0][role];
    const b = [0.9, 1.0, 0.94][role];
    const a = person(p, role, { skin: skin(role, 6), suit, suit2: "#f4f4f4", boot: "#2a2d36", glove: "#f4f4f4", bulk: b });
    p.tor(0.3, 0.05, role === 1 ? "#f2c14e" : "#ffffff", { p: [0, 1.97, 0], r: [PI / 2, 0, 0] });
    p.box([0.84 * b, 0.08, 0.54], "#2a2d36", { p: [0, 1.08, 0] }, 0.03);
    for (const s of [-1, 1]) p.rod([s * 0.2, 1.95, 0.27], [s * 0.15, 1.15, 0.27], 0.022, "#f4f4f4");
    for (const s of [-1, 1]) {
      p.sph(0.075, EYE, { p: [s * 0.16, HEAD_Y + 0.0, 0.37], s: [1, 1.55, 0.45] });
      p.sph(0.03, "#ffffff", { p: [s * 0.16 + 0.02, HEAD_Y + 0.06, 0.4] });
      p.sph(0.07, ["#5ac8ff", "#c05bff", "#ffd05a"][role], { p: [s * 0.16, HEAD_Y - 0.02, 0.385], s: [0.9, 1.1, 0.3] });
    }
    p.box([0.07, 0.02, 0.02], "#7a3b3b", { p: [0, HEAD_Y - 0.17, 0.4] }, 0.01);
    p.tor(0.48, 0.035, "#2a2d36", { p: [0, HEAD_Y + 0.02, 0] }, PI);
    for (const s of [-1, 1]) {
      p.cyl(0.13, 0.13, 0.1, "#2a2d36", { p: [s * 0.47, HEAD_Y, 0], r: [0, 0, PI / 2] });
      p.tor(0.1, 0.015, "#5ac8ff", { p: [s * 0.53, HEAD_Y, 0], r: [0, PI / 2, 0], layer: "glow" });
    }
    p.rod([0.47, HEAD_Y - 0.02, 0.08], [0.2, HEAD_Y - 0.22, 0.4], 0.015, "#2a2d36");
    p.sph(0.04, "#5ac8ff", { p: [0.2, HEAD_Y - 0.22, 0.4], layer: "glow" });
    if (role === 0) {
      spikes(p, hairC, 9, 0.6, 0.38, HEAD_Y + 0.34);
      p.box([0.66, 0.14, 0.1], "#2a2d36", { p: [0, HEAD_Y + 0.26, 0.36], r: [0.2, 0, 0] }, 0.05);
      for (const s of [-1, 1]) p.cyl(0.065, 0.065, 0.03, "#ffd05a", { p: [s * 0.18, HEAD_Y + 0.26, 0.42], r: [PI / 2 + 0.2, 0, 0], layer: "glow" });
    }
    if (role === 1) {
      p.dome(0.47, 1.4, hairC, { p: [0, HEAD_Y + 0.02, -0.03], r: [-0.2, 0, 0] });
      p.cap(0.1, 0.9, hairC, { p: [0, HEAD_Y - 0.5, -0.4], r: [0.2, 0, 0] });
      p.sph(0.12, "#f2c14e", { p: [0, HEAD_Y - 0.05, -0.47] });
    }
    if (role === 2) {
      p.dome(0.47, 1.5, hairC, { p: [0, HEAD_Y + 0.02, -0.03], r: [-0.2, 0, 0] });
      for (const s of [-1, 1]) p.cap(0.09, 0.3, hairC, { p: [s * 0.43, HEAD_Y - 0.2, 0.02] });
    }
    roleProps(p, role, a, { prop: "#f4f4f4", dark: "#2a2d36", glow: "#5ac8ff", accent: "#f2c14e" }, { cape: true, coat: "#f4f4f4" });
  },
};

const pop: FutureStyle = {
  n: 10,
  name: "Chrome Pop",
  note: "Wildcard: Y2K inflatable suits in glossy pink, lime and silver with giant puffy rings.",
  bg: "radial-gradient(circle at 50% 35%, #ffd0ec, #6a4cc2 85%)",
  cast: ["Scout: pink puffer, space buns", "Manager: lime puffer coat, beehive", "Checker: silver puffer, wrap shades"],
  mat: { metal: 0, rough: 0.1, coat: 1, env: 1.3 },
  build(p, role) {
    const col = ["#ff5fb0", "#b5f23c", "#c9d4e6"][role];
    const alt = ["#fff2fb", "#3a2a7a", "#5b8cff"][role];
    p.k = [0.93, 1.02, 0.96][role];
    const b = [1.12, 1.25, 1.18][role];
    const a = person(p, role, { skin: skin(role, 7), suit: col, suit2: alt, boot: alt, glove: alt, bulk: b });
    p.tor(0.32, 0.14, alt, { p: [0, 1.98, 0], r: [PI / 2, 0, 0] });
    for (const s of [-1, 1]) {
      p.tor(0.13, 0.05, alt, { p: [s * 0.6 * b, 1.18, 0.07], r: [PI / 2, 0, 0] });
      p.tor(0.17 * b, 0.05, alt, { p: [s * 0.22 * b, 0.4, 0.02], r: [PI / 2, 0, 0] });
    }
    p.sph(0.07, "#ffffff", { p: [0, 1.6, 0.28], s: [1.6, 1.6, 0.5], layer: "glow" });
    face(p);
    const hair = ["#2a1d36", "#e9e1ff", "#ff9a3d"][role];
    if (role === 0) {
      for (const s of [-1, 1]) p.sph(0.2, hair, { p: [s * 0.3, HEAD_Y + 0.4, -0.02] });
      p.dome(0.46, 1.1, hair, { p: [0, HEAD_Y + 0.02, -0.03], r: [-0.2, 0, 0] });
    }
    if (role === 1) {
      p.sph(0.3, hair, { p: [0, HEAD_Y + 0.42, -0.04], s: [1, 0.9, 1] });
      p.sph(0.22, hair, { p: [0, HEAD_Y + 0.72, -0.04] });
      p.sph(0.13, hair, { p: [0, HEAD_Y + 0.96, -0.04] });
    }
    if (role === 2) {
      p.dome(0.46, 1.0, hair, { p: [0, HEAD_Y + 0.02, -0.03], r: [-0.2, 0, 0] });
      p.box([0.68, 0.17, 0.12], "#14141c", { p: [0, HEAD_Y + 0.03, 0.38] }, 0.08);
      p.box([0.52, 0.04, 0.02], "#27f0ff", { p: [0, HEAD_Y + 0.03, 0.445], layer: "glow" }, 0.01);
      p.tor(0.4, 0.03, alt, { p: [0, HEAD_Y + 0.12, 0] }, PI);
      for (const s of [-1, 1]) {
        p.rod([s * 0.36, HEAD_Y + 0.4, 0], [s * 0.4, HEAD_Y + 0.62, 0], 0.014, alt);
        p.sph(0.07, "#27f0ff", { p: [s * 0.4, HEAD_Y + 0.64, 0], layer: "glow" });
      }
    }
    for (let i = 0; i < 5; i++) {
      const ang = i * 2.1 + role;
      p.sph(0.04, "#ffffff", { p: [Math.cos(ang) * 0.95, 0.9 + i * 0.5, 0.3], s: [1, 2.2, 1], layer: "glow" });
    }
    roleProps(p, role, a, { prop: alt, dark: "#2a1d36", glow: "#ffffff", accent: alt }, { coat: col, hem: alt, noMonocle: true });
  },
};

export const FUTURE_STYLES: FutureStyle[] = [orbital, neon, retro, holo, android, exo, solar, grid, pilots, pop];
