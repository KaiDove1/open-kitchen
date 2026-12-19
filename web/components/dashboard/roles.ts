import { CAFE_APPEARANCE } from "@/lib/cafe/appearance";
import type { CafeRole } from "@/lib/contracts/cafe";
import { cafeCharacterColor } from "@/lib/theme";

export function roleColor(role: CafeRole): string {
  return cafeCharacterColor.outfit[CAFE_APPEARANCE[role].outfitColour];
}

export function agentColor(agent: string): string {
  if (agent === "scout") return roleColor("scout_1");
  if (agent in CAFE_APPEARANCE) return roleColor(agent as CafeRole);
  return "#9ca3af";
}
