import test from "node:test";
import assert from "node:assert/strict";
import type { ReplayEvent } from "../../lib/contracts/replay.ts";
import { DEMO_BUNDLE } from "../../lib/demo/demoBundle.ts";
import {
  axisTicks,
  buildGraph,
  buildTree,
  buildTrace,
  buildWaterfall,
  flattenTree,
  formatSpan,
  groupState,
  indexAtMs,
  spanState,
} from "../../lib/trace/trace.ts";

function ev(id: number, agent: string, type: ReplayEvent["type"], at: number, extra: Partial<ReplayEvent> = {}): ReplayEvent {
  return {
    id: String(id),
    agent,
    type,
    summary: `${agent} ${type}`,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) + at).toISOString(),
    taskId: null,
    ...extra,
  };
}

const small: ReplayEvent[] = [
  ev(1, "manager", "mission_started", 0, { taskId: "m" }),
  ev(2, "scout", "task_started", 100, { taskId: "s1" }),
  ev(3, "scout", "task_started", 110, { taskId: "s2" }),
  ev(4, "scout", "thought", 200, { taskId: "s1" }),
  ev(5, "scout", "tool_call", 300, { taskId: "s1", tool: "web_search" }),
  ev(6, "scout", "tool_result", 900, { taskId: "s1", tool: "web_search" }),
  ev(7, "scout", "error", 950, { taskId: "s2" }),
  ev(8, "scout", "task_finished", 1000, { taskId: "s1" }),
  ev(9, "scout", "task_finished", 1100, { taskId: "s2" }),
  ev(10, "manager", "handoff", 1200, { taskId: "m", handoffFrom: "scout", handoffTo: "manager" }),
  ev(11, "manager", "handoff", 1300, { taskId: "m", handoffFrom: "manager", handoffTo: "analyst" }),
  ev(12, "analyst", "task_started", 1400, { taskId: "a" }),
  ev(13, "analyst", "task_finished", 1900, { taskId: "a" }),
  ev(14, "manager", "mission_finished", 2000, { taskId: "m" }),
];

test("steps: root first, scouts numbered, counts and tool spans", () => {
  const t = buildTrace(small);
  assert.deepEqual(t.steps.map((s) => s.label), ["Manager", "Scout 1", "Scout 2", "Analyst"]);
  assert.equal(t.root.isRoot, true);
  assert.equal(t.root.endMs, 2000);
  const s1 = t.steps[1];
  assert.equal(s1.modelCalls, 1);
  assert.equal(s1.toolCalls, 1);
  assert.equal(s1.tools[0].tool, "web_search");
  assert.equal(s1.tools[0].endMs, 900);
  assert.equal(s1.tools[0].realDurationMs, 600);
  assert.equal(s1.realDurationMs, 900);
  assert.equal(t.steps[2].errors, 1);
  assert.equal(t.steps[2].errorMs, 950);
  assert.equal(t.steps[1].tokens, null);
});

test("tool_result without a call and a call without a result do not throw", () => {
  const t = buildTrace([ev(1, "manager", "mission_started", 0, { taskId: "m" }), ev(2, "scout", "tool_result", 10, { taskId: "x", tool: "web_fetch" }), ev(3, "scout", "tool_call", 20, { taskId: "x", tool: "web_fetch" })]);
  assert.equal(t.steps[1].tools.length, 1);
  assert.equal(t.steps[1].tools[0].endMs, null);
});

test("no events gives an empty model", () => {
  const t = buildTrace([]);
  assert.equal(t.steps.length, 0);
});

test("optional tokens and cost are summed when present", () => {
  const t = buildTrace([
    { ...ev(1, "manager", "mission_started", 0, { taskId: "m" }), tokens: 10, costUsd: 0.5 },
    { ...ev(2, "manager", "thought", 5, { taskId: "m" }), tokens: 5, costUsd: 0.25 },
  ]);
  assert.equal(t.root.tokens, 15);
  assert.equal(t.root.costUsd, 0.75);
});

