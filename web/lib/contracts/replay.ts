// Shapes for the replay (step 11, D-040): /ops/[id]/replay now, the cafe view's replay in step 12, and the static
// public demo in step 13 (a ReplayBundle saved as JSON). Replay reads stored rows only: no model is ever called.
// Node-safe: types, `as const` objects and small functions, no enums, so plain Node can import it in unit tests.
//
// Two rules:
// - NO PAYLOADS. Neither events.payload nor findings.data/sources travel in a ReplayBundle. The server reads one
//   payload, the manager's merge event (ids only, the exception in docs/WEB.md section 4), to set
//   ReplayPin.mergedAwayAtEventId, and reads findings.data->>'city' and ->>'region' for the pin. Step 12 (D-041)
//   adds one narrow read: payload->>'from' and ->>'to' of handoff events, sent only when they are a HANDOFF_AGENTS
//   name (ReplayEvent.handoffFrom / handoffTo). Nothing else.
// - Pins are CITY LEVEL. Scouts never record coordinates, so the map is never more precise than a city, and a city
//   that is not in the city table sits at its region's centre as a hollow "approximate" pin.

import type { Mission, OpsEventType, ScoutRegion } from "./ops.ts";
import type { CafeSendActions } from "./cafeMenu.ts";
import type { CafeArtMode } from "./cafeLook.ts";

// ---- Route and limits -------------------------------------------------------------------------------------------

// GET /api/ops/missions/[id]/replay -> ReplayBundle (200), or OpsErrorResponse (403 wrong host; 404 no such mission
// or malformed uuid). In production guard() answers first with a plain-text 404 "Not found" (not JSON, not an
// OpsErrorResponse). Dev only, like every /api/ops route. Read-only: one SELECT per part, no writes.
export function replayApiPath(missionId: string): string {
  return `/api/ops/missions/${encodeURIComponent(missionId)}/replay`;
}
// The page: /ops/[id]/replay (dev only, owner web-ui). Linked from /ops/[id].
// Step 12 (D-041): the page has two views behind a "Cafe view / Ops view" toggle. `view` "cafe" adds ?view=cafe so
// a link (and a Playwright test) can open the cafe view directly; "ops" (the default) adds nothing.
export function replayPagePath(missionId: string, view: ReplayView = "ops"): string {
  const base = `/ops/${encodeURIComponent(missionId)}/replay`;
  return view === "cafe" ? `${base}?${REPLAY_VIEW_PARAM}=cafe` : base;
}

// The two views of the replay page (step 12). "ops" is the step 11 page (map + feed); "cafe" is the 3D room.
// The page reads ?view= once on load with parseReplayView(); anything else than "cafe" means "ops".
export const REPLAY_VIEWS = ["ops", "cafe"] as const;
export type ReplayView = (typeof REPLAY_VIEWS)[number];
export const REPLAY_VIEW_PARAM = "view";
export function parseReplayView(value: string | null | undefined): ReplayView {
  return value === "cafe" ? "cafe" : "ops";
}

export const REPLAY_LIMITS = {
  // At most this many events per bundle: the first ones in id order. More sets ReplayBundle.truncated.
  // A step 6-10 mission has a few hundred events; 5000 keeps the JSON well under 1 MB.
  maxEvents: 5000,
  // A quiet stretch between two events longer than this (mission time, ms) is shortened to exactly this.
  gapCapMs: 10_000,
  phoneWalkMs: 2500,
  phonePauseMs: 1500,
} as const;

// Playback speeds: plain multipliers on the compressed timeline. 20x is the step 11 "done when" speed.
export const REPLAY_SPEEDS = [1, 5, 20, 60] as const;
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
export const REPLAY_DEFAULT_SPEED: ReplaySpeed = 20;

// ---- The bundle (what the route returns) ------------------------------------------------------------------------

