// Pure layout for the crew map: node positions from lane and order. No DOM measuring.
import type { CrewGroup, CrewMember } from "@/lib/contracts/crew";

export const NODE_W = 180;
export const NODE_H = 64;
const GAP_X = 56;
const GAP_Y = 28;
const PAD = 16;
const MAIN_BAND = NODE_H + 72; // room for main above the lanes, with arrows

export const LANES: Exclude<CrewGroup, "main">[] = ["plan", "web", "check", "record", "other"];

export type NodePos = { x: number; y: number; w: number; h: number };
export type LaneBox = { group: CrewGroup; x: number; y: number; w: number; h: number };
export type CrewLayout = {
  width: number;
  height: number;
  pos: Record<string, NodePos>;
  lanes: LaneBox[];
};

export function layoutCrew(members: CrewMember[]): CrewLayout {
  const lanes = LANES.filter((g) => members.some((m) => m.group === g));
  const pos: Record<string, NodePos> = {};
  const laneBoxes: LaneBox[] = [];
  const colW = NODE_W + 2 * PAD;
  let maxRows = 1;

  lanes.forEach((g, col) => {
    const list = members.filter((m) => m.group === g).sort((a, b) => a.order - b.order);
    maxRows = Math.max(maxRows, list.length);
    const laneX = PAD + col * (colW + GAP_X);
    list.forEach((m, row) => {
      pos[m.name] = {
        x: laneX + PAD,
        y: MAIN_BAND + 28 + row * (NODE_H + GAP_Y),
        w: NODE_W,
        h: NODE_H,
      };
    });
    laneBoxes.push({
      group: g,
      x: laneX,
      y: MAIN_BAND,
      w: colW,
      h: 28 + list.length * (NODE_H + GAP_Y) + PAD - GAP_Y,
    });
  });

  const width = Math.max(PAD * 2 + lanes.length * colW + Math.max(0, lanes.length - 1) * GAP_X, colW + 2 * PAD);
  const main = members.find((m) => m.group === "main");
  if (main) pos[main.name] = { x: (width - NODE_W) / 2, y: PAD, w: NODE_W, h: NODE_H };
  const height = MAIN_BAND + 28 + maxRows * (NODE_H + GAP_Y) + PAD;
  return { width, height, pos, lanes: laneBoxes };
}

// Point where a line from the centre of a box towards (tx, ty) leaves the box.
export function edgePoint(box: NodePos, tx: number, ty: number): { x: number; y: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const s = Math.min(
    dx === 0 ? Infinity : box.w / 2 / Math.abs(dx),
    dy === 0 ? Infinity : box.h / 2 / Math.abs(dy),
  );
  return { x: cx + dx * s, y: cy + dy * s };
}
