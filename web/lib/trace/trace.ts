import type { ReplayEvent, ReplayTimeline } from "../contracts/replay.ts";
import { OPS_AGENTS } from "../contracts/ops.ts";
import { buildTimeline } from "../replay/timeline.ts";

export type TraceEventInput = ReplayEvent & { costUsd?: number; tokens?: number };

export type TraceState = "pending" | "running" | "done" | "error";
export type TraceMarkKind = "model" | "handoff" | "finding" | "error" | "approval";

export type TraceMark = { kind: TraceMarkKind; ms: number; eventIndex: number; summary: string };

export type TraceToolSpan = {
  tool: string;
  startMs: number;
  endMs: number | null;
  realDurationMs: number | null;
  errorMs: number | null;
  eventIndex: number;
  summary: string;
};

export type TraceStep = {
  key: string;
  agent: string;
  label: string;
  isRoot: boolean;
  attempt: number;
  startMs: number;
  endMs: number | null;
  errorMs: number | null;
  realDurationMs: number | null;
  firstEvent: number;
  lastEvent: number;
  eventCount: number;
  modelCalls: number;
  toolCalls: number;
  errors: number;
  tokens: number | null;
  costUsd: number | null;
  tools: TraceToolSpan[];
  marks: TraceMark[];
};

export type TraceModel = {
  steps: TraceStep[];
  root: TraceStep;
  timeline: ReplayTimeline;
  summaries: string[];
  eventCount: number;
};

export function agentLabel(agent: string): string {
  return Object.hasOwn(OPS_AGENTS, agent) ? OPS_AGENTS[agent as keyof typeof OPS_AGENTS] : agent;
}

const MARK_OF: Partial<Record<ReplayEvent["type"], TraceMarkKind>> = {
  thought: "model",
  handoff: "handoff",
  finding: "finding",
  error: "error",
  approval_requested: "approval",
  approval_decided: "approval",
};

const REDOABLE_AGENTS: ReadonlySet<string> = new Set(["drafter", "checker"]);

function groupKey(e: ReplayEvent, attempt: number): string {
  if (e.agent === "manager") return "root";
  const key = `${e.taskId ?? "none"}|${e.agent}`;
  return attempt > 1 ? `${key}|${attempt}` : key;
}

function groupSteps(events: readonly TraceEventInput[]) {
  const handoffs = new Map<string, number>();
  const groups = new Map<string, { attempt: number; idx: number[] }>();
  events.forEach((e, i) => {
    if (e.type === "handoff" && e.handoffTo && REDOABLE_AGENTS.has(e.handoffTo)) {
      handoffs.set(e.handoffTo, (handoffs.get(e.handoffTo) ?? 0) + 1);
    }
    const attempt = handoffs.get(e.agent) ?? 1;
    const key = groupKey(e, attempt);
    const group = groups.get(key);
    if (group) group.idx.push(i);
    else groups.set(key, { attempt, idx: [i] });
  });
  if (!groups.has("root") && events.length > 0) groups.set("root", { attempt: 1, idx: [0] });
  return groups;
}

