export type Shape = "b" | "s" | "c" | "k";
export type Vec = [number, number, number];
export type Part = { s: Shape; p: Vec; z: Vec; c: string; r?: Vec };

export type Accessory =
  | { k: "glasses"; c: string }
  | { k: "headset"; c: string }
  | { k: "scarf"; c: string }
  | { k: "apron"; c: string }
  | { k: "tie"; c: string }
  | { k: "badge"; c: string }
  | { k: "belt"; c: string }
  | { k: "ears"; c: string; inner: string }
  | { k: "snout"; c: string; nose: string }
  | { k: "tail"; c: string }
  | { k: "antenna"; c: string }
  | { k: "visor"; c: string };

export type HairKind = "none" | "short" | "long" | "bun" | "spike" | "beanie" | "cap" | "bob";

export type PersonSpec = {
  skin: string;
  top: string;
  bottom: string;
  shoe: string;
  hair?: { kind: HairKind; c: string };
  headW: number;
  headShape: Shape;
  bodyW: number;
  bodyH: number;
  bodyD: number;
  bodyShape: Shape;
  legH: number;
  legW: number;
  legShape?: Shape;
  armW?: number;
  noArms?: boolean;
  flat?: boolean;
  bigEyes?: boolean;
  noEyes?: boolean;
  acc?: Accessory[];
  eye?: string;
};

export type Style = {
  n: number;
  name: string;
  note: string;
  bg: string;
  people: PersonSpec[];
};

const DARK = "#1c1626";

function anchors(o: PersonSpec) {
  const hw = o.headW;
  const hd = o.flat ? 0.04 : hw;
  const bd = o.flat ? 0.04 : o.bodyD;
  const bt = o.legH + o.bodyH;
  const hy = bt + hw / 2 - (o.headShape === "s" ? hw * 0.08 : 0);
  return { hw, hd, bd, bt, hy, bw: o.bodyW, bh: o.bodyH };
}

function hairParts(o: PersonSpec, a: ReturnType<typeof anchors>): Part[] {
  const h = o.hair;
  if (!h || h.kind === "none") return [];
  const { hw, hy, hd } = a;
  const round = o.headShape === "s";
  const top = hy + hw / 2;
  const out: Part[] = [];
  const dome = (k: number, dy: number): Part =>
    round
      ? { s: "s", p: [0, hy + dy, -hd * 0.06], z: [hw * k, hw * k, hd * k], c: h.c }
      : { s: "b", p: [0, top - 0.05 + dy + 0.05, -hd * 0.04], z: [hw * 1.05, hw * 0.34, hd * 1.06], c: h.c };
  switch (h.kind) {
    case "short":
      out.push(dome(1.03, 0.02));
      break;
    case "bob":
      out.push(dome(1.05, 0.02));
      out.push({ s: "b", p: [-hw * 0.52, hy - hw * 0.12, 0], z: [hw * 0.14, hw * 0.55, hd * 0.95], c: h.c });
      out.push({ s: "b", p: [hw * 0.52, hy - hw * 0.12, 0], z: [hw * 0.14, hw * 0.55, hd * 0.95], c: h.c });
      out.push({ s: "b", p: [0, hy - hw * 0.1, -hd * 0.5], z: [hw * 1.1, hw * 0.7, hd * 0.12], c: h.c });
      break;
    case "long":
      out.push(dome(1.05, 0.02));
      out.push({ s: "b", p: [0, hy - hw * 0.45, -hd * 0.5], z: [hw * 1.1, hw * 1.2, hd * 0.14], c: h.c });
      out.push({ s: "b", p: [-hw * 0.53, hy - hw * 0.35, -hd * 0.1], z: [hw * 0.12, hw * 1.0, hd * 0.6], c: h.c });
      out.push({ s: "b", p: [hw * 0.53, hy - hw * 0.35, -hd * 0.1], z: [hw * 0.12, hw * 1.0, hd * 0.6], c: h.c });
      break;
    case "bun":
      out.push(dome(1.03, 0.02));
      out.push({ s: "s", p: [0, top + hw * 0.22, -hd * 0.1], z: [hw * 0.45, hw * 0.45, hw * 0.45], c: h.c });
      break;
    case "spike":
      out.push(dome(1.02, 0.0));
      for (const x of [-0.3, 0, 0.3]) out.push({ s: "k", p: [x * hw, top + hw * 0.18, 0], z: [hw * 0.28, hw * 0.4, hw * 0.28], c: h.c });
      break;
    case "beanie":
      out.push({ s: "b", p: [0, top - hw * 0.1, 0], z: [hw * 1.1, hw * 0.45, hd * 1.1], c: h.c });
      out.push({ s: "s", p: [0, top + hw * 0.2, 0], z: [hw * 0.25, hw * 0.25, hw * 0.25], c: "#f2e3c6" });
      break;
    case "cap":
      out.push({ s: "b", p: [0, top - hw * 0.08, 0], z: [hw * 1.08, hw * 0.3, hd * 1.08], c: h.c });
      out.push({ s: "b", p: [0, top - hw * 0.16, hd * 0.62], z: [hw * 0.9, 0.03, hd * 0.4], c: h.c });
      break;
  }
  return out;
}