// The mission header for the replay: a subset of Mission (no prompt, no lead count; the page and the public demo
// need neither). costUsd is the stored SUM(events.cost_usd): replaying never changes it.
export type ReplayMission = Pick<
  Mission,
  "id" | "title" | "status" | "isDemo" | "createdAt" | "startedAt" | "finishedAt" | "costUsd"
>;

// One events row WITHOUT payload, model, tokens or cost. Same mapping as OpsEvent (id stays a string).
// createdAt is the STORED time, which can go backwards between rows written by different connections; the
// replay clock (web/lib/replay/) applies the running maximum, the server does not.
// taskId is a column, not payload: step 12 needs it to tell the three scouts apart (docs/CAFE_VIEW.md section 5).
// summary is web text in places: render as text only.
// handoffFrom / handoffTo (step 12, D-041): for type "handoff" only, payload->>'from' and payload->>'to' when the
// value is exactly a HANDOFF_AGENTS name, else null. Every other event type: both null. Read in SQL as two text
// columns (never the payload itself). Optional so step 11 fixtures and saved bundles still type-check: a reader
// treats a missing field as null. The cafe draws the handoff line from them (scouts -> manager, manager -> analyst).
// Produced by: web-data (route, rows.ts toReplayEvent). Read by: web/lib/replay (clock), web-ui (feed beside the
// map), cafe-3d (web/lib/cafe/cafeTimeline.ts, step 12).
export type ReplayEvent = {
  id: string; // bigserial as a string; replay order is id ascending
  agent: string; // show with opsAgentLabel()
  type: OpsEventType;
  summary: string;
  createdAt: string; // ISO 8601, as stored
  taskId: string | null;
  handoffFrom?: HandoffAgent | null;
  handoffTo?: HandoffAgent | null;
  tool?: ReplayTool | null;
};

export const REPLAY_TOOLS = [
  "similar_past_events",
  "sales_for_event",
  "price_history",
  "drink_costs",
  "calendar",
  "weather_forecast",
  "web_search",
  "web_fetch",
  "save_lead",
  "save_menu_item",
  "telegram",
] as const;
export type ReplayTool = (typeof REPLAY_TOOLS)[number];

export const REPLAY_TOOL_EVENT_TYPES = ["tool_call", "tool_result"] as const satisfies readonly OpsEventType[];

export function toReplayTool(value: unknown): ReplayTool | null {
  return typeof value === "string" && (REPLAY_TOOLS as readonly string[]).includes(value)
    ? (value as ReplayTool)
    : null;
}

// The agent names a handoff may name in payload.from / payload.to. Mirrors the manager_log("handoff", ...) calls
// in agents/cafe_agents/graph.py ("scout" -> "manager" is the merge; then manager -> analyst, menu, pricer,
// forecaster, drafter; drafter -> checker; checker -> drafter). Every OPS_AGENTS key except "owner" (the owner
// decides approvals and never hands work on). If graph.py gains a handoff to a new agent, add it here too.
export const HANDOFF_AGENTS = [
  "manager",
  "scout",
  "analyst",
  "menu",
  "pricer",
  "forecaster",
  "drafter",
  "checker",
] as const;
export type HandoffAgent = (typeof HANDOFF_AGENTS)[number];
// The one check web-data uses for both fields: a string that is exactly one of HANDOFF_AGENTS, else null.
export function toHandoffAgent(value: unknown): HandoffAgent | null {
  return typeof value === "string" && (HANDOFF_AGENTS as readonly string[]).includes(value)
    ? (value as HandoffAgent)
    : null;
}

