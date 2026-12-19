import type { CafeTimeline } from "../contracts/cafe.ts";
import type { ReplayBundle, ReplayEvent, ReplayPin, ReplayTool } from "../contracts/replay.ts";
import type { OpsEventType } from "../contracts/ops.ts";
import { buildTimeline } from "../replay/timeline.ts";
import { buildCafeTimeline } from "./cafeTimeline.ts";

export const IDLE_DAY_SPEED = 2;
export const IDLE_DAY_TAIL_MS = 2000;

type Step = {
  ms: number;
  agent: string;
  type: OpsEventType;
  summary: string;
  taskId?: string;
  tool?: ReplayTool;
  from?: "scout" | "manager";
  to?: "manager" | "analyst";
};

const SCRIPT: readonly Step[] = [
  { ms: 0, agent: "manager", type: "mission_started", summary: "Starting the morning round" },
  { ms: 1500, agent: "scout", type: "task_started", taskId: "a", summary: "Scout 1 is looking at supplier sites" },
  { ms: 2500, agent: "scout", type: "task_started", taskId: "b", summary: "Scout 2 is checking local listings" },
  { ms: 4000, agent: "scout", type: "task_started", taskId: "c", summary: "Scout 3 is reading event pages" },
  { ms: 5000, agent: "analyst", type: "task_started", summary: "Reading last month's sales" },
  { ms: 6000, agent: "menu", type: "task_started", summary: "Reading competitor menu pages" },
  { ms: 8000, agent: "forecaster", type: "task_started", summary: "Planning the week ahead" },
  { ms: 9000, agent: "forecaster", type: "tool_call", tool: "weather_forecast", summary: "Checking the weather for the weekend" },
  { ms: 11000, agent: "analyst", type: "tool_call", tool: "sales_for_event", summary: "Looking up sales on past event days" },
  { ms: 13000, agent: "scout", type: "finding", taskId: "a", summary: "Found a market stall lead" },
  { ms: 14500, agent: "drafter", type: "task_started", summary: "Drafting the owner note" },
  { ms: 15000, agent: "analyst", type: "tool_call", tool: "calendar", summary: "Checking the event calendar" },
  { ms: 16000, agent: "scout", type: "finding", taskId: "b", summary: "Found a festival lead" },
  { ms: 17000, agent: "pricer", type: "task_started", summary: "Comparing drink costs" },
  { ms: 17500, agent: "menu", type: "task_finished", summary: "Menu notes ready" },
  { ms: 18000, agent: "scout", type: "task_finished", taskId: "a", summary: "Scout 1 is back" },
  { ms: 18000, agent: "pricer", type: "tool_call", tool: "drink_costs", summary: "Looking up drink costs" },
  { ms: 19000, agent: "scout", type: "task_finished", taskId: "b", summary: "Scout 2 is back" },
  { ms: 20000, agent: "forecaster", type: "task_finished", summary: "Forecast ready" },
  { ms: 21000, agent: "scout", type: "task_finished", taskId: "c", summary: "Scout 3 is back" },
  { ms: 22000, agent: "manager", type: "handoff", from: "scout", to: "manager", summary: "Merged the scout notes" },
  { ms: 23000, agent: "analyst", type: "task_finished", summary: "Sales read done" },
  { ms: 24000, agent: "manager", type: "handoff", from: "manager", to: "analyst", summary: "Leads go to the analyst" },
  { ms: 24500, agent: "pricer", type: "task_finished", summary: "Costs compared" },
  { ms: 26000, agent: "drafter", type: "task_finished", summary: "Note drafted" },
  { ms: 30000, agent: "manager", type: "mission_finished", summary: "Round finished" },
];

const BASE = Date.parse("2026-01-01T09:00:00.000Z");

const PINS: readonly { taskId: string; city: string; region: ReplayPin["region"] }[] = [
  { taskId: "a", city: "Richmond", region: "richmond" },
  { taskId: "b", city: "Charlottesville", region: "cville" },
];

const findingIndex = (taskId: string): number =>
  SCRIPT.findIndex((s) => s.type === "finding" && s.taskId === taskId);

export function idleDayBundle(): ReplayBundle {
  const events: ReplayEvent[] = SCRIPT.map((s, i) => ({
    id: String(i + 1),
    agent: s.agent,
    type: s.type,
    summary: s.summary,
    createdAt: new Date(BASE + s.ms).toISOString(),
    taskId: s.taskId ?? null,
    tool: s.tool ?? null,
    ...(s.from || s.to ? { handoffFrom: s.from ?? null, handoffTo: s.to ?? null } : {}),
  }));
  const pins: ReplayPin[] = PINS.map((p, i) => ({
    findingId: `idle-day-pin-${i + 1}`,
    title: `${p.city} lead`,
    city: p.city,
    region: p.region,
    atEventId: String(findingIndex(p.taskId) + 1),
    mergedAwayAtEventId: null,
  }));
  return {
    mission: {
      id: "idle-day", title: "The cafe's idle day", status: "done", isDemo: true,
      createdAt: new Date(BASE).toISOString(), startedAt: null, finishedAt: null, costUsd: 0,
    },
    events,
    pins,
    truncated: false,
    totalEvents: events.length,
  };
}

export type IdleDay = { cafe: CafeTimeline; loopMs: number };

export function buildIdleDay(): IdleDay {
  const bundle = idleDayBundle();
  const timeline = buildTimeline(bundle.events);
  return { cafe: buildCafeTimeline(bundle, timeline, IDLE_DAY_SPEED), loopMs: timeline.durationMs + IDLE_DAY_TAIL_MS };
}

export function loopTime(elapsedMs: number, loopMs: number): number {
  return ((elapsedMs % loopMs) + loopMs) % loopMs;
}