test("state helpers", () => {
  assert.equal(spanState(10, 20, null, 5), "pending");
  assert.equal(spanState(10, 20, null, 10), "running");
  assert.equal(spanState(10, 20, null, 20), "done");
  assert.equal(spanState(10, null, null, 99), "running");
  assert.equal(spanState(10, 20, 15, 16), "error");
  assert.equal(spanState(10, 20, 15, 12), "running");
  assert.equal(groupState([], 5), "pending");
  assert.equal(groupState([{ startMs: 1, endMs: 2, errorMs: null }, { startMs: 5, endMs: 9, errorMs: null }], 3), "running");
  assert.equal(groupState([{ startMs: 1, endMs: 2, errorMs: null }, { startMs: 5, endMs: 9, errorMs: null }], 9), "done");
});

test("tree: mission, steps, tools; flatten follows the expanded set", () => {
  const tree = buildTree(buildTrace(small));
  assert.equal(tree.kind, "mission");
  assert.deepEqual(tree.children.map((c) => c.label), ["Scout 1", "Scout 2", "Analyst"]);
  assert.equal(tree.children[0].children[0].kind, "tool");
  assert.equal(flattenTree(tree, new Set()).length, 1);
  assert.equal(flattenTree(tree, new Set([tree.id])).length, 4);
  assert.equal(flattenTree(tree, new Set([tree.id, tree.children[0].id])).length, 5);
});

test("waterfall: one lane per agent in first-seen order, overlapping steps get their own rows", () => {
  const w = buildWaterfall(buildTrace(small));
  assert.deepEqual(w.lanes.map((l) => l.agent), ["manager", "scout", "analyst"]);
  const scout = w.lanes[1];
  assert.equal(scout.rows.length, 2);
  assert.equal(scout.rows[0].bars[0].label, "Scout 1");
  assert.equal(w.durationMs, 2000);
});

test("waterfall: sequential steps of one agent share a row", () => {
  const w = buildWaterfall(
    buildTrace([
      ev(1, "manager", "mission_started", 0, { taskId: "m" }),
      ev(2, "drafter", "task_started", 10, { taskId: "d1" }),
      ev(3, "drafter", "task_finished", 20, { taskId: "d1" }),
      ev(4, "drafter", "task_started", 30, { taskId: "d2" }),
      ev(5, "drafter", "task_finished", 40, { taskId: "d2" }),
    ]),
  );
  const drafter = w.lanes.find((l) => l.agent === "drafter");
  assert.equal(drafter?.rows.length, 1);
  assert.equal(drafter?.rows[0].bars.length, 2);
});

test("graph aggregated: one node per agent with a count, edges in hand-off order", () => {
  const trace = buildTrace(small);
  const g = buildGraph(trace, small, "aggregated");
  assert.deepEqual(g.nodes.map((n) => [n.id, n.count]), [["manager", 1], ["scout", 2], ["analyst", 1]]);
  assert.deepEqual(g.edges.map((e) => `${e.from}>${e.to}`), ["manager>scout", "scout>manager", "manager>analyst"]);
  assert.deepEqual(g.edges.map((e) => e.order), [1, 2, 3]);
  assert.equal(g.edges[1].count, 2);
  assert.equal(g.edges[0].count, 2);
  assert.equal(g.edges[2].count, 1);
});

test("graph expanded: one node per step, scouts stacked in one column", () => {
  const trace = buildTrace(small);
  const g = buildGraph(trace, small, "expanded");
  assert.equal(g.nodes.length, 4);
  const scouts = g.nodes.filter((n) => n.agent === "scout");
  assert.equal(scouts[0].col, scouts[1].col);
  assert.deepEqual(scouts.map((n) => n.row), [0, 1]);
  assert.equal(scouts[0].rows, 2);
  const into = g.edges.filter((e) => e.to === "root").map((e) => e.from);
  assert.equal(into.length, 2);
});

