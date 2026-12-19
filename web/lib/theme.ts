// Shared palette and spacing for the ops view, the /crew page and (where it fits) the cafe view.
// Owned by web-architect. Read by web-ui and cafe-3d. Change a colour here, not in a page.

import type { CafeAccessory, CafeHairColour, CafeOutfitColour, CafeSkinTone } from "./contracts/cafeLook.ts";
import type { CafeBuildingId, CafeRole } from "./contracts/cafe.ts";

export const palette = {
  paper: "#ffffff", // page background (light)
  paperDark: "#0a0a0a", // page background (dark), matches globals.css
  ink: "#171717", // main text (light)
  inkDark: "#ededed", // main text (dark)
  muted: "#6b7280", // secondary text, borders
  line: "#d1d5db", // thin lines and card borders
  accent: "#2563eb", // links and focus rings
} as const;

// Status colours. Blue and orange stay apart for most colour-blind viewers; always show the word too.
export const statusColor = {
  working: "#ea580c", // orange, with a slow pulse
  recent: "#2563eb", // blue
  idle: "#9ca3af", // grey
} as const;

// Mission status colours for the ops view (keys = MissionStatus in lib/contracts/ops.ts). Always show the word too.
export const missionStatusColor = {
  queued: "#9ca3af", // grey: waiting for the worker
  running: "#ea580c", // orange, same as a working crew member
  waiting_approval: "#ca8a04", // dark yellow
  done: "#16a34a", // green
  failed: "#dc2626", // red
  cancelled: "#6b7280", // dark grey
} as const;

// Price plan (step 7): the change column and the flag chips. Always show the signed amount or the flag text too;
// colour is a hint only. "up" is not "bad": a raise can be what the plan wants.
export const priceChangeColor = {
  up: "#ea580c", // orange: proposed above today
  down: "#2563eb", // blue: proposed below today
  same: "#6b7280", // grey: no change
  flag: "#ca8a04", // dark yellow chip for flags such as "above market"
} as const;

// Forecast and draft panels (step 8). Badges always show their word too; colour is a hint only.
export const findingBadgeColor = {
  template: "#92400e", // dark amber (about 7:1 with white text): the draft's paragraph came from the template
  private: "#7c3aed", // violet: "private" tag on the forecast (business sales volume, ops page only)
} as const;

// Check and Approval panels (step 9; keys = CheckVerdict and ApprovalStatus in lib/contracts/ops.ts).
// Always show the word too (CHECK_VERDICT_LABELS, the approval status); colour is a hint only.
export const checkVerdictColor = {
  passed: "#16a34a", // green, same as a done mission
  retry: "#ea580c", // orange: still working
  needs_human: "#dc2626", // red
} as const;

export const approvalStatusColor = {
  pending: "#ca8a04", // dark yellow, same as a waiting_approval mission
  approved: "#16a34a", // green
  rejected: "#6b7280", // dark grey, same as a cancelled mission
} as const;

// Replay map (step 11, D-040; keys follow PinPlacement and PinState in lib/contracts/replay.ts). Also the cafe
// wall map in step 12. The legend always says what a hollow or faded pin means; colour is a hint only.
export const replayMapColor = {
  land: "#f3f4f6", // Virginia and DC fill
  outline: "#6b7280", // state and DC border
  pin: "#2563eb", // solid pin at a known city (same blue as accent)
  pinApproximate: "#2563eb", // same colour, drawn hollow (stroke only) at a region centre
  fadedOpacity: 0.3, // a pin merged away as a duplicate
} as const;

// Cafe view of a replay (step 12, D-041). The room's own colours stay in web/app/styles/artStyles.ts (pixel
// palette); these are the replay overlays drawn on top of it, shared by the canvas and the HTML staff list.
// Wall-map pins use replayMapColor above (one instanced mesh: a faded pin mixes pin towards land by fadedOpacity;
// an approximate pin is drawn smaller, since one instanced mesh cannot be hollow). Always show the word too.
export const cafeReplayColor = {
  handoffLine: "#2563eb", // plain three.js line between desks (same blue as accent and pins)
  error: "#dc2626", // red mark over an errored character, red bubble border, red text in the staff list
  selected: "#ffe066", // pal_glow: ring under the selected character, outline of the selected staff-list button
  bubbleBg: "#ffffff", // speech bubble (HTML over the canvas), same as /cafe
  bubbleInk: "#2d1e2f", // pal_dark
} as const;

