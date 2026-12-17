// The blueprint look belongs to the agent only: while an agent is busy its own body is blueprint
// (see-through blue shapes with white edge lines). The room around it stays pixel.
// These pure functions decide when, and how the figure switches between pixel and blueprint.
// No three.js here, so they can be unit tested on their own.

import type { CharacterState } from "./characterState";

// Is the agent's own body blueprint? Yes while it is busy (working or away), and also while it is still walking
// back to its desk: it only turns back to pixel style once it sits down, so "pixel again" means "done".
export function isAgentBlueprint(state: CharacterState, atDesk: boolean): boolean {
  if (state === "working" || state === "away") return true;
  return state === "back_with_results" && !atDesk;
}

// How the figure switches between pixel and blueprint (prototype only, chosen with `?fx=`):
// "scan"  = a horizontal line moves up the body, parts it has passed have switched;
// "sweep" = a vertical line moves across the body, left to right on screen;
// "off"   = instant switch.
// Inspired by the clean lab feel of Portal. Own shapes and colours; nothing copied from the games.
export type FxMode = "scan" | "sweep" | "off";
export const FX_MODES: FxMode[] = ["scan", "sweep", "off"];
export const FX_SECONDS = 0.8; // time for the line to cross the body
export const FX_STEPS = 8; // the line moves in this many jumps, so it reads as pixel steps

export function parseFx(value: string | null): FxMode {
  return FX_MODES.find((m) => m === value) ?? "scan";
}

// Round the line's progress (0 to 1) to the nearest step.
export function quantizeFront(front: number): number {
  return Math.round(Math.min(1, Math.max(0, front)) * FX_STEPS) / FX_STEPS;
}

// The moving line is a cutting plane. A plane is a normal (a direction, here a unit vector) `n` and a number `c`:
// a point x is kept when n . x + c >= 0. One plane keeps the pixel side of the figure, the other keeps the blueprint side.
// Both are drawn at once, each cut by its plane, so the figure is split exactly along the line (not part by part).
export type CutPlane = { n: [number, number, number]; c: number };
export type Cut = {
  pixel: CutPlane;
  blueprint: CutPlane;
  pixelVisible: boolean;
  line: [number, number, number]; // where to draw the bright line (world position)
};

// The line travels along an axis: up (scan), or left to right on screen (sweep: the direction (1, 0, -1) on the floor
// plan for the fixed three-quarter camera). `front` is 0 to 1, `feet` is where the figure stands on the floor.
// Going to blueprint: behind the line is blueprint, ahead is pixel. Going to pixel: the other way round.
// At front = 1 the line is past the whole body (about 1.4 m tall and 0.7 m wide) and the change is finished.
export function cutPlanes(mode: FxMode, front: number, toBlueprint: boolean, feet: { x: number; z: number }): Cut {
  const sweep = mode === "sweep";
  const a: [number, number, number] = sweep ? [Math.SQRT1_2, 0, -Math.SQRT1_2] : [0, 1, 0];
  const offset = sweep ? front * 0.7 - 0.35 : front * 1.4;
  const at = sweep ? (feet.x - feet.z) * Math.SQRT1_2 : 0; // the axis value at the feet
  const level = at + offset;
  const behind: CutPlane = { n: [-a[0], -a[1], -a[2]], c: level };
  const ahead: CutPlane = { n: a, c: -level };
  return {
    pixel: toBlueprint ? ahead : behind,
    blueprint: toBlueprint ? behind : ahead,
    pixelVisible: !(toBlueprint && front >= 1),
    line: sweep ? [feet.x + a[0] * offset, 0.65, feet.z + a[2] * offset] : [feet.x, offset, feet.z],
  };
}

// Which blueprint look the agent has (prototype only, chosen with `?bp=`):
// "real"  = a realistic technical drawing at full screen resolution (crisp thin lines, grid, dashed hidden lines);
// "pixel" = the first version: blue shapes and white edge lines drawn inside the pixel canvas.
export type BpLook = "real" | "pixel";
export const BP_LOOKS: BpLook[] = ["real", "pixel"];

export function parseBpLook(value: string | null): BpLook {
  return BP_LOOKS.find((m) => m === value) ?? "real";
}
