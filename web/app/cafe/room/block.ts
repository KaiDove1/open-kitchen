import type { CafeBuildingId } from "@/lib/contracts/cafe";
import { COLOURS, type ColourName } from "./colours";

export type Vec3 = [number, number, number];

// A room is a list of blocks: plain data, one entry per box or cylinder.
// `Blocks.tsx` draws the whole list with a few instanced meshes (a handful of draw calls for the entire room).
export type Block = {
  at: Vec3; // centre, world metres
  size: Vec3; // boxes: width, height, depth. cylinders: diameter x, height, diameter z
  colour: ColourName;
  shape: "box" | "cyl";
  glass: boolean; // see-through
  turn: number; // spin around the up axis
  tilt: number; // lean around x (a laptop lid)
  roll: number; // lean around z (a roof)
  accent?: CafeBuildingId;
};

// A Pen draws blocks relative to a spot and a turn, so a chair is written once and placed many times.
// pen.at(x, y, z, turn) gives a new pen standing there, turned by `turn` (0 faces +z).
export class Pen {
  constructor(
    readonly list: Block[] = [],
    readonly x = 0,
    readonly y = 0,
    readonly z = 0,
    readonly turn = 0,
    readonly accent?: CafeBuildingId,
  ) {}

  at(x: number, y: number, z: number, turn = 0): Pen {
    const [wx, wz] = this.rotate(x, z);
    return new Pen(this.list, this.x + wx, this.y + y, this.z + wz, this.turn + turn, this.accent);
  }

  accented(id: CafeBuildingId): Pen {
    return new Pen(this.list, this.x, this.y, this.z, this.turn, id);
  }

  private rotate(x: number, z: number): [number, number] {
    const c = Math.cos(this.turn);
    const s = Math.sin(this.turn);
    return [x * c + z * s, -x * s + z * c];
  }

  private add(shape: Block["shape"], at: Vec3, size: Vec3, colour: ColourName, glass: boolean, tilt: number, roll: number) {
    const [wx, wz] = this.rotate(at[0], at[2]);
    const block: Block = { at: [this.x + wx, this.y + at[1], this.z + wz], size, colour, shape, glass, turn: this.turn, tilt, roll };
    if (this.accent) block.accent = this.accent;
    this.list.push(block);
  }

  box(at: Vec3, size: Vec3, colour: ColourName, tilt = 0, roll = 0) { this.add("box", at, size, colour, false, tilt, roll); }
  cyl(at: Vec3, size: Vec3, colour: ColourName) { this.add("cyl", at, size, colour, false, 0, 0); }
  glassBox(at: Vec3, size: Vec3, colour: ColourName = "glass") { this.add("box", at, size, colour, true, 0, 0); }
  glassCyl(at: Vec3, size: Vec3, colour: ColourName = "glass") { this.add("cyl", at, size, colour, true, 0, 0); }

  // A box described by its two corners on x and z, sitting between heights y0 and y1 (handy for walls and counters).
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: ColourName) {
    this.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], colour);
  }
}

export function placeScaled(list: Block[], scale: number, to: Vec3, turn = 0): Block[] {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return list.map((b) => {
    const x = b.at[0] * scale;
    const z = b.at[2] * scale;
    return {
      ...b,
      at: [to[0] + x * c + z * s, to[1] + b.at[1] * scale, to[2] - x * s + z * c],
      size: [b.size[0] * scale, b.size[1] * scale, b.size[2] * scale],
      turn: b.turn + turn,
    };
  });
}

export const hex = (c: ColourName) => COLOURS[c];