// The public demo's "made-up data" banner (step 13, D-042). Violet, so it is not mistaken for a warning (orange) or
// an error (red). Set the ink too: the banner stays light in dark mode, like the cafe bubble.
export const demoColor = {
  bannerEdge: "#7c3aed",
  bannerBg: "#f5f3ff",
  bannerInk: "#171717", // palette.ink
} as const;

export const cafeLightingColor = {
  nightBackground: "#140f1f",
  nightWindow: "#1c2a4a",
  lampGlow: "#ffd27a",
  nightLight: "#ffb36b",
  switchPlate: "#f2ede4",
} as const;

export const cafeCharacterColor = {
  skin: {
    tone1: "#f6d7b8",
    tone2: "#f1c9a5",
    tone3: "#e0ac85",
    tone4: "#c68a62",
    tone5: "#8d5a3b",
    tone6: "#5e3a26",
  },
  hair: {
    black: "#15100f",
    darkBrown: "#3d2b1f",
    brown: "#6b3e26",
    auburn: "#8c3b1e",
    blonde: "#d4a94f",
    grey: "#9a9a9a",
  },
  outfit: {
    sage: "#7a9e7e",
    navy: "#2f4858",
    rust: "#bc6c25",
    mustard: "#e9c46a",
    plum: "#6d3b5e",
    teal: "#2a9d8f",
    cream: "#f2e3c6",
    charcoal: "#3d405b",
    berry: "#c1416b",
    sky: "#5fa8d3",
  },
  accessory: {
    glasses: "#222222",
    headset: "#2b2d42",
    scarf: "#e07a5f",
    apron: "#606c38",
    tie: "#c1121f",
    badge: "#ffd166",
  },
} as const satisfies {
  skin: Record<CafeSkinTone, string>;
  hair: Record<CafeHairColour, string>;
  outfit: Record<CafeOutfitColour, string>;
  accessory: Record<Exclude<CafeAccessory, "none">, string>;
};

export const cafeRoleColor = {
  manager: "#4b4fa8",
  scout_1: "#56b4e9",
  scout_2: "#009e73",
  scout_3: "#9bbf3a",
  menu: "#8a63d2",
  analyst: "#2f6fbf",
  pricer: "#3fb8c8",
  forecaster: "#4f9a4f",
  drafter: "#b05fc0",
  checker: "#1f7a7a",
} as const satisfies Record<CafeRole, string>;

export const cafeBuildingAccent = {
  square: "#5f7fa8",
  web: "#6f9f78",
  weather: "#4f9fb8",
  calendar: "#9b7bb0",
  phone: "#a0ad4a",
} as const satisfies Record<CafeBuildingId, string>;

// Light tints for the lanes of the crew map.
export const groupTint = {
  main: "#f3f4f6",
  plan: "#fef3c7",
  web: "#e0f2fe",
  check: "#dcfce7",
  record: "#ede9fe",
  other: "#f5f5f4",
} as const;

// Spacing scale in pixels. Use these steps instead of one-off numbers.
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;

export const radius = { sm: 4, md: 8 } as const;

export const cafeUi = {
  bar: "#0b0b0c",
  surface: "#141416",
  surfaceRaised: "#1c1c1f",
  border: "#2e2e33",
  text: "#f4f4f5",
  textMuted: "#a1a1aa",
  hover: "#26262b",
  focus: "#8ab4ff",
  segmentOn: "#f4f4f5",
  segmentOnText: "#0b0b0c",
  status: {
    working: "#fb923c",
    away: "#60a5fa",
    back_with_results: "#4ade80",
    idle: "#a1a1aa",
    error: "#f87171",
  },
} as const;