// One event_lead finding as a map pin. Duplicates are INCLUDED (every lead drops a pin when found; a duplicate
// fades at the merge event). Order: findings.created_at, then id.
// Server rules (web-data):
// - title: findings.title (web text, render as text only).
// - city: data.city when a non-empty string (trimmed), else null. Raw text: the normaliser in web/lib/replay maps it.
// - region: data.region when a key of SCOUT_REGIONS; else the scout task's tasks.input->>'region' when a key;
//   else null (step 3-5 leads may have none).
// - atEventId: the id of the FIRST event of the mission, in id order, with created_at >= the finding's created_at,
//   computed in SQL (microsecond precision; JS Dates keep only milliseconds). Among the bundle's events only:
//   if none qualifies (or the match lies past the truncation cap), the LAST event in the bundle; null only when
//   the bundle has no events at all.
// - mergedAwayAtEventId: the id of the newest merge event (the same event mergeFor reads) when this finding's id
//   is in its payload.duplicates[].id; else null. Not in ReplayBundle.events (truncated): the pin never fades.
// Produced by: web-data. Read by: web/lib/replay (visibility, placement), web-ui (map, list), cafe-3d (wall map).
export type ReplayPin = {
  findingId: string; // uuid
  title: string;
  city: string | null;
  region: ScoutRegion | null;
  atEventId: string | null;
  mergedAwayAtEventId: string | null;
};

// GET /api/ops/missions/[id]/replay. Any mission status is allowed (a running one replays what exists so far; the
// page says so with REPLAY_TEXT.notFinished). Cache-Control: no-store.
// Produced by: web-data (web/app/api/ops/missions/[id]/replay/route.ts). Read by: web-ui (/ops/[id]/replay),
// cafe-3d (buildCafeTimeline, step 12); step 13 saves the same shape as static JSON for the public demo (demo
// missions only).
export type ReplayBundle = {
  mission: ReplayMission;
  events: ReplayEvent[]; // id ascending, at most REPLAY_LIMITS.maxEvents
  pins: ReplayPin[];
  truncated: boolean; // true when the mission has more events than REPLAY_LIMITS.maxEvents
  totalEvents: number; // COUNT(*) of the mission's events (equals events.length unless truncated)
};

// ---- The shared player (step 13, D-042) -------------------------------------------------------------------------

// One warning line under the view toggle, or none. The player renders it as <p data-testid={testId}>{text}</p>.
// /ops/[id]/replay passes { text: REPLAY_TEXT.notFinished, testId: "replay-not-finished" } when the mission's status
// is not in FINISHED_STATUSES (the step 11 rule, unchanged). /demo passes demoStatusNote() from ./demo.ts.
export type ReplayStatusNote = { text: string; testId: string };

// web/components/ReplayPlayer.tsx (owner web-ui): everything below the page's own header, for one bundle. Used by
// /ops/[id]/replay (dev only, fetches the bundle) and /demo (public, a bundle built into the page).
// The player NEVER fetches, never links anywhere (no back link, no /ops link), never reads the URL itself and never
// imports from web/app/ops/ (no ops CSS module, no opsVars): a public page must not pull in dev-only code.
// It keeps every step 11 and 12 test id and text (replay-title, replay-no-model, the toggle, replay-skipped,
// replay-real-length, replay-truncated, replay-position, the controls, map, feed, cafe canvas, staff list, panel).
// Produced by: the two pages (web-ui). Read by: ReplayPlayer (web-ui).
export type ReplayPlayerProps = {
  bundle: ReplayBundle;
  initialView: ReplayView; // the page reads ?view= once with parseReplayView(); the toggle owns it after that
  showStats: boolean; // ?stats: the cafe canvas writes draw calls into [data-testid="cafe-stats"]
  // The "Cost $x" fact beside the status badge. /ops: true. /demo: false, because /demo says its cost once, in plain
  // words, in its own line (demoCostText() and DEMO_TEST_IDS.cost in ./demo.ts, Kai's decision of 2026-12-17).
  showCost: boolean;
  statusNote: ReplayStatusNote | null;
  sendActions?: CafeSendActions;
  artOverride?: CafeArtMode | null;
};

// ---- What web/lib/replay produces (pure functions, read by web-ui and cafe-3d) ----------------------------------

