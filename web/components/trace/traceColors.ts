import type { CafeRole } from "@/lib/contracts/cafe";
import { CAFE_APPEARANCE } from "@/lib/cafe/appearance";
import { cafeCharacterColor, cafeReplayColor, palette } from "@/lib/theme";
import type { TraceState } from "@/lib/trace/trace";

export function roleColor(agent: string, nth = 1): string {
  const role: CafeRole | null =
    agent === "scout" ? (`scout_${Math.min(Math.max(nth, 1), 3)}` as CafeRole) : agent in CAFE_APPEARANCE ? (agent as CafeRole) : null;
  if (!role) return palette.accent;
  return cafeCharacterColor.outfit[CAFE_APPEARANCE[role].outfitColour];
}

export function nthOfLabel(label: string): number {
  const n = Number(label.split(" ").pop());
  return Number.isFinite(n) ? n : 1;
}

export const errorColor = cafeReplayColor.error;

export const STATE_TEXT: Record<TraceState, string> = {
  pending: "not started",
  running: "running",
  done: "done",
  error: "error",
};
