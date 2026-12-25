// Shapes for the cafe view of a replay (step 12, D-041): the "Cafe view" side of the toggle on /ops/[id]/replay.
// The 3D room is a picture of ONE thing: what each character is doing at replay time t. A pure module
// (web/lib/cafe/cafeTimeline.ts, owner cafe-3d) turns a ReplayBundle into that answer; the canvas, the HTML staff
// list and the agent panel only draw it. Same clock, controls and data as the ops view: no second clock, no fetch.
// Node-safe: types, `as const` objects and small functions, no enums, so plain Node can import it in unit tests.
//
// Three rules:
// - Replay data only. Everything here is built from the ReplayBundle up to time t. The agent panel never reads
//   MissionDetailResponse: that is the END state (it would show results before they happen) and it holds private
//   forecast cup counts.
// - Text equivalent. The HTML staff list says in words what the canvas shows (one button per character, the
//   cafeStaffLine() text). Tests click the list, not the canvas.
// - Event-granular. A CafeFrame changes only when the number of shown events changes. The only things that move
//   between two events are walk progress and the handoff line's end, and the canvas works those out every animation
//   frame from tRef with walkProgress() and handoffVisible(), without a React render.

import type { ReactNode } from "react";
import type { CharacterState } from "../cafe/characterState.ts";
import { STATE_LABEL } from "../cafe/characterState.ts";
import type { AgentRole } from "../cafe/layout.ts";
import type { HandoffAgent, PinState, PlacedPin, ReplayEvent, ReplayMission, ReplaySpeed, ReplayTool } from "./replay.ts";
import { MISSION_STATUS_LABELS, type MissionStatus } from "./ops.ts";
import type { CafeAppearanceOverrides, CafeArtMode, CafeLightingMode, CafeLineTint } from "./cafeLook.ts";
import type { CafeCharacterMenuRequest } from "./cafeMenu.ts";

// ---- Characters -------------------------------------------------------------------------------------------------

// One character per seat in the room (web/lib/cafe/layout.ts: DESKS + MANAGER). The same 10 names.
export type CafeRole = AgentRole;

// Fixed order for the staff list, the panel and every per-character array: the manager, then the room's work flow.
export const CAFE_ROLES: readonly CafeRole[] = [
  "manager",
  "scout_1",
  "scout_2",
  "scout_3",
  "menu",
  "analyst",
  "pricer",
  "forecaster",
  "drafter",
  "checker",
];

// What the staff list, the panel and the canvas label call each character.
export const CAFE_ROLE_LABELS: Record<CafeRole, string> = {
  manager: "Manager",
  scout_1: "Scout 1",
  scout_2: "Scout 2",
  scout_3: "Scout 3",
  menu: "Menu agent",
  analyst: "Analyst",
  pricer: "Pricer",
  forecaster: "Forecaster",
  drafter: "Drafter",
  checker: "Checker",
};

// Which character an event belongs to (rules for buildCafeTimeline, cafe-3d):
// - agent "scout": scout_1, scout_2, scout_3 in the order each distinct taskId first appears among the events
//   (id order). A scout event with taskId null is scout_1. A 4th or later distinct scout task is scout_3 (the room
//   has three scout seats; the manager sends three).
// - agents "manager", "menu", "analyst", "pricer", "forecaster", "drafter", "checker": the role of the same name.
// - agent "owner" (approval_decided) and any unknown agent: no character. "owner"'s approval_decided still sets the
//   manager idle (docs/CAFE_VIEW.md section 5).
export const OUTSIDE_AGENTS = ["scout", "menu"] as const;

export const CAFE_BUILDING_IDS = ["square", "web", "weather", "calendar", "phone"] as const;
export type CafeBuildingId = (typeof CAFE_BUILDING_IDS)[number];

export const TOOL_BUILDINGS: Record<ReplayTool, CafeBuildingId | null> = {
  similar_past_events: "square",
  sales_for_event: "square",
  price_history: "square",
  drink_costs: "square",
  calendar: "calendar",
  weather_forecast: "weather",
  web_search: "web",
  web_fetch: "web",
  save_lead: null,
  save_menu_item: null,
  telegram: "phone",
};

export function toolBuilding(tool: ReplayTool | null | undefined): CafeBuildingId | null {
  return tool ? TOOL_BUILDINGS[tool] : null;
}

export const OUTSIDE_AGENT_BUILDING: Record<(typeof OUTSIDE_AGENTS)[number], CafeBuildingId> = {
  scout: "web",
  menu: "web",
};