// The compressed timeline, built once per bundle by buildTimeline(events).
// For event i (id order): missionMs[i] = max(createdAt[0..i]) - createdAt[0]  (running maximum, never negative);
// gap = missionMs[i] - missionMs[i-1]; replayMs[i] = replayMs[i-1] + min(gap, REPLAY_LIMITS.gapCapMs).
// Event 0 sits at replayMs 0. An unparseable createdAt counts as the previous event's time (gap 0).
export type ReplayTimeline = {
  eventIds: string[]; // same order as ReplayBundle.events
  replayMs: number[]; // per event, compressed time from the first event; non-decreasing
  missionMs: number[]; // per event, real (running-max) time from the first event; non-decreasing
  durationMs: number; // replayMs of the last event (0 for 0 or 1 events), plus a phone-call tail when the last event is a telegram event; speed 1x plays this long
  realDurationMs: number; // missionMs of the last event: the real mission length, shown too
  skippedMs: number; // realDurationMs - durationMs: the waiting that was cut ("skipped N of waiting")
};

// Where a pin sits on the map, from placePin(pin) in web/lib/replay.
// - "city": the normalised city is in the city table: a solid pin at that city.
// - "approximate": city unknown (or missing) but region known: a HOLLOW pin at the region's centre, labelled
//   REPLAY_TEXT.approximate.
// - "off_map": no region and no known city: no pin; listed under REPLAY_TEXT.notOnMapHeading.
// x, y are in the map's SVG viewBox units (see MapProjection); null for "off_map".
export type PinPlacement = "city" | "approximate" | "off_map";
export type PlacedPin = {
  findingId: string;
  title: string; // web text
  placement: PinPlacement;
  cityLabel: string | null; // the table's display name ("Washington, DC"), or the region label when approximate
  x: number | null;
  y: number | null;
};

// A pin at replay time T, from pinsAt(bundle, timeline, T): visible once its atEventId is shown; faded once its
// mergedAwayAtEventId is shown. Seeking backwards is the same call with a smaller T.
export type PinState = "hidden" | "shown" | "faded";

// The map's coordinate frame, shared by the SVG on /ops/[id]/replay and the cafe wall map in step 12.
// project(lon, lat) -> {x, y} in a viewBox of width x height (y grows downwards).
export type MapProjection = {
  width: number;
  height: number;
  project: (lon: number, lat: number) => { x: number; y: number };
};

// ---- Fixed texts (web-qa checks for them) -----------------------------------------------------------------------

export const REPLAY_TEXT = {
  title: "Replay",
  mapLabel: "Outline map of Virginia and Washington, DC with one pin per lead", // the svg's <title> and aria-label
  outlineApproximate:
    "The state outline is hand-simplified and approximate; borders can be off by miles.", // shown with the map (D-040)
  noModelCalls: "Replay reads the stored event log only. No model is called and nothing is spent.",
  pinsCityLevel: "Pins are city level: each lead sits on its city, not its venue.",
  approximate: "approximate", // label beside a hollow pin at a region centre
  approximateLegend: "Hollow pin: the city is not in the map's table, so the pin sits at the region's centre.",
  mergedLegend: "Faded pin: merged into another lead as a duplicate.",
  notOnMapHeading: "Not on the map",
  noEvents: "This mission has no events to replay.",
  notFinished: "This mission is not finished. The replay shows the events stored so far.",
  play: "Play",
  pause: "Pause",
  restart: "Restart",
  speedLabel: "Speed",
  scrubberLabel: "Replay position",
} as const;

// "Skipped 4 min 10 s of waiting (each quiet stretch over 10 s is shortened to 10 s)."
// duration: already formatted by web/lib/replay's formatDuration(ms).
export function replaySkippedText(duration: string): string {
  return `Skipped ${duration} of waiting (each quiet stretch over ${REPLAY_LIMITS.gapCapMs / 1000} s is shortened to ${REPLAY_LIMITS.gapCapMs / 1000} s).`;
}
// "Real mission length: 6 min 2 s."
export function replayRealLengthText(duration: string): string {
  return `Real mission length: ${duration}.`;
}
// "Showing the first 5000 of 6120 events."
export function replayTruncatedText(shown: number, total: number): string {
  return `Showing the first ${shown} of ${total} events.`;
}