export function buildTrace(events: readonly TraceEventInput[]): TraceModel {
  const timeline = buildTimeline(events);
  const ms = timeline.replayMs;
  const real = timeline.missionMs;
  const drafts = [...groupSteps(events)].map(([key, group]) => ({ key, ...group }));
  drafts.sort((a, b) => a.idx[0] - b.idx[0]);

  const perAgent = new Map<string, number>();
  const totals = new Map<string, number>();
  const retried = new Set<string>();
  for (const d of drafts) {
    const agent = events[d.idx[0]]?.agent ?? "manager";
    totals.set(agent, (totals.get(agent) ?? 0) + 1);
    if (d.attempt > 1) retried.add(agent);
  }

  const steps: TraceStep[] = drafts.map(({ key, attempt, idx }) => {
    const first = idx[0];
    const last = idx[idx.length - 1];
    const agent = events[first]?.agent ?? "manager";
    const isRoot = key === "root";
    const nth = (perAgent.get(agent) ?? 0) + 1;
    perAgent.set(agent, nth);
    const base = agentLabel(agent);
    const numbered = (totals.get(agent) ?? 1) > 1 ? `${base} ${nth}` : base;
    const label = retried.has(agent) ? `${base} (attempt ${attempt})` : numbered;

    let finishedAt = -1;
    for (const i of idx) {
      const t = events[i].type;
      if (t === "task_finished" || (isRoot && t === "mission_finished")) finishedAt = i;
    }
    let endIndex: number | null = finishedAt >= 0 ? finishedAt : null;
    if (endIndex === null && agent === "owner") endIndex = last;

    const tools: TraceToolSpan[] = [];
    const open = new Map<string, TraceToolSpan[]>();
    const marks: TraceMark[] = [];
    let modelCalls = 0;
    let toolCalls = 0;
    let errors = 0;
    let errorMs: number | null = null;
    let tokens: number | null = null;
    let costUsd: number | null = null;
    for (const i of idx) {
      const e = events[i];
      if (typeof e.tokens === "number") tokens = (tokens ?? 0) + e.tokens;
      if (typeof e.costUsd === "number") costUsd = (costUsd ?? 0) + e.costUsd;
      if (e.type === "tool_call") {
        toolCalls++;
        const span: TraceToolSpan = {
          tool: e.tool ?? "tool",
          startMs: ms[i],
          endMs: null,
          realDurationMs: null,
          errorMs: null,
          eventIndex: i,
          summary: e.summary,
        };
        tools.push(span);
        const list = open.get(span.tool);
        if (list) list.push(span);
        else open.set(span.tool, [span]);
      } else if (e.type === "tool_result") {
        const list = open.get(e.tool ?? "tool");
        const span = list?.shift();
        if (span) {
          span.endMs = ms[i];
          span.realDurationMs = Math.max(0, real[i] - real[span.eventIndex]);
        }
      }
      const kind = MARK_OF[e.type];
      if (kind) {
        marks.push({ kind, ms: ms[i], eventIndex: i, summary: e.summary });
        if (kind === "model") modelCalls++;
        if (kind === "error") {
          errors++;
          if (errorMs === null) errorMs = ms[i];
          const live = tools.filter((s) => s.endMs === null || s.endMs >= ms[i]).pop();
          if (live && live.errorMs === null) live.errorMs = ms[i];
        }
      }
    }

    const startMs = ms[first];
    const endMs = endIndex === null ? null : ms[endIndex];
    return {
      key: isRoot ? "root" : key,
      agent,
      label,
      isRoot,
      attempt,
      startMs,
      endMs,
      errorMs,
      realDurationMs: endIndex === null ? null : Math.max(0, real[endIndex] - real[first]),
      firstEvent: first,
      lastEvent: last,
      eventCount: idx.length,
      modelCalls,
      toolCalls,
      errors,
      tokens,
      costUsd,
      tools,
      marks,
    };
  });

  steps.sort((a, b) => (a.isRoot ? -1 : b.isRoot ? 1 : a.firstEvent - b.firstEvent));
  const root = steps.find((s) => s.isRoot) ?? steps[0];
  return { steps, root, timeline, summaries: events.map((e) => e.summary), eventCount: events.length };
}

export function spanState(startMs: number, endMs: number | null, errorMs: number | null, t: number): TraceState {
  if (t < startMs) return "pending";
  if (errorMs !== null && errorMs <= t) return "error";
  if (endMs !== null && endMs <= t) return "done";
  return "running";
}

export function groupState(
  members: readonly { startMs: number; endMs: number | null; errorMs: number | null }[],
  t: number,
): TraceState {
  const states = members.map((m) => spanState(m.startMs, m.endMs, m.errorMs, t));
  if (states.length === 0 || states.every((s) => s === "pending")) return "pending";
  if (states.some((s) => s === "error")) return "error";
  if (states.every((s) => s === "done")) return "done";
  return "running";
}

export type TraceTreeNode = {
  id: string;
  kind: "mission" | "step" | "tool";
  label: string;
  agent: string;
  startMs: number;
  endMs: number | null;
  errorMs: number | null;
  realDurationMs: number | null;
  eventCount: number | null;
  tokens: number | null;
  costUsd: number | null;
  detail: string;
  children: TraceTreeNode[];
};

