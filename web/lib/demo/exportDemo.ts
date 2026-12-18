// Step 13 demo export, the pure part (D-042). No fetch, no fs, no server-only: plain Node and the tests import it.
// rebuildDemoBundle copies a replay response key by key from DEMO_BUNDLE_KEYS, so a key the contract does not list
// (a payload, a prompt) can never reach the public file. demoExportProblems says whether the result may be written.
import {
  DEMO_BUNDLE_KEYS,
  DEMO_ENDED_STATUSES,
  DEMO_EXPORT_REFUSALS,
  DEMO_TITLE_PREFIX,
  isDemoModeOn,
} from "../contracts/demo.ts";
import type { MissionStatus, OpsEventType, ScoutRegion } from "../contracts/ops.ts";
import { SCOUT_REGIONS } from "../contracts/ops.ts";
import type { ReplayBundle, ReplayEvent, ReplayMission, ReplayPin } from "../contracts/replay.ts";
import { toHandoffAgent, toReplayTool } from "../contracts/replay.ts";

// Mirrors the MissionStatus and OpsEventType unions (types only, so a runtime list is needed). `satisfies` fails the
// type check if a value is not in the union; a value added to the union and not here makes the export refuse it.
const MISSION_STATUSES = [
  "queued",
  "running",
  "waiting_approval",
  "done",
  "failed",
  "cancelled",
] as const satisfies readonly MissionStatus[];
const EVENT_TYPES = [
  "mission_started",
  "task_started",
  "thought",
  "tool_call",
  "tool_result",
  "handoff",
  "finding",
  "approval_requested",
  "approval_decided",
  "task_finished",
  "mission_finished",
  "error",
] as const satisfies readonly OpsEventType[];

type Obj = Record<string, unknown>;

function obj(v: unknown, where: string): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error(`Bad demo bundle: ${where} is not an object`);
  return v as Obj;
}
function str(o: Obj, key: string, where: string): string {
  const v = o[key];
  if (typeof v !== "string") throw new Error(`Bad demo bundle: ${where}.${key} is not a string`);
  return v;
}
function strOrNull(o: Obj, key: string, where: string): string | null {
  const v = o[key];
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") throw new Error(`Bad demo bundle: ${where}.${key} is not a string or null`);
  return v;
}
function oneOf<T extends string>(o: Obj, key: string, allowed: readonly T[], where: string): T {
  const v = str(o, key, where);
  if (!(allowed as readonly string[]).includes(v)) throw new Error(`Bad demo bundle: ${where}.${key} has an unknown value`);
  return v as T;
}

// Copies only the keys named in DEMO_BUNDLE_KEYS. `pick` guards against a key list that drifts from the builders.
function rebuildMission(raw: unknown): ReplayMission {
  const o = obj(raw, "mission");
  if (typeof o.isDemo !== "boolean") throw new Error("Bad demo bundle: mission.isDemo is not a boolean");
  if (typeof o.costUsd !== "number" || !Number.isFinite(o.costUsd)) throw new Error("Bad demo bundle: mission.costUsd is not a number");
  const built: ReplayMission = {
    id: str(o, "id", "mission"),
    title: str(o, "title", "mission"),
    status: oneOf(o, "status", MISSION_STATUSES, "mission"),
    isDemo: o.isDemo,
    createdAt: str(o, "createdAt", "mission"),
    startedAt: strOrNull(o, "startedAt", "mission"),
    finishedAt: strOrNull(o, "finishedAt", "mission"),
    costUsd: o.costUsd,
  };
  return pick(built, DEMO_BUNDLE_KEYS.mission);
}

function rebuildEvent(raw: unknown, i: number): ReplayEvent {
  const where = `events[${i}]`;
  const o = obj(raw, where);
  const built: ReplayEvent = {
    id: str(o, "id", where),
    agent: str(o, "agent", where),
    type: oneOf(o, "type", EVENT_TYPES, where),
    summary: str(o, "summary", where),
    createdAt: str(o, "createdAt", where),
    taskId: strOrNull(o, "taskId", where),
    handoffFrom: toHandoffAgent(o.handoffFrom),
    handoffTo: toHandoffAgent(o.handoffTo),
    tool: toReplayTool(o.tool),
  };
  return pick(built, DEMO_BUNDLE_KEYS.event);
}

function rebuildPin(raw: unknown, i: number): ReplayPin {
  const where = `pins[${i}]`;
  const o = obj(raw, where);
  const region = strOrNull(o, "region", where);
  if (region !== null && !Object.hasOwn(SCOUT_REGIONS, region)) throw new Error(`Bad demo bundle: ${where}.region has an unknown value`);
  const built: ReplayPin = {
    findingId: str(o, "findingId", where),
    title: str(o, "title", where),
    city: strOrNull(o, "city", where),
    region: region as ScoutRegion | null,
    atEventId: strOrNull(o, "atEventId", where),
    mergedAwayAtEventId: strOrNull(o, "mergedAwayAtEventId", where),
  };
  return pick(built, DEMO_BUNDLE_KEYS.pin);
}

// Returns a new object holding exactly the listed keys, in the list's order.
function pick<T extends object>(built: T, keys: readonly (keyof T)[]): T {
  const out = {} as T;
  for (const k of keys) out[k] = built[k];
  return out;
}

export function rebuildDemoBundle(raw: unknown): ReplayBundle {
  const o = obj(raw, "bundle");
  if (!Array.isArray(o.events)) throw new Error("Bad demo bundle: events is not an array");
  if (!Array.isArray(o.pins)) throw new Error("Bad demo bundle: pins is not an array");
  if (typeof o.truncated !== "boolean") throw new Error("Bad demo bundle: truncated is not a boolean");
  if (typeof o.totalEvents !== "number" || !Number.isInteger(o.totalEvents)) throw new Error("Bad demo bundle: totalEvents is not an integer");
  const built: ReplayBundle = {
    mission: rebuildMission(o.mission),
    events: o.events.map(rebuildEvent),
    pins: o.pins.map(rebuildPin),
    truncated: o.truncated,
    totalEvents: o.totalEvents,
  };
  return pick(built, DEMO_BUNDLE_KEYS.bundle);
}

// The refusal messages that apply, in DEMO_EXPORT_REFUSALS order. Empty means the bundle may be written.
export function demoExportProblems(bundle: ReplayBundle, demoModeValue: string | undefined): string[] {
  const m = bundle.mission;
  const problems: string[] = [];
  if (m.isDemo !== true) problems.push(DEMO_EXPORT_REFUSALS.notDemo);
  if (!m.title.startsWith(DEMO_TITLE_PREFIX)) problems.push(DEMO_EXPORT_REFUSALS.noPrefix);
  if (m.costUsd !== 0) problems.push(DEMO_EXPORT_REFUSALS.notFree);
  if (!isDemoModeOn(demoModeValue)) problems.push(DEMO_EXPORT_REFUSALS.demoModeOff);
  if (!DEMO_ENDED_STATUSES.includes(m.status)) problems.push(DEMO_EXPORT_REFUSALS.notEnded);
  return problems;
}