function accParts(o: PersonSpec, a: ReturnType<typeof anchors>): Part[] {
  const out: Part[] = [];
  const { hw, hd, hy, bt, bw, bh, bd } = a;
  const eyeY = hy + hw * 0.04;
  for (const x of o.acc ?? []) {
    switch (x.k) {
      case "glasses":
        for (const s of [-1, 1]) out.push({ s: "b", p: [s * hw * 0.22, eyeY, hd / 2 + 0.01], z: [hw * 0.3, hw * 0.22, 0.02], c: x.c });
        out.push({ s: "b", p: [0, eyeY, hd / 2 + 0.01], z: [hw * 0.14, 0.02, 0.02], c: x.c });
        break;
      case "headset":
        out.push({ s: "b", p: [0, hy + hw / 2 + 0.03, 0], z: [hw * 1.12, 0.04, 0.05], c: x.c });
        for (const s of [-1, 1]) out.push({ s: "b", p: [s * (hw / 2 + 0.03), hy, 0], z: [0.07, hw * 0.35, hw * 0.35], c: x.c });
        out.push({ s: "b", p: [hw * 0.4, hy - hw * 0.28, hd * 0.5], z: [0.025, 0.025, hw * 0.3], c: x.c });
        break;
      case "scarf":
        out.push({ s: "b", p: [0, bt - 0.04, 0], z: [bw * 1.12, 0.1, bd * 1.2], c: x.c });
        out.push({ s: "b", p: [bw * 0.25, bt - bh * 0.25, bd / 2 + 0.03], z: [0.1, bh * 0.45, 0.04], c: x.c });
        break;
      case "apron":
        out.push({ s: "b", p: [0, o.legH + bh * 0.38, bd / 2 + 0.015], z: [bw * 0.9, bh * 0.72, 0.03], c: x.c });
        out.push({ s: "b", p: [0, bt - 0.02, bd / 2 + 0.015], z: [bw * 0.25, 0.05, 0.03], c: x.c });
        break;
      case "tie":
        out.push({ s: "b", p: [0, bt - bh * 0.33, bd / 2 + 0.02], z: [0.05, bh * 0.55, 0.025], c: x.c });
        break;
      case "badge":
        out.push({ s: "b", p: [bw * 0.25, bt - bh * 0.25, bd / 2 + 0.02], z: [0.08, 0.05, 0.02], c: x.c });
        break;
      case "belt":
        out.push({ s: "b", p: [0, o.legH + 0.02, 0], z: [bw * 1.03, 0.05, bd * 1.04], c: x.c });
        break;
      case "ears":
        for (const s of [-1, 1]) {
          out.push({ s: "k", p: [s * hw * 0.34, hy + hw * 0.62, 0], z: [hw * 0.3, hw * 0.4, hw * 0.2], c: x.c });
          out.push({ s: "k", p: [s * hw * 0.34, hy + hw * 0.6, hd * 0.06], z: [hw * 0.16, hw * 0.24, hw * 0.1], c: x.inner });
        }
        break;
      case "snout":
        out.push({ s: "b", p: [0, hy - hw * 0.14, hd / 2 + 0.03], z: [hw * 0.4, hw * 0.28, hw * 0.2], c: x.c });
        out.push({ s: "b", p: [0, hy - hw * 0.06, hd / 2 + 0.14], z: [hw * 0.12, hw * 0.1, 0.03], c: x.nose });
        break;
      case "tail":
        out.push({ s: "s", p: [0, o.legH + bh * 0.2, -bd / 2 - 0.12], z: [0.16, 0.16, 0.34], c: x.c });
        break;
      case "antenna":
        out.push({ s: "c", p: [0, hy + hw / 2 + 0.1, 0], z: [0.03, 0.2, 0.03], c: x.c });
        out.push({ s: "s", p: [0, hy + hw / 2 + 0.22, 0], z: [0.09, 0.09, 0.09], c: "#ff5d73" });
        break;
      case "visor":
        out.push({ s: "b", p: [0, eyeY, hd / 2 + 0.01], z: [hw * 0.82, hw * 0.3, 0.03], c: DARK });
        for (const s of [-1, 1]) out.push({ s: "b", p: [s * hw * 0.2, eyeY, hd / 2 + 0.03], z: [hw * 0.18, hw * 0.1, 0.02], c: x.c });
        break;
    }
  }
  return out;
}