export function buildTree(trace: TraceModel): TraceTreeNode {
  const toNode = (s: TraceStep): TraceTreeNode => ({
    id: s.key,
    kind: s.isRoot ? "mission" : "step",
    label: s.label,
    agent: s.agent,
    startMs: s.startMs,
    endMs: s.endMs,
    errorMs: s.errorMs,
    realDurationMs: s.realDurationMs,
    eventCount: s.eventCount,
    tokens: s.tokens,
    costUsd: s.costUsd,
    detail: `${s.modelCalls} model, ${s.toolCalls} tool`,
    children: s.isRoot
      ? []
      : s.tools.map((t, n) => ({
          id: `${s.key}#${n}`,
          kind: "tool" as const,
          label: t.tool,
          agent: s.agent,
          startMs: t.startMs,
          endMs: t.endMs,
          errorMs: t.errorMs,
          realDurationMs: t.realDurationMs,
          eventCount: null,
          tokens: null,
          costUsd: null,
          detail: t.summary,
          children: [],
        })),
  });
  const rootNode = toNode(trace.root);
  rootNode.children = trace.steps.filter((s) => !s.isRoot).map(toNode);
  return rootNode;
}

export function flattenTree(node: TraceTreeNode, expanded: ReadonlySet<string>, depth = 0): { node: TraceTreeNode; depth: number }[] {
  const rows = [{ node, depth }];
  if (node.children.length > 0 && expanded.has(node.id)) {
    for (const child of node.children) rows.push(...flattenTree(child, expanded, depth + 1));
  }
  return rows;
}

export type WaterfallBar = {
  stepKey: string;
  label: string;
  startMs: number;
  endMs: number | null;
  errorMs: number | null;
  realDurationMs: number | null;
  tools: TraceToolSpan[];
  marks: TraceMark[];
};
export type WaterfallRow = { bars: WaterfallBar[] };
export type WaterfallLane = { agent: string; label: string; rows: WaterfallRow[] };
export type Waterfall = { durationMs: number; lanes: WaterfallLane[] };

export function buildWaterfall(trace: TraceModel): Waterfall {
  const end = trace.timeline.durationMs;
  const order: string[] = [];
  const byAgent = new Map<string, TraceStep[]>();
  for (const s of trace.steps) {
    if (!byAgent.has(s.agent)) {
      byAgent.set(s.agent, []);
      order.push(s.agent);
    }
    byAgent.get(s.agent)?.push(s);
  }
  const lanes = order.map((agent): WaterfallLane => {
    const rows: { bars: WaterfallBar[]; lastEnd: number }[] = [];
    for (const s of byAgent.get(agent) ?? []) {
      const barEnd = s.endMs ?? end;
      const bar: WaterfallBar = {
        stepKey: s.key,
        label: s.label,
        startMs: s.startMs,
        endMs: s.endMs,
        errorMs: s.errorMs,
        realDurationMs: s.realDurationMs,
        tools: s.tools,
        marks: s.marks,
      };
      const row = rows.find((r) => r.lastEnd <= s.startMs);
      if (row) {
        row.bars.push(bar);
        row.lastEnd = barEnd;
      } else {
        rows.push({ bars: [bar], lastEnd: barEnd });
      }
    }
    return { agent, label: agentLabel(agent), rows: rows.map((r) => ({ bars: r.bars })) };
  });
  return { durationMs: end, lanes };
}

export function axisTicks(durationMs: number, target = 8): number[] {
  if (!(durationMs > 0)) return [0];
  const raw = durationMs / target;
  const steps = [100, 200, 500, 1000, 2000, 5000, 10_000, 30_000, 60_000, 120_000, 300_000];
  const step = steps.find((s) => s >= raw) ?? 600_000;
  const ticks: number[] = [];
  for (let t = 0; t <= durationMs; t += step) ticks.push(t);
  return ticks;
}

export type GraphMode = "aggregated" | "expanded";
export type GraphMember = { startMs: number; endMs: number | null; errorMs: number | null };
export type GraphNode = {
  id: string;
  agent: string;
  label: string;
  count: number;
  col: number;
  row: number;
  rows: number;
  members: GraphMember[];
  stepKeys: string[];
};
export type GraphEdgeKind = "dispatch" | "handoff" | "approval";
export type GraphEdge = {
  id: string;
  from: string;
  to: string;
  kind: GraphEdgeKind;
  atMs: number;
  count: number;
  order: number;
};
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[]; cols: number };

function latestAttempt(steps: TraceStep[]): TraceStep[] {
  const latest = Math.max(...steps.map((s) => s.attempt));
  return steps.filter((s) => s.attempt === latest);
}

type RawEdge = { fromAgent: string; toAgent: string; fromSteps: TraceStep[]; toSteps: TraceStep[]; kind: GraphEdgeKind; atMs: number };

