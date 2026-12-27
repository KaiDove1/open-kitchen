import test from "node:test";
import assert from "node:assert/strict";
import { MISSION_STEP_IDS, missionBoardLabel, missionBoardSummary, missionStepLine, missionStepsDone } from "../../lib/contracts/cafe.ts";
import type { MissionBoardState } from "../../lib/contracts/cafe.ts";
import type { ReplayBundle, ReplayEvent } from "../../lib/contracts/replay.ts";
import { DEMO_BUNDLE } from "../../lib/demo/demoBundle.ts";
import { buildCafeTimeline, cafeFrameAt } from "../../lib/cafe/cafeTimeline.ts";
import { buildMissionBoards, missionBoardAt, missionEndIndex } from "../../lib/cafe/missionBoard.ts";
import { bubbleHangsBelow, bubbleKeepsWallMapClear } from "../../lib/cafe/placement.ts";
import { MISSION_BOARD, missionLampX, WALL, WALL_MAP } from "../../lib/cafe/layout.ts";
import { buildTimeline, visibleCount } from "../../lib/replay/timeline.ts";

const events = DEMO_BUNDLE.events;
const retryAt = events.findIndex((e) => e.type === "handoff" && e.handoffFrom === "checker" && e.handoffTo === "drafter");
const requestedAt = events.findIndex((e) => e.type === "approval_requested");
const decidedAt = events.findIndex((e) => e.type === "approval_decided");
const lastCheckEnd = events.findLastIndex((e) => e.type === "task_finished" && e.agent === "checker");

const withEvents = (list: ReplayEvent[], mission: Partial<ReplayBundle["mission"]> = {}): ReplayBundle => ({
  ...DEMO_BUNDLE,
  mission: { ...DEMO_BUNDLE.mission, ...mission },
  events: list,
});

const changes = (values: number[]) => values.filter((v, i) => i === 0 || v !== values[i - 1]);
const counts = (boards: MissionBoardState[]) => changes(boards.map(missionStepsDone));
const upTo = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
const TOTAL = MISSION_STEP_IDS.length;

test("demo, with the retry: lamps light one by one, one goes out when the draft is sent back, then all light", () => {
  assert.ok(retryAt > 0 && lastCheckEnd > retryAt);
  const boards = buildMissionBoards(DEMO_BUNDLE);
  assert.equal(boards.length, events.length + 1);
  assert.deepEqual(counts(boards), [...upTo(TOTAL - 2), TOTAL - 3, TOTAL - 2, TOTAL - 1, TOTAL]);
  const redraft = events.findIndex((e, i) => i > retryAt && e.type === "task_started" && e.agent === "drafter");
  assert.equal(boards[redraft].steps.draft, "done");
  assert.equal(boards[redraft + 1].steps.draft, "active");
  assert.equal(boards[redraft + 1].steps.check, "todo");
});

test("without the retry the lamp count never goes down", () => {
  const boards = buildMissionBoards(withEvents([...events.slice(0, retryAt), ...events.slice(lastCheckEnd + 1)]));
  assert.deepEqual(counts(boards), upTo(TOTAL));
});

test("the status waits for the owner until the decision and is never done early", () => {
  const boards = buildMissionBoards(DEMO_BUNDLE);
  assert.equal(boards[0].status, "queued");
  boards.forEach((b, shown) => {
    const expected = shown === 0 ? "queued" : shown <= requestedAt ? "running" : shown <= decidedAt ? "waiting_approval" : "done";
    assert.equal(b.status, expected, `after ${shown} events`);
    assert.equal(b.steps.approve === "done", shown > decidedAt);
    assert.equal(b.steps.check === "done" && shown <= retryAt, false);
  });
});

test("replay times, seeking forward and back, read the board of the events shown at that time", () => {
  const timeline = buildTimeline(events);
  const boards = buildMissionBoards(DEMO_BUNDLE);
  const cafe = buildCafeTimeline(DEMO_BUNDLE, timeline, 1);
  const end = timeline.replayMs.at(-1)!;
  const times = [0, end * 0.25, timeline.replayMs[retryAt], end * 0.9, end, end * 0.25, 0];
  for (const t of times) {
    const want = boards[visibleCount(timeline, t)];
    assert.deepEqual(missionBoardAt(boards, timeline, t), want);
    assert.deepEqual(cafeFrameAt(cafe, t).board, want);
  }
  assert.ok(missionStepsDone(cafeFrameAt(cafe, end * 0.25).board!) < missionStepsDone(cafeFrameAt(cafe, end).board!));
  cafe.frames.forEach((f, i) => assert.deepEqual(f.board, boards[i]));
});

test("events that change nothing hand back the same board object", () => {
  const boards = buildMissionBoards(DEMO_BUNDLE);
  const thought = events.findIndex((e, i) => i > 0 && e.type === "thought");
  assert.ok(thought > 0);
  assert.equal(boards[thought + 1], boards[thought]);
  assert.ok(new Set(boards).size < boards.length / 2);
});

