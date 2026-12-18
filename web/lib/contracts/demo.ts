// Shapes for the public demo (step 13, D-042): the /demo page shows ONE recorded demo mission with the same replay
// player as /ops/[id]/replay (ops view and cafe view), from a bundle built into the page. No /api call, no
// database, no environment variable, no link to /ops. It works in a production build where /ops answers 404.
// Node-safe: types, `as const` objects and small functions, no enums, so plain Node can import it (unit tests and
// the export script web/scripts/export-demo.ts).
//
// How the bundle gets there:
// 1. The main assistant records one mission with the fake worker ($0, scripted model), titled with DEMO_TITLE_PREFIX.
// 2. web-data's export script reads GET /api/ops/missions/[id]/replay from the local dev server, REBUILDS the bundle
//    key by key from DEMO_BUNDLE_KEYS (never by spreading the response), checks demoExportProblems(), and only when
//    there are none writes DEMO_BUNDLE_FILE: a TypeScript module whose body is the JSON, typed as ReplayBundle, so
//    the type checker rejects an extra key or a wrong value (a plain .json import would widen every string).
// 3. A committed unit test (web-qa) checks the file against the same allow-list and guards.

import type { MissionStatus } from "./ops.ts";
import type {
  ReplayBundle,
  ReplayEvent,
  ReplayMission,
  ReplayPin,
  ReplayStatusNote,
  ReplayView,
} from "./replay.ts";
import { REPLAY_VIEW_PARAM } from "./replay.ts";

// ---- Route --------------------------------------------------------------------------------------------------------

// The public page (owner web-ui, web/app/demo/). ?view=cafe opens the cafe view, like the replay page.
export const DEMO_PATH = "/demo";
export function demoPagePath(view: ReplayView = "ops"): string {
  return view === "cafe" ? `${DEMO_PATH}?${REPLAY_VIEW_PARAM}=cafe` : DEMO_PATH;
}

// ---- The recorded mission -----------------------------------------------------------------------------------------

// Every demo mission's title starts with this. The ops POST always writes "Scout: " titles, so a demo mission is
// created on purpose (see the hand-off note in docs/WEB.md step 13), never from the form by accident.
export const DEMO_TITLE_PREFIX = "Demo:";

// A demo mission may be exported only once its run has ended well: "done", or "waiting_approval" (the agents are
// finished and a checked draft waits for the owner; no agent ever approves it). Failed, cancelled, queued and
// running missions are refused.
export const DEMO_ENDED_STATUSES: readonly MissionStatus[] = ["done", "waiting_approval"];

// Mirror of load_source() in agents/cafe_agents/business_data.py: DEMO_MODE is on unless it is exactly "false"
// (trimmed, any case). Missing means on, as in Python.
export function isDemoModeOn(value: string | undefined): boolean {
  return (value ?? "true").trim().toLowerCase() !== "false";
}

// ---- The deep allow-list ------------------------------------------------------------------------------------------

// One object per bundle level, keyed by EVERY key of its type. `satisfies Record<keyof T, true>` makes a missing key
// AND an extra key a type error, so this list cannot drift from replay.ts: a new field in ReplayBundle fails
// `npm run typecheck` here until someone decides whether it may go public.
// Optional keys (handoffFrom, handoffTo) are listed too: the export writes them on every event (null when absent).
const BUNDLE_KEYS = {
  mission: true,
  events: true,
  pins: true,
  truncated: true,
  totalEvents: true,
} as const satisfies Record<keyof ReplayBundle, true>;
const MISSION_KEYS = {
  id: true,
  title: true,
  status: true,
  isDemo: true,
  createdAt: true,
  startedAt: true,
  finishedAt: true,
  costUsd: true,
} as const satisfies Record<keyof ReplayMission, true>;
const EVENT_KEYS = {
  id: true,
  agent: true,
  type: true,
  summary: true,
  createdAt: true,
  taskId: true,
  handoffFrom: true,
  handoffTo: true,
  tool: true,
} as const satisfies Record<keyof ReplayEvent, true>;
const PIN_KEYS = {
  findingId: true,
  title: true,
  city: true,
  region: true,
  atEventId: true,
  mergedAwayAtEventId: true,
} as const satisfies Record<keyof ReplayPin, true>;

function keysOf<T extends object>(o: T): readonly (keyof T)[] {
  return Object.keys(o) as (keyof T)[];
}

// The only keys a public bundle may hold, per level. Every value under them is a string, number, boolean or null
// (events and pins are arrays of such objects). Produced by: web-architect. Read by: web-data (rebuild in
// web/lib/demo/), web-qa (the key test).
export const DEMO_BUNDLE_KEYS = {
  bundle: keysOf(BUNDLE_KEYS),
  mission: keysOf(MISSION_KEYS),
  event: keysOf(EVENT_KEYS),
  pin: keysOf(PIN_KEYS),
} as const;

// ---- The export guards --------------------------------------------------------------------------------------------

// Why the export refuses. demoExportProblems() (web-data, web/lib/demo/exportDemo.ts) returns the messages that
// apply, in this order; an empty list means the bundle may be written. The script prints them and writes nothing.
// The first four are D-042's; `notEnded` is the status rule above.
export const DEMO_EXPORT_REFUSALS = {
  notDemo: "Refused: the mission is not a demo mission (isDemo is false).",
  noPrefix: `Refused: the mission title does not start with "${DEMO_TITLE_PREFIX}".`,
  notFree: "Refused: the mission cost is not exactly 0.",
  demoModeOff: 'Refused: DEMO_MODE is "false", so real business data may be connected.',
  notEnded: "Refused: the mission has not ended as done or waiting for approval.",
} as const;
export type DemoExportRefusal = keyof typeof DEMO_EXPORT_REFUSALS;