export function buildGraph(trace: TraceModel, events: readonly TraceEventInput[], mode: GraphMode): Graph {
  const agents: string[] = [];
  const stepsOf = new Map<string, TraceStep[]>();
  for (const s of trace.steps) {
    if (!stepsOf.has(s.agent)) {
      stepsOf.set(s.agent, []);
      agents.push(s.agent);
    }
    stepsOf.get(s.agent)?.push(s);
  }
  const col = new Map(agents.map((a, i) => [a, i]));

  const nodes: GraphNode[] = [];
  const nodeIdOf = new Map<string, string>();
  for (const agent of agents) {
    const list = stepsOf.get(agent) ?? [];
    if (mode === "aggregated") {
      nodes.push({
        id: agent,
        agent,
        label: agentLabel(agent),
        count: list.length,
        col: col.get(agent) ?? 0,
        row: 0,
        rows: 1,
        members: list.map((s) => ({ startMs: s.startMs, endMs: s.endMs, errorMs: s.errorMs })),
        stepKeys: list.map((s) => s.key),
      });
      for (const s of list) nodeIdOf.set(s.key, agent);
    } else {
      list.forEach((s, row) => {
        nodes.push({
          id: s.key,
          agent,
          label: s.label,
          count: 1,
          col: col.get(agent) ?? 0,
          row,
          rows: list.length,
          members: [{ startMs: s.startMs, endMs: s.endMs, errorMs: s.errorMs }],
          stepKeys: [s.key],
        });
        nodeIdOf.set(s.key, s.key);
      });
    }
  }

  const raws: RawEdge[] = [];
  const targeted = new Set<string>();
  events.forEach((e, i) => {
    if (e.type !== "handoff" || !e.handoffFrom || !e.handoffTo) return;
    const fromSteps = (stepsOf.get(e.handoffFrom) ?? []).filter((s) => s.firstEvent <= i);
    const later = (stepsOf.get(e.handoffTo) ?? []).filter((s) => s.firstEvent >= i);
    const toSteps = later.length > 0 ? [later[0]] : (stepsOf.get(e.handoffTo) ?? []).slice(-1);
    if (fromSteps.length === 0 || toSteps.length === 0) return;
    toSteps.forEach((s) => targeted.add(s.key));
    raws.push({
      fromAgent: e.handoffFrom,
      toAgent: e.handoffTo,
      fromSteps: e.handoffFrom === "manager" ? [trace.root] : latestAttempt(fromSteps),
      toSteps,
      kind: "handoff",
      atMs: trace.timeline.replayMs[i],
    });
  });
  for (const s of trace.steps) {
    if (s.isRoot || s.agent === "owner" || targeted.has(s.key)) continue;
    raws.push({ fromAgent: "manager", toAgent: s.agent, fromSteps: [trace.root], toSteps: [s], kind: "dispatch", atMs: s.startMs });
  }
  for (const s of trace.steps) {
    if (s.agent !== "owner") continue;
    const asked = events
      .map((e, i) => ({ e, i }))
      .filter(({ e, i }) => e.type === "approval_requested" && i < s.firstEvent)
      .pop();
    const from = asked ? trace.steps.find((x) => x.agent === asked.e.agent && x.firstEvent <= asked.i && x.lastEvent >= asked.i) : undefined;
    if (from) raws.push({ fromAgent: from.agent, toAgent: "owner", fromSteps: [from], toSteps: [s], kind: "approval", atMs: s.startMs });
  }
  raws.sort((a, b) => a.atMs - b.atMs);

  const edges: GraphEdge[] = [];
  const seen = new Map<string, GraphEdge>();
  for (const r of raws) {
    for (const f of r.fromSteps) {
      for (const t of r.toSteps) {
        const from = nodeIdOf.get(f.key);
        const to = nodeIdOf.get(t.key);
        if (!from || !to || from === to) continue;
        const id = `${from}>${to}`;
        const existing = seen.get(id);
        if (existing) {
          existing.count++;
          continue;
        }
        const edge: GraphEdge = { id, from, to, kind: r.kind, atMs: r.atMs, count: 1, order: 0 };
        seen.set(id, edge);
        edges.push(edge);
      }
    }
  }
  edges.sort((a, b) => a.atMs - b.atMs);
  edges.forEach((e, i) => (e.order = i + 1));
  return { nodes, edges, cols: agents.length };
}

export function indexAtMs(replayMs: readonly number[], t: number): number {
  let lo = 0;
  let hi = replayMs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (replayMs[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

export function formatSpan(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "running";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${m} min`;
  return s > 0 ? `${m} min ${s} s` : `${m} min`;
}