export const BUILDING_SIGNS: Record<CafeBuildingId, string> = {
  square: "Square",
  web: "Web",
  weather: "Weather",
  calendar: "Calendar",
  phone: "Phone",
};

export type CafePoint = readonly [number, number, number];

export type CafeBuildingDocks = Partial<Record<CafeRole, CafePoint>>;

export type CafeBuildingSite = {
  at: CafePoint;
  facing: number;
  footprint: readonly [number, number];
  height: number;
  sign: CafePoint;
  path: readonly CafePoint[];
  docks?: CafeBuildingDocks;
};

export type CafeBuildingSites = Record<CafeBuildingId, CafeBuildingSite>;

export const BUILDING_VISITORS: Record<CafeBuildingId, readonly CafeRole[]> = {
  square: ["analyst", "forecaster", "pricer"],
  web: ["scout_1", "scout_2", "scout_3", "menu"],
  weather: ["forecaster"],
  calendar: ["analyst"],
  phone: ["manager"],
};

export const CAFE_DOCK = {
  minSpacingMetres: 0.8,
  maxPadHeight: 0.03,
  minSignHeight: 1.8,
} as const;

export function cafeBuildingStand(site: Pick<CafeBuildingSite, "path">): CafePoint {
  return site.path[site.path.length - 1];
}

export function cafeBuildingDock(site: Pick<CafeBuildingSite, "path" | "docks">, role: CafeRole): CafePoint {
  return site.docks?.[role] ?? cafeBuildingStand(site);
}

export const CAFE_CLOCK = {
  tickMs: 1000,
  testAttr: "data-clock",
  zoneAttr: "data-clock-zone",
  timeZone: "America/New_York",
} as const;

export type CafeClockHands = { hour: number; minute: number; second: number | null };
export type EasternClock = { hours: number; minutes: number; seconds: number; zone: "EST" | "EDT" };

const FULL_TURN = Math.PI * 2;

const easternFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: CAFE_CLOCK.timeZone,
  hourCycle: "h23",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  timeZoneName: "short",
});

export function easternClock(date: Date): EasternClock {
  const parts = Object.fromEntries(easternFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    hours: Number(parts.hour) % 24,
    minutes: Number(parts.minute),
    seconds: Number(parts.second),
    zone: parts.timeZoneName === "EDT" ? "EDT" : "EST",
  };
}

export function cafeClockHandsFrom(eastern: EasternClock, reducedMotion = false): CafeClockHands {
  const hours = eastern.hours % 12;
  const seconds = reducedMotion ? 0 : eastern.seconds;
  return {
    hour: ((hours + eastern.minutes / 60 + seconds / 3600) / 12) * FULL_TURN,
    minute: ((eastern.minutes + seconds / 60) / 60) * FULL_TURN,
    second: reducedMotion ? null : (seconds / 60) * FULL_TURN,
  };
}

