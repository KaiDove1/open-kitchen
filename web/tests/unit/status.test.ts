import test from "node:test";
import assert from "node:assert/strict";
import { crewActivity } from "../../lib/server/crew/status.ts";
import type { CrewActivityLine } from "../../lib/contracts/crew.ts";

const T0 = Date.parse("2026-01-01T12:00:00Z");
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
const now = (min: number) => new Date(T0 + min * 60_000);
const line = (min: number, event: string, agent: string | null, agentId: string | null = null, task: string | null = null): CrewActivityLine =>
  ({ time: at(min), event, agent, agentId, task });

test("empty log: no agents, no runs", () => {
  const r = crewActivity([], now(0));
  assert.equal(r.byAgent.size, 0);
  assert.deepEqual(r.runs, []);
});

test("request then start then stop: one run, ends recent", () => {
  const lines = [
    line(0, "PreToolUse", "web-ui", null, "build page"),
    line(0.1, "SubagentStart", "web-ui", "a1"),
    line(5, "SubagentStop", "", "a1"),
  ];
  const r = crewActivity(lines, now(10));
  assert.equal(r.runs.length, 1);
  assert.equal(r.runs[0].agentId, "a1");
  assert.equal(r.runs[0].task, "build page");
  assert.equal(r.runs[0].endedAt, at(5));
  const a = r.byAgent.get("web-ui")!;
  assert.equal(a.status, "recent");
  assert.equal(a.currentTask, null);
  assert.equal(a.lastTask, "build page");
  assert.equal(a.runCount, 1);
});

test("open run with an id is working until staleAfter, then stale and idle/recent", () => {
  const lines = [line(0, "SubagentStart", "web-data", "b1", "t")];
  assert.equal(crewActivity(lines, now(119)).byAgent.get("web-data")!.status, "working");
  assert.equal(crewActivity(lines, now(120)).byAgent.get("web-data")!.status, "working"); // exactly at the limit
  const stale = crewActivity(lines, now(121));
  assert.equal(stale.runs[0].stale, true);
  // stale counts as ended at its start, which is 121 minutes ago: older than the 60 minute window
  assert.equal(stale.byAgent.get("web-data")!.status, "idle");
});

test("pending request (no start) works for pendingMinutes, then goes stale", () => {
  const lines = [line(0, "PreToolUse", "cafe-3d", null, "x")];
  assert.equal(crewActivity(lines, now(2)).byAgent.get("cafe-3d")!.status, "working");
  const later = crewActivity(lines, now(2.5));
  assert.equal(later.runs[0].stale, true);
  assert.equal(later.byAgent.get("cafe-3d")!.status, "recent"); // counted as ended at its start, 2.5 min ago
});

test("recent window boundary", () => {
  const lines = [line(0, "SubagentStart", "a", "i"), line(1, "SubagentStop", "a", "i")];
  assert.equal(crewActivity(lines, now(61)).byAgent.get("a")!.status, "recent"); // exactly 60 after stop
  assert.equal(crewActivity(lines, now(61.5)).byAgent.get("a")!.status, "idle");
});

test("custom thresholds are used", () => {
  const lines = [line(0, "SubagentStart", "a", "i")];
  const r = crewActivity(lines, now(11), { staleAfterMinutes: 10, recentWindowMinutes: 5 });
  assert.equal(r.runs[0].stale, true);
  assert.equal(r.byAgent.get("a")!.status, "idle");
});

test("stop matches by agentId; unknown stop is ignored; name fallback closes oldest open run", () => {
  const lines = [
    line(0, "SubagentStart", "a", "1"),
    line(1, "SubagentStart", "a", "2"),
    line(2, "SubagentStop", "", "2"),
    line(3, "SubagentStop", "", "nope"),
    line(4, "SubagentStop", "a", null),
  ];
  const r = crewActivity(lines, now(5));
  const byId = Object.fromEntries(r.runs.map((x) => [x.agentId, x.endedAt]));
  assert.equal(byId["2"], at(2));
  assert.equal(byId["1"], at(4));
});

test("two parallel runs of one agent: working while either is open, current task is the newest open", () => {
  const lines = [
    line(0, "SubagentStart", "a", "1", "old"),
    line(1, "SubagentStart", "a", "2", "new"),
    line(2, "SubagentStop", "", "2"),
  ];
  const a = crewActivity(lines, now(3)).byAgent.get("a")!;
  assert.equal(a.status, "working");
  assert.equal(a.currentTask, "old");
  assert.equal(a.runCount, 2);
});

test("lines are sorted by time, bad or unknown lines are ignored", () => {
  const lines = [
    line(5, "SubagentStop", "", "i"),
    line(0, "SubagentStart", "a", "i"),
    { time: "garbage", event: "SubagentStart", agent: "z", agentId: "q", task: null },
    line(1, "SomethingElse", "y", "w"),
    line(1, "SubagentStart", "", "e"),
  ];
  const r = crewActivity(lines, now(6));
  assert.equal(r.runs.length, 1);
  assert.equal(r.runs[0].endedAt, at(5));
  assert.deepEqual([...r.byAgent.keys()], ["a"]);
});

test("a start after a request more than pendingMinutes later is a new run", () => {
  const lines = [line(0, "PreToolUse", "a", null, "t"), line(3, "SubagentStart", "a", "i")];
  assert.equal(crewActivity(lines, now(3.5)).runs.length, 2);
});