test("repeated hand-offs merge into one edge with a count", () => {
  const events = [
    ev(1, "manager", "mission_started", 0, { taskId: "m" }),
    ev(2, "manager", "handoff", 10, { taskId: "m", handoffFrom: "manager", handoffTo: "drafter" }),
    ev(3, "drafter", "task_started", 20, { taskId: "d1" }),
    ev(4, "drafter", "task_finished", 30, { taskId: "d1" }),
    ev(5, "manager", "handoff", 40, { taskId: "m", handoffFrom: "manager", handoffTo: "drafter" }),
    ev(6, "drafter", "task_started", 50, { taskId: "d2" }),
    ev(7, "drafter", "task_finished", 60, { taskId: "d2" }),
  ];
  const trace = buildTrace(events);
  const agg = buildGraph(trace, events, "aggregated");
  assert.equal(agg.edges.length, 1);
  assert.equal(agg.edges[0].count, 2);
  assert.equal(agg.nodes[1].count, 2);
  assert.equal(buildGraph(trace, events, "expanded").edges.length, 2);
});

test(`the demo mission: every view is built from the same ${DEMO_BUNDLE.events.length} events`, () => {
  const events = DEMO_BUNDLE.events;
  assert.ok(events.length > 0);
  const trace = buildTrace(events);
  assert.equal(trace.eventCount, events.length);
  assert.equal(trace.steps.reduce((n, s) => n + s.eventCount, 0), events.length);
  const tree = buildTree(trace);
  assert.equal(tree.children.length, trace.steps.length - 1);
  const w = buildWaterfall(trace);
  assert.equal(w.lanes.find((l) => l.agent === "scout")?.rows.length, 3);
  const agg = buildGraph(trace, events, "aggregated");
  const exp = buildGraph(trace, events, "expanded");
  assert.equal(agg.nodes.find((n) => n.agent === "scout")?.count, 3);
  assert.equal(exp.nodes.length, trace.steps.length);
  assert.ok(exp.nodes.length > agg.nodes.length);
  assert.ok(agg.edges.some((e) => e.from === "drafter" && e.to === "checker"));
  assert.ok(agg.edges.some((e) => e.from === "checker" && e.to === "owner"));
  assert.ok(agg.edges.some((e) => e.from === "checker" && e.to === "drafter"));
  const attempts = events.filter((e) => e.type === "handoff" && e.handoffTo === "drafter").length;
  assert.ok(attempts > 1);
  for (const agent of ["drafter", "checker"]) {
    const steps = trace.steps.filter((s) => s.agent === agent);
    assert.equal(agg.nodes.find((n) => n.agent === agent)?.count, attempts);
    assert.deepEqual(steps.map((s) => s.attempt), Array.from({ length: attempts }, (_, i) => i + 1));
    assert.deepEqual(steps.map((s) => s.label.match(/\(attempt (\d+)\)$/)?.[1]), steps.map((s) => String(s.attempt)));
    assert.equal(w.lanes.find((l) => l.agent === agent)?.rows.length, 1);
  }
  for (const [i, s] of trace.steps.filter((x) => x.agent === "drafter").entries()) {
    const check = trace.steps.filter((x) => x.agent === "checker")[i];
    assert.ok(s.endMs !== null && s.endMs <= check.startMs, `attempt ${i + 1}: the drafter is finished before its check starts`);
  }
  assert.equal(agg.edges.find((e) => e.from === "drafter" && e.to === "checker")?.count, attempts);
  assert.equal(agg.edges.find((e) => e.from === "checker" && e.to === "drafter")?.count, attempts - 1);
});

test("indexAtMs, axisTicks and formatSpan", () => {
  assert.equal(indexAtMs([0, 10, 20], -5), 0);
  assert.equal(indexAtMs([0, 10, 20], 10), 1);
  assert.equal(indexAtMs([0, 10, 20], 999), 2);
  assert.deepEqual(axisTicks(0), [0]);
  assert.deepEqual(axisTicks(4000, 4), [0, 1000, 2000, 3000, 4000]);
  assert.equal(formatSpan(null), "running");
  assert.equal(formatSpan(14), "14 ms");
  assert.equal(formatSpan(1500), "1.5 s");
  assert.equal(formatSpan(125_000), "2 min 5 s");
});