export function cafeClockTextFrom(eastern: EasternClock): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(eastern.hours)}:${two(eastern.minutes)}`;
}

export function cafeClockHands(date: Date, reducedMotion = false): CafeClockHands {
  return cafeClockHandsFrom(easternClock(date), reducedMotion);
}

export function cafeClockText(date: Date): string {
  return cafeClockTextFrom(easternClock(date));
}

export type CafePlace = "seat" | CafeBuildingId;

export type CafeLeg = {
  from: CafePlace;
  to: CafePlace;
  startMs: number;
  endMs: number;
};

// Timing in REAL milliseconds (wall clock). The module multiplies by the replay speed to get replay ms.
export const CAFE_TIMING = {
  // A walk out or back takes min(walkRealMs x speed, replay ms until that character's next state change).
  // At 60x a quick scout can have a walk of 0 ms: it simply appears outside (or at its seat).
  walkRealMs: 2500,
  // A handoff line shows for handoffRealMs x speed replay ms after its event (or until a newer handoff replaces it).
  handoffRealMs: 2000,
} as const;

export const CAFE_LIMITS = {
  panelEvents: 20, // the agent panel lists at most this many of the character's newest shown events
} as const;

// ---- The front door (follow-up of 2026-12-17, Kai: "a door animation for when they open and close the door") -----
// The glass door in the left wall swings open while a walker passes it and closes behind them.
// How open it is (0 shut .. 1 fully open) is a pure function of replay time t, like walkProgress: doorOpenness() in
// web/lib/cafe/cafeTimeline.ts (cafe-3d). It is measured in METRES ALONG THE WALKER'S ROUTE, not in milliseconds:
// for every character with a walk in the frame, d = |walkProgress x route length - route distance to the door plane|
// (the door plane is the left wall, x = -FLOOR.width / 2). d <= fullOpenMetres: 1. Then it eases (smoothstep) to 0 at
// d = fullOpenMetres + easeMetres. The door shows the largest value over all characters.
// Why metres: the door stays in step with the walker at every speed (1x to 60x) and when scrubbing backwards, with no
// timer or saved state; a walk of 0 ms (a jump) never moves it; and it is shut whenever nobody is mid-walk, so it is
// shut at the start and the end of every replay. fullOpenMetres + easeMetres must stay <= 0.8 (the door plane to
// WP_OUTSIDE), so it is fully shut by the time an outgoing walker is hidden.
// Reduced motion (prefers-reduced-motion: reduce): any value above 0 shows as 1, so the door snaps open and shut with
// no swing. It does not stay still, because walkers would then pass through a closed glass door.
// Produced by: web-architect. Read by: cafe-3d (doorOpenness, CafeReplay), web-qa (unit and browser tests).
export const CAFE_DOOR = {
  fullOpenMetres: 0.3,
  easeMetres: 0.5,
  // Written by CafeReplay on the canvas wrapper ([data-testid=CAFE_TEST_IDS.canvas]) only when it flips:
  // "open" while doorOpenness > 0, else "closed". Lets a browser test (and Kai, in dev tools) see the door move.
  testAttr: "data-door",
  testOpen: "open",
  testClosed: "closed",
} as const;

// The value CafeReplay (cafe-3d) writes every animation frame and CafeRoom (cafe-builder) reads every animation frame
// to turn the door leaf: 0 shut .. 1 fully open. A ref, so the door moves with no React render.
// Produced by: cafe-3d (CafeReplay, useFrame). Read by: cafe-builder (CafeRoom's door leaf, useFrame).
export type CafeDoorOpenRef = { readonly current: number };

// Props of CafeRoom (web/app/cafe/room/CafeRoom.tsx, the one component cafe-builder exports).
// - floor: replaces the default flat floor (cafe-3d passes its InstancedFloor).
// - doorOpen: omitted (on /cafe and the concepts page) = the door stays shut. The swing itself (hinge side, angle,
//   outward) is the room's business: DOOR_SWING in web/lib/cafe/layout.ts.
// Produced by: cafe-3d (mounts it in CafeReplay and /cafe). Read by: cafe-builder (CafeRoom).
export type CafeHoverPoint = { clientX: number; clientY: number };

export type CafeRoomProps = {
  floor?: ReactNode;
  doorOpen?: CafeDoorOpenRef;
  lighting?: CafeLightingMode;
  onLightSwitch?: () => void;
  onLightSwitchHover?: (point: CafeHoverPoint | null) => void;
};

export type CafeWalk = {
  direction: "out" | "in";
  startMs: number;
  endMs: number;
};

// One character at one moment (after the first `shownCount` events).
// State rules (buildCafeTimeline, cafe-3d; docs/CAFE_VIEW.md section 5 with D-041's changes):
// - task_started: an OUTSIDE_AGENTS character becomes "away" and walks out; anyone else becomes "working".
//   It also clears `errored`.
// - handoff (handoffFrom / handoffTo): every character of the sender becomes "idle", every character of the
//   receiver "working". "scout" means every scout seen so far (scout_1 when none). A null end changes nothing.
// - error: an away character STAYS away (errored true, red mark). Its own later task_finished brings it back as
//   above (scouts log task_finished right after an error). Anyone else becomes "idle" with errored true.
// - mission_started / approval_requested: the manager becomes "working". approval_decided: the manager "idle".
// - The mission's end: the mission_finished event; or, when there is none, the bundle's last event if
//   mission.status is in FINISHED_STATUSES and the bundle is not truncated. Then every away character walks back
//   in as "back_with_results" (errored kept) and everyone else becomes "idle".
// - WHILE AWAY only the character's own task_finished and the mission's end bring it back; every other event
//   (a handoff naming it, a thought, a tool call) leaves it away.
// - thought, tool_call, tool_result, finding: no state change (bubble and lastSummary only).
// - back_with_results lasts until that character's next state change (or the end): it does not time out, so
//   the frame stays event-granular.
// Produced by: cafe-3d (web/lib/cafe/cafeTimeline.ts). Read by: cafe-3d (canvas), web-ui (staff list, panel).
export type CafeCharacterFrame = {
  role: CafeRole;
  label: string; // CAFE_ROLE_LABELS[role]
  agent: HandoffAgent; // the events.agent the character stands for ("scout" for scout_1..3)
  taskId: string | null; // scouts: their own task; others: the taskId of their newest shown event, or null
  state: CharacterState; // one of the four: idle, working, away, back_with_results
  walk: CafeWalk | null; // the newest walk started at or before this frame; null if it never left
  errored: boolean; // its newest task ended in an error (cleared by its next task_started)
  seen: boolean; // at least one of its events is shown (false = it has not taken part yet)
  lastEventId: string | null; // its newest shown event (own events and handoffs that name it)
  lastSummary: string | null; // that event's summary; web text, render as text only
  destination?: CafeBuildingId | null;
  leg?: CafeLeg | null;
  trip?: CafeBuildingId[];
};

// A wall-map pin: the step 11 placement plus its state at this moment. Same order as ReplayBundle.pins.
// "off_map" pins (x and y null) are not drawn in 3D; the HTML ReplayMap lists them.
// Produced by: cafe-3d (from placePin + pinsAt in web/lib/replay). Read by: cafe-3d (wall map instanced mesh).
export type CafePinFrame = PlacedPin & { state: PinState };

// The newest shown event that belongs to a character: one bubble in the room at a time (text in HTML, over the
// canvas, never drawn in 3D). error true for type "error" (red bubble).
// Produced by: cafe-3d. Read by: cafe-3d (the bubble overlay).
export type CafeBubble = {
  role: CafeRole;
  eventId: string;
  text: string; // the event's summary; web text, render as text only
  error: boolean;
};

// The newest shown handoff event with at least one known end. A plain three.js line from each sender character to
// each receiver character, at desk height, shown while handoffVisible(line, t).
// Produced by: cafe-3d. Read by: cafe-3d (the line), web-ui (cafeHandoffText in the staff list's caption).
export type CafeHandoffLine = {
  eventId: string;
  from: HandoffAgent | null;
  to: HandoffAgent | null;
  fromRoles: CafeRole[]; // [] when from is null
  toRoles: CafeRole[]; // [] when to is null
  startMs: number; // replayMs of the handoff event
  untilMs: number; // startMs + CAFE_TIMING.handoffRealMs x speed
  summary: string; // the event's summary; web text
};

// Everything the cafe shows after the first `shownCount` events. Identical for every t with the same
// visibleCount(timeline, t), so React re-renders only when that count changes.
// Produced by: cafe-3d (cafeFrameAt). Read by: cafe-3d (CafeReplay), web-ui (staff list, panel, canvas label).
export type CafeFrame = {
  shownCount: number; // visibleCount(timeline, t)
  characters: CafeCharacterFrame[]; // always 10, in CAFE_ROLES order
  pins: CafePinFrame[];
  bubble: CafeBubble | null;
  handoff: CafeHandoffLine | null;
  missionEnded: boolean; // the mission's end (rule above) is among the shown events
  board?: MissionBoardState;
};

export const MISSION_STEP_IDS = ["scout", "score", "price", "forecast", "draft", "check", "approve"] as const;
export type MissionStepId = (typeof MISSION_STEP_IDS)[number];

export const MISSION_STEP_LABELS: Record<MissionStepId, string> = {
  scout: "Scouts",
  score: "Scores",
  price: "Prices",
  forecast: "Forecast",
  draft: "Draft",
  check: "Check",
  approve: "Approval",
};

export type MissionStepState = "todo" | "active" | "waiting" | "done" | "stopped";

export const MISSION_STEP_STATE_LABELS: Record<MissionStepState, string> = {
  todo: "not started",
  active: "in progress",
  waiting: "waiting for the owner",
  done: "done",
  stopped: "stopped",
};

export type MissionBoardState = {
  label: string;
  status: MissionStatus;
  steps: Readonly<Record<MissionStepId, MissionStepState>>;
};

export type MissionBoardProps = { board: MissionBoardState };

export const MISSION_BOARD_TEXT = {
  heading: "Mission board",
  privateLabel: "Owner's mission",
  maxLabelChars: 60,
} as const;

export function missionBoardLabel(mission: Pick<ReplayMission, "title" | "isDemo">): string {
  const title = mission.title.trim();
  if (!mission.isDemo || title === "") return MISSION_BOARD_TEXT.privateLabel;
  const max = MISSION_BOARD_TEXT.maxLabelChars;
  return title.length <= max ? title : `${title.slice(0, max - 3).trimEnd()}...`;
}

export function missionStepsDone(board: Pick<MissionBoardState, "steps">): number {
  return MISSION_STEP_IDS.filter((id) => board.steps[id] === "done").length;
}

export function missionBoardSummary(board: MissionBoardState): string {
  const done = `${missionStepsDone(board)} of ${MISSION_STEP_IDS.length} steps done`;
  return `${MISSION_BOARD_TEXT.heading}: ${board.label}. Status: ${MISSION_STATUS_LABELS[board.status]}. ${done}.`;
}

export function missionStepLine(id: MissionStepId, state: MissionStepState): string {
  return `${MISSION_STEP_LABELS[id]}: ${MISSION_STEP_STATE_LABELS[state]}`;
}

// Built once per (bundle, speed) by buildCafeTimeline(bundle, timeline, speed); rebuilt when the speed changes
// (walk and handoff lengths are in real time). It replays the events once and keeps one frame per prefix, so
// answering "what is happening at t" is a binary search plus an array read.
// Produced by: cafe-3d. Read by: web-ui (passes it to cafeFrameAt / characterEvents; never builds frames itself).
export type CafeTimeline = {
  speed: number;
  durationMs: number; // same as ReplayTimeline.durationMs
  replayMs: number[]; // per event, same as ReplayTimeline.replayMs (for visibleCount)
  frames: CafeFrame[]; // frames[k] = after the first k events; length events.length + 1
  eventRoles: CafeRole[][]; // per event, the characters it concerns (its own character, plus a handoff's ends)
  busiestMs: number; // replayMs of the first event after which the most characters are not idle (draw-call test)
};

// The module's functions (web/lib/cafe/cafeTimeline.ts, owner cafe-3d; unit tests by web-qa):
//   buildCafeTimeline(bundle: ReplayBundle, timeline: ReplayTimeline, speed: number): CafeTimeline
//   cafeFrameAt(cafe: CafeTimeline, t: number): CafeFrame             -> frames[visibleCount(cafe, t)]
//   walkProgress(walk: CafeWalk | null, t: number): number            -> 0..1; 0 for null; per animation frame
//   handoffVisible(line: CafeHandoffLine | null, t: number): boolean  -> startMs <= t <= untilMs
//   characterEvents(cafe, events: ReplayEvent[], role, shownCount): ReplayEvent[]
//       -> the character's shown events (eventRoles includes it), newest first, at most CAFE_LIMITS.panelEvents
//   doorOpenness(characters: readonly Pick<CafeCharacterFrame, "role" | "walk">[], t: number, reducedMotion?: boolean): number
//       -> 0..1, the CAFE_DOOR rule above; per animation frame; reducedMotion true returns only 0 or 1

// ---- Components (props are the handshake between cafe-3d and web-ui) -------------------------------------------

// The 3D room for a replay. Client only: cafe-3d's web/app/cafe/CafeReplayView.tsx loads the canvas with
// next/dynamic and ssr: false (so the ops view never downloads three.js) and is wrapped in React.memo.
// - frame: memoised by the page on (cafe, shownCount), so it is the same object between events.
// - tRef: the page's existing replay-time ref (ReplayView's tRef). The canvas reads it in useFrame for walk
//   progress and the handoff line; it never asks the page to re-render.
// - onSelect: a stable callback (useCallback); clicking a character calls it with its role.
// - showStats: the page passes true for ?stats; the canvas then writes renderer.info into
//   [data-testid="cafe-stats"] once a second ("draw calls N, ...", same text as /cafe?stats).
// Produced by: web-ui (mounts it behind the toggle). Read by: cafe-3d (the component).
export type CafeReplayProps = {
  frame: CafeFrame;
  tRef: Readonly<{ current: number }>;
  speed: ReplaySpeed;
  selected: CafeRole | null;
  onSelect: (role: CafeRole) => void;
  showStats?: boolean;
  lighting?: CafeLightingMode;
  onToggleLighting?: () => void;
  onCharacterMenu?: (request: CafeCharacterMenuRequest) => void;
  appearanceOverrides?: CafeAppearanceOverrides;
  art?: CafeArtMode;
  tint?: CafeLineTint;
};

// The HTML staff list beside the canvas: the canvas's text equivalent. One <button> per character in CAFE_ROLES
// order, text cafeStaffLine(character), aria-pressed when selected, data-testid cafeStaffTestId(role).
// Produced by: web-ui (web/components/CafeStaffList.tsx, mounted in ReplayView). Read by: web-qa (clicks it).
export type CafeStaffListProps = {
  characters: CafeCharacterFrame[];
  handoff: CafeHandoffLine | null; // shown as a caption with cafeHandoffText() while it is the newest handoff
  selected: CafeRole | null;
  onSelect: (role: CafeRole) => void;
  menuFor?: CafeRole | null;
  onOpenMenu?: (request: CafeCharacterMenuRequest) => void;
};

// The agent detail panel, opened from the canvas or the staff list. Built ONLY from replay data up to t: the
// character's frame and characterEvents(...) for the same shownCount. Never MissionDetailResponse.
// Events render as text (opsAgentLabel(agent) + summary), newest first; CAFE_TEXT.panelEmpty when there are none.
// Produced by: web-ui (web/components/AgentReplayPanel.tsx; shared, so step 13's demo can reuse it).
// Read by: web-qa.
export type AgentReplayPanelProps = {
  character: CafeCharacterFrame;
  events: ReplayEvent[];
  onClose: () => void;
};

// ---- Fixed texts and test ids (web-qa checks for them) ----------------------------------------------------------

export const CAFE_TEXT = {
  viewToggleLabel: "View", // the toggle's group label
  cafeView: "Cafe view",
  opsView: "Ops view",
  staffHeading: "Staff",
  staffNote: "Each line says what that character is doing at this point in the replay. Select one for details.",
  canvasLabel: "3D cafe room replaying this mission; the staff list beside it says the same in words.",
  erroredSuffix: " (stopped with an error)",
  outsideSuffix: " (outside)",
  notStartedSuffix: " (not in this mission yet)",
  panelNote: "What this agent did up to this point in the replay.",
  panelEmpty: "No events from this agent yet.",
  panelClose: "Close",
  wallMapNote: "The wall map shows the same pins as the ops view's map; the ops view has the names.",
} as const;

// One staff-list line. "Scout 2: Away (outside)", "Analyst: Working", "Menu agent: Back with results (stopped with
// an error)", "Checker: Idle (not in this mission yet)". Away always says "(outside)": the text does not follow the
// walk (the frame is event-granular).
export function cafeStaffLine(
  c: Pick<CafeCharacterFrame, "label" | "state" | "errored" | "seen" | "destination">,
): string {
  let line = `${c.label}: ${STATE_LABEL[c.state]}`;
  if (c.state === "away") line += c.destination ? cafeAtBuildingSuffix(c.destination) : CAFE_TEXT.outsideSuffix;
  if (c.errored) line += CAFE_TEXT.erroredSuffix;
  if (!c.seen) line += CAFE_TEXT.notStartedSuffix;
  return line;
}

export function cafeAtBuildingSuffix(building: CafeBuildingId): string {
  return ` (at the ${BUILDING_SIGNS[building]} building)`;
}

// "Handoff: Scouts to Manager." / "Handoff: Manager to Analyst." An unknown end reads "someone".
export function cafeHandoffText(line: Pick<CafeHandoffLine, "from" | "to">): string {
  const name = (a: HandoffAgent | null) => (a === null ? "someone" : HANDOFF_LABELS[a]);
  return `Handoff: ${name(line.from)} to ${name(line.to)}.`;
}
const HANDOFF_LABELS: Record<HandoffAgent, string> = {
  manager: "Manager",
  scout: "Scouts",
  analyst: "Analyst",
  menu: "Menu agent",
  pricer: "Pricer",
  forecaster: "Forecaster",
  drafter: "Drafter",
  checker: "Checker",
};

export const CAFE_TEST_IDS = {
  viewToggle: "replay-view-toggle", // the group holding the two toggle buttons
  canvas: "cafe-replay-canvas", // the canvas wrapper (role="img", aria-label CAFE_TEXT.canvasLabel)
  staffList: "cafe-staff-list",
  handoff: "cafe-handoff", // the staff list's handoff caption
  panel: "cafe-agent-panel",
  stats: "cafe-stats",
  missionBoard: "cafe-mission-board",
} as const;
export function cafeStaffTestId(role: CafeRole): string {
  return `cafe-staff-${role}`;
}
