// Shapes for the scoreboard (/ops/scoreboard, dev only: it counts real missions, so it is never public). Step 9, D-038.
// Node-safe: types and `as const` only, no enums.
//
// Two rules:
// - REAL missions only: every count joins missions and keeps is_demo = false. Demo ($0 fake) runs never count.
// - Counts travel with their totals and are shown as "N of M". The page never shows a bare rate or percentage:
//   with a handful of missions, "3 of 5" is honest and "60%" is not.

import type { OpsAgent } from "./ops.ts";

// One count with what it is out of. Shown as `${count} of ${total}`.
export type CountOf = { count: number; total: number };

// The agents with a row on the scoreboard, in mission order: every OPS_AGENTS key except 'owner' (the owner has no
// tasks; the owner's decisions are the `approvals` block).
export const SCOREBOARD_AGENTS = [
  "manager",
  "scout",
  "analyst",
  "menu",
  "pricer",
  "forecaster",
  "drafter",
  "checker",
] as const satisfies readonly OpsAgent[];
export type ScoreboardAgent = (typeof SCOREBOARD_AGENTS)[number];

// One agent's row. Every SCOREBOARD_AGENTS entry gets a row, with zeros when it never ran.
// - tasks: count = tasks with status 'done'; total = tasks with status in ('done','failed','cancelled')
//   (queued and running tasks are not finished yet and are left out of both).
// - missions: COUNT(DISTINCT tasks.mission_id) for this agent.
// - costUsd: SUM(events.cost_usd) WHERE events.agent = this agent (numeric -> number).
export type AgentScoreView = {
  agent: ScoreboardAgent;
  label: string; // OPS_AGENTS[agent]
  tasks: CountOf;
  missions: number;
  costUsd: number;
};

// The checker's results: findings of kind 'check_result' (one per draft attempt). total = all of them, every time.
// - passed: data.verdict = 'passed'. retries: data.verdict = 'retry' (each one sent the paragraph back once).
// - needsHuman: data.verdict = 'needs_human' (no approval was made for that draft).
export type CheckerScoreView = {
  passed: CountOf;
  retries: CountOf;
  needsHuman: CountOf;
};

// The owner's decisions: approvals rows. total = all approvals rows of real missions.
export type ApprovalScoreView = {
  approved: CountOf;
  rejected: CountOf;
  pending: CountOf;
};

// Missions by status. total = all real missions; each status is a CountOf of that total.
export type MissionScoreView = {
  done: CountOf;
  waitingApproval: CountOf;
  failed: CountOf;
  cancelled: CountOf;
  unfinished: CountOf; // queued + running
  costUsd: number; // SUM(events.cost_usd) over real missions; shown as a total, beside missions.total
};

// GET /api/ops/scoreboard -> ScoreboardView. Dev only (guard(req, false)); 404 in production.
// Produced by: web-data (lib/server/ops/scoreboard.ts + web/app/api/ops/scoreboard/route.ts).
// Read by: web-ui (/ops/scoreboard). The page reads only through this route.
export type ScoreboardView = {
  since: string | null; // ISO 8601 created_at of the oldest real mission; null when there are none
  missions: MissionScoreView;
  agents: AgentScoreView[]; // SCOREBOARD_AGENTS order
  checker: CheckerScoreView;
  approvals: ApprovalScoreView;
  serverTime: string; // ISO 8601, "as of"
};

// Fixed texts for the scoreboard page. web-qa checks for them.
export const SCOREBOARD_NOTE = "Real missions only; demo runs are left out. Every count is shown with its total.";
export const SCOREBOARD_EMPTY = "No real missions yet.";

// The one way to write a CountOf, so the page and the tests agree: "3 of 5".
export function countOf(c: CountOf): string {
  return `${c.count} of ${c.total}`;
}
