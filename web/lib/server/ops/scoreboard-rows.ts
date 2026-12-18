// Pure mapping for the scoreboard. No pg, no server-only: node --test imports this file.
import type { OpsAgent } from "../../contracts/ops.ts";
import { OPS_AGENTS } from "../../contracts/ops.ts";
import type { ScoreboardView } from "../../contracts/scoreboard.ts";
import { SCOREBOARD_AGENTS } from "../../contracts/scoreboard.ts";

type Row = Record<string, unknown>;

export type ScoreboardRows = {
  taskRows: Row[]; // agent, done, finished, missions
  costRows: Row[]; // agent, cost
  checkRows: Row[]; // verdict, n
  approvalRows: Row[]; // status, n
  missionRows: Row[]; // status, n
  missionCost: unknown;
  since: unknown;
};

function n(v: unknown): number {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

function byKey(rows: Row[], key: string): Map<string, Row> {
  const out = new Map<string, Row>();
  for (const r of rows) out.set(String(r[key]), r);
  return out;
}

export function toScoreboard(rows: ScoreboardRows, now: Date): ScoreboardView {
  const tasks = byKey(rows.taskRows, "agent");
  const costs = byKey(rows.costRows, "agent");
  const checks = byKey(rows.checkRows, "verdict");
  const approvals = byKey(rows.approvalRows, "status");
  const missions = byKey(rows.missionRows, "status");

  const checkTotal = rows.checkRows.reduce((s, r) => s + n(r.n), 0);
  const approvalTotal = rows.approvalRows.reduce((s, r) => s + n(r.n), 0);
  const missionTotal = rows.missionRows.reduce((s, r) => s + n(r.n), 0);
  const of = (m: Map<string, Row>, key: string, total: number) => ({ count: n(m.get(key)?.n), total });
  // An unreadable verdict is counted as needs_human, as in CheckView.
  const known = new Set(["passed", "retry"]);
  const needsHumanCount = rows.checkRows.filter((r) => !known.has(String(r.verdict))).reduce((s, r) => s + n(r.n), 0);

  const since = rows.since === null || rows.since === undefined ? null : new Date(rows.since as string | Date);
  return {
    since: since && !Number.isNaN(since.getTime()) ? since.toISOString() : null,
    missions: {
      done: of(missions, "done", missionTotal),
      waitingApproval: of(missions, "waiting_approval", missionTotal),
      failed: of(missions, "failed", missionTotal),
      cancelled: of(missions, "cancelled", missionTotal),
      unfinished: { count: n(missions.get("queued")?.n) + n(missions.get("running")?.n), total: missionTotal },
      costUsd: n(rows.missionCost),
    },
    agents: SCOREBOARD_AGENTS.map((agent) => ({
      agent,
      label: OPS_AGENTS[agent as OpsAgent],
      tasks: { count: n(tasks.get(agent)?.done), total: n(tasks.get(agent)?.finished) },
      missions: n(tasks.get(agent)?.missions),
      costUsd: n(costs.get(agent)?.cost),
    })),
    checker: {
      passed: of(checks, "passed", checkTotal),
      retries: of(checks, "retry", checkTotal),
      needsHuman: { count: needsHumanCount, total: checkTotal },
    },
    approvals: {
      approved: of(approvals, "approved", approvalTotal),
      rejected: of(approvals, "rejected", approvalTotal),
      pending: of(approvals, "pending", approvalTotal),
    },
    serverTime: now.toISOString(),
  };
}