test("a rejected mission ends cancelled with Approval stopped", () => {
  const last = buildMissionBoards(withEvents(events, { status: "cancelled" })).at(-1)!;
  assert.equal(last.status, "cancelled");
  assert.equal(last.steps.approve, "stopped");
});

test("a check with no approval request ends stopped, and nothing is left in progress", () => {
  const cut = events.slice(0, requestedAt).filter((e) => e.type !== "mission_finished");
  const lastCheck = cut.findLastIndex((e) => e.type === "task_started" && e.agent === "checker");
  const last = buildMissionBoards(withEvents(cut.slice(0, lastCheck + 1), { status: "failed" })).at(-1)!;
  assert.equal(last.steps.check, "stopped");
  assert.equal(last.status, "failed");
  assert.equal(missionEndIndex(withEvents(cut, { status: "failed" })), cut.length - 1);
});

test("a pricer error stops the Prices lamp only", () => {
  const at = events.findIndex((e) => e.type === "task_started" && e.agent === "pricer");
  const before = buildMissionBoards(DEMO_BUNDLE)[at + 1];
  const failed = { ...events[at], id: "error", type: "error" as const };
  const after = buildMissionBoards(withEvents([...events.slice(0, at + 1), failed], { status: "running" })).at(-1)!;
  assert.deepEqual(after.steps, { ...before.steps, price: "stopped" });
});

test("a failed mission where scoring never started shows Scouts stopped, only at its end", () => {
  const sample = (type: ReplayEvent["type"]) => events.find((e) => e.type === type)!;
  const scout = (type: ReplayEvent["type"]): ReplayEvent => ({ ...sample(type), id: `scout-${type}`, agent: "scout", type });
  const list: ReplayEvent[] = [
    scout("task_started"),
    scout("error"),
    scout("task_finished"),
    { ...sample("handoff"), agent: "manager", handoffFrom: "scout", handoffTo: "manager" },
    { ...sample("mission_finished"), agent: "manager" },
  ];
  const boards = buildMissionBoards({ ...withEvents(list, { status: "failed" }), truncated: false });
  assert.equal(boards[4].steps.scout, "done");
  const last = boards.at(-1)!;
  assert.equal(last.steps.scout, "stopped");
  assert.equal(last.steps.score, "todo");
  assert.equal(last.status, "failed");
  for (const status of ["done", "cancelled"] as const) {
    assert.equal(buildMissionBoards({ ...withEvents(list, { status }), truncated: false }).at(-1)!.steps.scout, "done", status);
  }
});

test("only a demo mission's title reaches the board", () => {
  assert.equal(buildMissionBoards(DEMO_BUNDLE)[0].label, missionBoardLabel(DEMO_BUNDLE.mission));
  const real = buildMissionBoards(withEvents(events, { isDemo: false, title: "Scout: a private request" }));
  for (const b of real) assert.equal(b.label, "Owner's mission");
  assert.ok(missionBoardLabel({ isDemo: true, title: "x".repeat(200) }).length <= 60);
});

test("the text names every stage and the count", () => {
  const last = buildMissionBoards(DEMO_BUNDLE).at(-1)!;
  assert.match(missionBoardSummary(last), new RegExp(`${TOTAL} of ${TOTAL} steps done`));
  assert.equal(new Set(MISSION_STEP_IDS.map((id) => missionStepLine(id, last.steps[id]))).size, TOTAL);
});

test("only the manager's speech bubble hangs below", () => {
  assert.equal(bubbleHangsBelow("manager"), true);
  assert.equal(bubbleKeepsWallMapClear("manager"), true);
  for (const role of ["scout_1", "scout_2", "scout_3", "menu", "analyst", "pricer", "forecaster", "drafter", "checker"] as const) {
    assert.equal(bubbleHangsBelow(role), false, role);
    assert.equal(bubbleKeepsWallMapClear(role), false, role);
  }
});

test("mission board layout: lamps and strip inside the case, nothing overlapping, above the wall and the map", () => {
  const { case: box, lamp, strip, faceZ, plateDepth } = MISSION_BOARD;
  const rect = (x: number, y: number, w: number, h: number) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 });
  const outer = rect(box.centre[0], box.centre[1], box.width, box.height);
  const lamps = MISSION_STEP_IDS.map((_, i) => rect(missionLampX(i), lamp.y, lamp.width, lamp.height));
  const bar = rect(strip.x, strip.y, strip.width, strip.height);
  for (const r of [...lamps, bar]) assert.ok(r.x0 >= outer.x0 && r.x1 <= outer.x1 && r.y0 >= outer.y0 && r.y1 <= outer.y1);
  lamps.forEach((r, i) => {
    if (i > 0) assert.ok(r.x0 > lamps[i - 1].x1, `lamp ${i} overlaps its neighbour`);
    assert.ok(r.y0 > bar.y1, `lamp ${i} overlaps the strip`);
  });
  assert.ok(outer.y0 >= WALL.height + WALL.capHeight - 1e-9);
  assert.ok(faceZ > box.centre[2] + box.depth / 2 + plateDepth);
  assert.ok(outer.x1 <= -1.6 + 1e-9);
  assert.ok(outer.y0 > WALL_MAP.centre[1] + WALL_MAP.height / 2);
});