// Where the export reads and writes (paths relative to web/, the script's working directory).
export const DEMO_EXPORT = {
  devServer: "http://127.0.0.1:3000", // the dev API's guard accepts only this host (docs/WEB.md section 5)
  bundleFile: "lib/demo/demoBundle.ts", // exports DEMO_BUNDLE: ReplayBundle
  bundleExport: "DEMO_BUNDLE",
  envFile: "../.env", // the repo-root .env, read only for DEMO_MODE when it is not set in the shell
} as const;

// Git-ignored folder (web/.gitignore) for an optional browser capture of /demo (screenshots, a video). Nothing in it
// is committed (D-042: no video file in the repo).
export const DEMO_CAPTURE_DIR = "demo-capture";

// ---- What /demo shows ---------------------------------------------------------------------------------------------

// True when the bundle holds the owner's decision: an event with agent "owner" and type "approval_decided" (written
// by POST /api/ops/approvals/[id], see decideApproval in web/lib/server/ops/queries.ts). Only "approve" can leave a
// mission "done" (a reject sets it "cancelled", which the export refuses), so in a "done" bundle this event means
// approved. The bundle carries no payload, so the event itself is the evidence.
export function demoOwnerDecided(events: readonly Pick<ReplayEvent, "agent" | "type">[]): boolean {
  return events.some((e) => e.agent === "owner" && e.type === "approval_decided");
}

// The status line under the view toggle on /demo (ReplayPlayerProps.statusNote). Reads the bundle, not a fixed value.
// - "waiting_approval": DEMO_TEXT.waitingForOwner. The run logged mission_finished; only the owner's decision is
//   missing, and the demo says so instead of pretending it was approved.
// - "done" with the owner's approval_decided event: DEMO_TEXT.ownerApproved. Kai approved the demo mission
//   (2026-12-17); the line says that approving sent nothing, and that the real length includes the wait for it.
// - anything else (a "done" mission with no owner event): no line. The step 11 "not finished" line is never shown on
//   /demo, because the export only accepts DEMO_ENDED_STATUSES.
// Produced by: web-architect. Read by: web-ui (web/app/demo/DemoView.tsx passes DEMO_BUNDLE), web-qa.
export function demoStatusNote(bundle: { mission: Pick<ReplayMission, "status">; events: readonly Pick<ReplayEvent, "agent" | "type">[] }): ReplayStatusNote | null {
  const status: MissionStatus = bundle.mission.status;
  if (status === "waiting_approval") return { text: DEMO_TEXT.waitingForOwner, testId: DEMO_TEST_IDS.waitingForOwner };
  if (status === "done" && demoOwnerDecided(bundle.events)) return { text: DEMO_TEXT.ownerApproved, testId: DEMO_TEST_IDS.ownerApproved };
  return null;
}

// The cost line on /demo (Kai, 2026-12-17: "I can show the dollar cost per mission"). Two parts, one <p>:
// 1. THIS mission's own cost, from the bundle (mission.costUsd, the stored SUM(events.cost_usd)); never hard-coded.
//    It is $0.00 because a scripted stand-in model ran it (the export refuses any other value).
// 2. DEMO_TEXT.realMissionCost: the measured spend of real missions, copied from docs/RESULTS.md ("Whole mission
//    (cost)"), with the D-043 caveat. Model API spend only, no business figures. When RESULTS.md changes, change it here.
// Two decimals for the own cost ($0.00); the measured figures keep RESULTS.md's own rounding.
// Produced by: web-architect. Read by: web-ui (web/app/demo/page.tsx, under the banner), web-qa.
export function demoCostText(costUsd: number): string {
  return `This mission cost $${costUsd.toFixed(2)} in model API spend, because a scripted stand-in model ran it. ${DEMO_TEXT.realMissionCost}`;
}

// Fixed texts (web-qa checks for them). The only dollar figures /demo adds are in demoCostText(); the player's own
// "Cost $x" fact stays off (ReplayPlayerProps.showCost false), so the cost is said once, in plain words.
export const DEMO_TEXT = {
  heading: "Open Kitchen demo",
  intro:
    "A replay of one mission: scouts look for events, the analyst scores them, the pricer, forecaster and drafter " +
    "prepare an application, and the checker checks it. Switch between the plain ops view and the cafe view.",
  banner:
    "Made-up demo data. This mission was recorded with a scripted stand-in model that costs $0: no real AI model " +
    "was called, and no real business figures appear here.",
  waitingForOwner:
    "This mission ends waiting for the owner's approval. Nobody approved it and nothing was sent: in Open Kitchen " +
    "only the owner can approve, and approving sends nothing by itself.",
  ownerApproved:
    "The owner approved this application. Approving sends nothing by itself: nothing was sent from Open Kitchen, " +
    "and the owner pastes the text into the organiser's form by hand. The real mission length below includes the " +
    "time the mission waited for that decision.",
  realMissionCost:
    "For comparison, real missions cost a median of $0.102 each in model API spend (lowest $0.037, highest $0.32, " +
    "15 missions measured from the event log). That was measured before the checker's claim check moved from Haiku " +
    "to Opus, which adds about $0.003 to $0.007 per mission.",
  bannerLabel: "About this demo", // aria-label of the banner region
} as const;

export const DEMO_TEST_IDS = {
  page: "demo-page", // the <main> of /demo
  banner: "demo-banner", // the made-up-data banner (role="note")
  waitingForOwner: "demo-waiting-owner", // the statusNote line for a waiting_approval mission
  ownerApproved: "demo-owner-approved", // the statusNote line for a done mission the owner approved
  cost: "demo-cost", // the <p> holding demoCostText(DEMO_BUNDLE.mission.costUsd)
} as const;
