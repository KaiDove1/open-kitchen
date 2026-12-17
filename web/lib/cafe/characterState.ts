// The four states a cafe character can be in (docs/CAFE_VIEW.md section 4).
// The events-to-state module (step 12.4) will return these same names, so the 3D only ever draws one of them.

export const CHARACTER_STATES = ["idle", "working", "away", "back_with_results"] as const;

export type CharacterState = (typeof CHARACTER_STATES)[number];

// Plain-words label for buttons and the detail panel.
export const STATE_LABEL: Record<CharacterState, string> = {
  idle: "Idle",
  working: "Working",
  away: "Away",
  back_with_results: "Back with results",
};