export function buildPerson(o: PersonSpec): Part[] {
  const a = anchors(o);
  const { hw, hd, bd, bt, hy } = a;
  const parts: Part[] = [];
  const lx = o.bodyW * 0.22;
  const lShape = o.legShape ?? "b";
  const legD = o.flat ? 0.04 : o.legW;
  for (const s of [-1, 1]) {
    parts.push({ s: lShape, p: [s * lx, o.legH / 2, 0], z: [o.legW, o.legH, legD], c: o.bottom });
    parts.push({ s: lShape === "s" ? "s" : "b", p: [s * lx, 0.035, o.flat ? 0.02 : 0.03], z: [o.legW * 1.05, 0.07, o.flat ? 0.05 : o.legW * 1.5], c: o.shoe });
  }
  parts.push({ s: o.bodyShape, p: [0, o.legH + o.bodyH / 2, 0], z: [o.bodyW, o.bodyH, bd], c: o.top });
  if (!o.noArms) {
    const aw = o.armW ?? 0.07;
    const ah = o.bodyH * 0.85;
    for (const s of [-1, 1]) {
      parts.push({ s: "b", p: [s * (o.bodyW / 2 + aw / 2), bt - ah / 2 - 0.02, 0], z: [aw, ah, o.flat ? 0.04 : aw], c: o.top });
      parts.push({ s: "b", p: [s * (o.bodyW / 2 + aw / 2), bt - ah - 0.02, 0], z: [aw * 1.05, aw * 1.05, o.flat ? 0.04 : aw * 1.05], c: o.skin });
    }
  }
  parts.push({ s: o.headShape, p: [0, hy, 0], z: [hw, hw, hd], c: o.skin });
  if (!o.noEyes) {
    const ey = hy + hw * 0.04;
    for (const s of [-1, 1]) {
      if (o.bigEyes) {
        parts.push({ s: "s", p: [s * hw * 0.22, ey, hd / 2 - 0.01], z: [hw * 0.26, hw * 0.3, hw * 0.16], c: "#ffffff" });
        parts.push({ s: "s", p: [s * hw * 0.22, ey, hd / 2 + 0.03], z: [hw * 0.12, hw * 0.14, hw * 0.08], c: DARK });
      } else {
        parts.push({ s: "b", p: [s * hw * 0.22, ey, hd / 2 + 0.005], z: [hw * 0.1, hw * 0.13, 0.02], c: o.eye ?? DARK });
      }
    }
  }
  parts.push(...hairParts(o, a));
  parts.push(...accParts(o, a));
  return parts;
}

