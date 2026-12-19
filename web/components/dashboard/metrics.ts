import type { Mission, MissionDetailResponse, OpsEvent } from "../../lib/contracts/ops.ts";
import type { CafeRole } from "../../lib/contracts/cafe.ts";

export const ROLE_ORDER: readonly CafeRole[] = [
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

export type RoleState = "working" | "done" | "error" | "idle";

export type RoleActivity = {
  role: CafeRole;
  state: RoleState;
  line: string | null;
  at: string | null;
};

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function finishedMissions(missions: Mission[], limit = 24): Mission[] {
  return missions
    .filter((m) => m.status !== "queued" && m.status !== "running")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-limit);
}

export function scoutOrder(events: OpsEvent[]): string[] {
  const order: string[] = [];
  for (const e of events) {
    if (e.agent === "scout" && e.taskId && !order.includes(e.taskId)) order.push(e.taskId);
  }
  return order;
}

const DIRECT_ROLES = new Set<string>(["manager", "menu", "analyst", "pricer", "forecaster", "drafter", "checker"]);

export function roleOfEvent(agent: string, taskId: string | null, order: string[]): CafeRole | null {
  if (agent === "scout") {
    const index = taskId === null ? 0 : order.indexOf(taskId);
    return index <= 0 ? "scout_1" : index === 1 ? "scout_2" : "scout_3";
  }
  return DIRECT_ROLES.has(agent) ? (agent as CafeRole) : null;
}

export function roleActivity(detail: MissionDetailResponse | null): Record<CafeRole, RoleActivity> {
  const result = {} as Record<CafeRole, RoleActivity>;
  for (const role of ROLE_ORDER) result[role] = { role, state: "idle", line: null, at: null };
  if (!detail) return result;

  const order = scoutOrder(detail.events);
  const open = new Set<string>();
  const last: Partial<Record<CafeRole, OpsEvent>> = {};
  for (const e of detail.events) {
    if (e.type === "mission_finished") open.clear();
    const role = roleOfEvent(e.agent, e.taskId, order);
    if (!role) continue;
    last[role] = e;
    const key = `${role}|${e.taskId ?? ""}`;
    if (e.type === "task_started" || e.type === "mission_started") open.add(key);
    if (e.type === "task_finished") open.delete(key);
  }

  const running = detail.mission.status === "running";
  for (const role of ROLE_ORDER) {
    const event = last[role];
    if (!event) continue;
    const isOpen = [...open].some((key) => key.startsWith(`${role}|`));
    const state: RoleState = running && isOpen ? "working" : event.type === "error" ? "error" : "done";
    result[role] = { role, state, line: event.summary, at: event.createdAt };
  }
  return result;
}

export function taskDurations(details: MissionDetailResponse[]): Record<string, number[]> {
  const durations: Record<string, number[]> = {};
  for (const detail of details) {
    const started = new Map<string, number>();
    for (const e of detail.events) {
      const key = `${e.agent}|${e.taskId ?? ""}`;
      if (e.type === "task_started") started.set(key, Date.parse(e.createdAt));
      if (e.type === "task_finished") {
        const from = started.get(key);
        const ms = from === undefined ? NaN : Date.parse(e.createdAt) - from;
        if (Number.isFinite(ms) && ms >= 0) (durations[e.agent] ??= []).push(ms);
        started.delete(key);
      }
    }
  }
  return durations;
}

export function formatUsd(value: number): string {
  if (value === 0) return "$0.00";
  return value >= 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(4)}`;
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes} min ${seconds} s`;
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
