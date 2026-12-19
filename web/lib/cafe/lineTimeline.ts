import { pathLength, pointAlongPath, type FloorPoint } from "./walk";
import type { CharacterState } from "./characterState";
import type { CafeBuildingId } from "../contracts/cafe";

export const LINE_CYCLE_SECONDS = 28;
export const LINE_WALK_SPEED = 1.5;

const LINE_DESTINATION: CafeBuildingId = "web";
const OUT_AT = 4;
const AWAY_FOR = 9;
const BACK_FOR = 3;

export type LineAgentFrame = {
  state: CharacterState;
  point: FloorPoint & { heading: number };
  walking: boolean;
  destination?: CafeBuildingId | null;
};

const WORKING_WINDOWS: Record<string, [number, number]> = {
  manager: [3, 14],
  analyst: [10, 22],
  menu: [18, 26],
};

export function lineFrame(role: string, seconds: number, path: FloorPoint[]): LineAgentFrame {
  const t = ((seconds % LINE_CYCLE_SECONDS) + LINE_CYCLE_SECONDS) % LINE_CYCLE_SECONDS;
  const seat = path[0];
  if (role === "scout_2") {
    const length = pathLength(path);
    const walk = length / LINE_WALK_SPEED;
    const outEnd = OUT_AT + walk;
    const backStart = outEnd + AWAY_FOR;
    const backEnd = backStart + walk;
    if (t < OUT_AT) return { state: "idle", point: { ...seat, heading: 0 }, walking: false };
    if (t < outEnd) return { state: "away", point: pointAlongPath(path, (t - OUT_AT) * LINE_WALK_SPEED), walking: true };
    if (t < backStart) return { state: "away", point: pointAlongPath(path, length), walking: false, destination: LINE_DESTINATION };
    if (t < backEnd) {
      const p = pointAlongPath(path, length - (t - backStart) * LINE_WALK_SPEED);
      return { state: "away", point: { ...p, heading: p.heading + Math.PI }, walking: true };
    }
    const state: CharacterState = t < backEnd + BACK_FOR ? "back_with_results" : "idle";
    return { state, point: { ...seat, heading: 0 }, walking: false };
  }
  const window = WORKING_WINDOWS[role];
  const working = window ? t >= window[0] && t < window[1] : false;
  return { state: working ? "working" : "idle", point: { ...seat, heading: 0 }, walking: false };
}