const base: Omit<PersonSpec, "skin" | "top" | "bottom" | "shoe"> = {
  headW: 0.26,
  headShape: "b",
  bodyW: 0.3,
  bodyH: 0.5,
  bodyD: 0.18,
  bodyShape: "b",
  legH: 0.4,
  legW: 0.1,
};
const P = (o: Partial<PersonSpec> & Pick<PersonSpec, "skin" | "top" | "bottom">): PersonSpec => ({ ...base, shoe: "#2b2230", ...o });

const chibi = { headW: 0.5, headShape: "s" as Shape, bodyW: 0.26, bodyH: 0.3, bodyD: 0.18, bodyShape: "s" as Shape, legH: 0.2, legW: 0.1, bigEyes: false };
const tall = { headW: 0.19, bodyW: 0.22, bodyH: 0.7, bodyD: 0.13, legH: 0.7, legW: 0.07, armW: 0.05 };
const voxel = { headW: 0.34, bodyW: 0.34, bodyH: 0.4, bodyD: 0.26, legH: 0.3, legW: 0.15, armW: 0.12 };
const clay = { headW: 0.4, headShape: "s" as Shape, bodyW: 0.38, bodyH: 0.4, bodyD: 0.34, bodyShape: "s" as Shape, legH: 0.18, legW: 0.15, legShape: "s" as Shape, bigEyes: true, armW: 0.1 };
const paper = { headW: 0.3, bodyW: 0.34, bodyH: 0.5, legH: 0.42, legW: 0.1, flat: true, armW: 0.07 };
const bot = { headW: 0.3, bodyW: 0.34, bodyH: 0.42, bodyD: 0.26, legH: 0.3, legW: 0.09, armW: 0.08, noEyes: true };
const animal = { headW: 0.34, headShape: "s" as Shape, bodyW: 0.3, bodyH: 0.4, bodyD: 0.22, bodyShape: "s" as Shape, legH: 0.28, legW: 0.1 };

