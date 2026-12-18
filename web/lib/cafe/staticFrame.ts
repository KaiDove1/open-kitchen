import { CAFE_ROLES, CAFE_ROLE_LABELS } from "../contracts/cafe.ts";
import type { CafeCharacterFrame, CafeFrame, CafeRole } from "../contracts/cafe.ts";
import type { HandoffAgent } from "../contracts/replay.ts";
import type { CharacterState } from "./characterState.ts";

const agentOf = (role: CafeRole): HandoffAgent => (role.startsWith("scout") ? "scout" : (role as HandoffAgent));

export function staticCafeFrame(
  states: Partial<Record<CafeRole, CharacterState>>,
  bubble: { role: CafeRole; text: string } | null = null,
): CafeFrame {
  const characters: CafeCharacterFrame[] = CAFE_ROLES.map((role) => ({
    role,
    label: CAFE_ROLE_LABELS[role],
    agent: agentOf(role),
    taskId: null,
    state: states[role] ?? "idle",
    walk: null,
    errored: false,
    seen: true,
    lastEventId: null,
    lastSummary: null,
    destination: null,
    leg: null,
    trip: [],
  }));
  return {
    shownCount: 0,
    characters,
    pins: [],
    bubble: bubble ? { role: bubble.role, eventId: "static", text: bubble.text, error: false } : null,
    handoff: null,
    missionEnded: false,
  };
}
