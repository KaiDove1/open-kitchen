import type { CharacterState } from "./characterState.ts";

export type Sway = { lift: number; nod: number; roll: number };

export const STILL: Sway = { lift: 0, nod: 0, roll: 0 };

export function agentSway(state: CharacterState, walking: boolean, seconds: number, phase: number): Sway {
  const t = seconds + phase;
  if (walking) return { lift: 0.05 * Math.abs(Math.sin(t * 9)), nod: 0, roll: 0.04 * Math.sin(t * 4.5) };
  if (state === "working") return { lift: 0.012 * Math.sin(t * 10), nod: 0.05 * Math.sin(t * 5.5), roll: 0 };
  return { lift: 0.008 * Math.sin(t * 1.3), nod: 0, roll: 0.02 * Math.sin(t * 1.1) };
}