export const STYLES: Style[] = [
  {
    n: 1,
    name: "Chibi Classic",
    note: "Huge round heads on tiny bodies. Friendly and easy to read from far away.",
    bg: "#3a2d4a",
    people: [
      P({ ...chibi, skin: "#f1c9a5", top: "#e07a5f", bottom: "#3d405b", hair: { kind: "short", c: "#4a2c2a" } }),
      P({ ...chibi, skin: "#8d5a3b", top: "#2f4858", bottom: "#1f2d38", hair: { kind: "bun", c: "#15100f" }, acc: [{ k: "tie", c: "#e9c46a" }] }),
      P({ ...chibi, skin: "#e8b98f", top: "#7a9e7e", bottom: "#4b5d52", hair: { kind: "bob", c: "#c9a227" }, acc: [{ k: "glasses", c: "#222" }] }),
    ],
  },
  {
    n: 2,
    name: "Tall Gallery",
    note: "Long, thin figures with small heads. Elegant, like people in a fashion sketch.",
    bg: "#2d3b4a",
    people: [
      P({ ...tall, skin: "#d9a07a", top: "#c1121f", bottom: "#222831", hair: { kind: "long", c: "#2b1b17" }, acc: [{ k: "scarf", c: "#f2e3c6" }] }),
      P({ ...tall, skin: "#6b4430", top: "#ececec", bottom: "#37474f", hair: { kind: "none", c: "#000" }, acc: [{ k: "tie", c: "#c1121f" }, { k: "glasses", c: "#111" }] }),
      P({ ...tall, skin: "#f3d2b3", top: "#264653", bottom: "#2a9d8f", hair: { kind: "spike", c: "#e76f51" } }),
    ],
  },
  {
    n: 3,
    name: "Voxel Blocks",
    note: "Everything is a cube, like a block-building game. Bold and chunky.",
    bg: "#35503b",
    people: [
      P({ ...voxel, skin: "#e0ac85", top: "#3a86ff", bottom: "#1d3557", hair: { kind: "short", c: "#6b3e26" } }),
      P({ ...voxel, skin: "#9a6a4b", top: "#ffbe0b", bottom: "#5c4033", hair: { kind: "cap", c: "#d62828" }, acc: [{ k: "belt", c: "#222" }] }),
      P({ ...voxel, skin: "#f6d7b8", top: "#8338ec", bottom: "#3a0ca3", hair: { kind: "long", c: "#10002b" } }),
    ],
  },
  {
    n: 4,
    name: "Clay Blobs",
    note: "Squashy spheres with big googly eyes, like claymation. Soft and a little silly.",
    bg: "#5a4636",
    people: [
      P({ ...clay, skin: "#f4b6a0", top: "#ff7b54", bottom: "#a14a3a", hair: { kind: "short", c: "#5b3a29" } }),
      P({ ...clay, skin: "#b9cf8f", top: "#6a994e", bottom: "#386641", hair: { kind: "bun", c: "#2d3a1f" } }),
      P({ ...clay, skin: "#a8c7f0", top: "#4361ee", bottom: "#3a0ca3", hair: { kind: "spike", c: "#f72585" } }),
    ],
  },
  {
    n: 5,
    name: "Apron Crew",
    note: "Realistic proportions. Aprons and caps so they read as cafe staff at once.",
    bg: "#4a3a2e",
    people: [
      P({ skin: "#e8b98f", top: "#f2e3c6", bottom: "#3d2b1f", hair: { kind: "cap", c: "#8d5524" }, acc: [{ k: "apron", c: "#bc6c25" }] }),
      P({ skin: "#7b4b32", top: "#fefae0", bottom: "#283618", hair: { kind: "bun", c: "#120b08" }, acc: [{ k: "apron", c: "#606c38" }, { k: "badge", c: "#e9c46a" }] }),
      P({ skin: "#f5d5b8", top: "#dda15e", bottom: "#432818", hair: { kind: "short", c: "#a47148" }, acc: [{ k: "apron", c: "#6f1d1b" }, { k: "glasses", c: "#222" }] }),
    ],
  },
  {
    n: 6,
    name: "Hoodie Streetwear",
    note: "Hoodies, beanies and headsets. Looks like a young dev team.",
    bg: "#2b2d42",
    people: [
      P({ skin: "#d19a73", top: "#ef476f", bottom: "#22223b", hair: { kind: "beanie", c: "#118ab2" }, acc: [{ k: "headset", c: "#222" }] }),
      P({ skin: "#6f4a35", top: "#06d6a0", bottom: "#2b2d42", hair: { kind: "spike", c: "#0b090a" }, acc: [{ k: "glasses", c: "#ffd166" }] }),
      P({ skin: "#f3d6bb", top: "#8d99ae", bottom: "#1d1e2c", hair: { kind: "bob", c: "#7209b7" }, acc: [{ k: "headset", c: "#ef476f" }, { k: "scarf", c: "#ffd166" }] }),
    ],
  },
  {
    n: 7,
    name: "Uniform Corps",
    note: "Matching blazers and ties, each with a different rank colour. Neat and formal.",
    bg: "#283347",
    people: [
      P({ skin: "#e3b48c", top: "#1b3a5c", bottom: "#101a28", hair: { kind: "cap", c: "#1b3a5c" }, acc: [{ k: "tie", c: "#e63946" }, { k: "badge", c: "#ffd60a" }] }),
      P({ skin: "#8a5a40", top: "#5c1a1b", bottom: "#1a0f10", hair: { kind: "short", c: "#0d0d0d" }, acc: [{ k: "tie", c: "#ffd60a" }, { k: "badge", c: "#ffd60a" }, { k: "belt", c: "#ffd60a" }] }),
      P({ skin: "#f1ccaa", top: "#2d6a4f", bottom: "#12261d", hair: { kind: "bob", c: "#d4a373" }, acc: [{ k: "tie", c: "#f1faee" }, { k: "glasses", c: "#222" }] }),
    ],
  },
  {
    n: 8,
    name: "Animal Baristas",
    note: "A fox, a bear and a cat in aprons. Ears, snouts and tails.",
    bg: "#3b4a3a",
    people: [
      P({ ...animal, skin: "#e76f51", top: "#f2e3c6", bottom: "#a8442a", acc: [{ k: "ears", c: "#e76f51", inner: "#f4d6c8" }, { k: "snout", c: "#f8e6d4", nose: "#222" }, { k: "tail", c: "#e76f51" }, { k: "apron", c: "#588157" }] }),
      P({ ...animal, headW: 0.4, bodyW: 0.38, skin: "#8d6e4f", top: "#bc4749", bottom: "#5b4631", acc: [{ k: "ears", c: "#8d6e4f", inner: "#c9a97f" }, { k: "snout", c: "#c9a97f", nose: "#222" }, { k: "tail", c: "#8d6e4f" }, { k: "tie", c: "#ffd166" }] }),
      P({ ...animal, skin: "#9aa5b1", top: "#4a4e69", bottom: "#2b2d42", acc: [{ k: "ears", c: "#9aa5b1", inner: "#f4a6b8" }, { k: "snout", c: "#e5e9ee", nose: "#f4a6b8" }, { k: "tail", c: "#9aa5b1" }, { k: "scarf", c: "#f2e3c6" }] }),
    ],
  },
  {
    n: 9,
    name: "Tin Robots",
    note: "Boxy machines with visors and antennas. Each model has its own colour.",
    bg: "#1f2a37",
    people: [
      P({ ...bot, skin: "#aab4bf", top: "#4cc9f0", bottom: "#6c7a89", shoe: "#3a4654", acc: [{ k: "visor", c: "#7dffb2" }, { k: "antenna", c: "#6c7a89" }] }),
      P({ ...bot, headW: 0.36, bodyW: 0.44, bodyH: 0.5, skin: "#c9a66b", top: "#b5651d", bottom: "#7a5a2a", shoe: "#3a2a15", acc: [{ k: "visor", c: "#ffb703" }, { k: "badge", c: "#ffb703" }] }),
      P({ ...bot, headW: 0.26, bodyW: 0.26, skin: "#e0e6ed", top: "#f4acb7", bottom: "#9d8189", shoe: "#4a4a58", acc: [{ k: "visor", c: "#ff5d73" }, { k: "antenna", c: "#9d8189" }, { k: "belt", c: "#ff5d73" }] }),
    ],
  },
  {
    n: 10,
    name: "Paper Cutouts",
    note: "Flat, paper-thin figures with bold shapes, like a pop-up book.",
    bg: "#4a3f35",
    people: [
      P({ ...paper, skin: "#f2c6a0", top: "#e63946", bottom: "#1d3557", hair: { kind: "short", c: "#3d2b1f" }, acc: [{ k: "scarf", c: "#f1faee" }] }),
      P({ ...paper, skin: "#a9714b", top: "#f4a261", bottom: "#264653", hair: { kind: "long", c: "#1a1110" }, acc: [{ k: "glasses", c: "#222" }] }),
      P({ ...paper, skin: "#fbe0c3", top: "#2a9d8f", bottom: "#e9c46a", hair: { kind: "bun", c: "#9c6644" }, acc: [{ k: "apron", c: "#f1faee" }] }),
    ],
  },
];
