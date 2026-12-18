import test from "node:test";
import assert from "node:assert/strict";
import { checkApprovalDecision, isErrorResponse, textSha256, toApproval, toCheck, toDraft } from "../../lib/server/ops/rows.ts";
import { toScoreboard } from "../../lib/server/ops/scoreboard-rows.ts";
import { MISSION_STATUS_LABELS, type MissionStatus } from "../../lib/contracts/ops.ts";
import { SCOREBOARD_AGENTS, countOf } from "../../lib/contracts/scoreboard.ts";

// Step 9: checker, approvals, scoreboard. Demo values only.

// Digests computed once with the repo's Python: hashlib.sha256(text.encode()).hexdigest()
const ASCII_TEXT = "Dear organiser, latte $4.50.";
const ASCII_SHA = "6f9fa915984e1fe9dd63f8fb19f46ad40feefe231e46c3def8427bf67c492c53";
const UNI_TEXT = "Café crème – naïve 日本語 \u{1F600} $5.00";
const UNI_SHA = "e25fa4f4ea4e7c852acca08c9057dfe2e2bdaa0c8e551c36c2584d6cbecae7e5";

test("textSha256 matches Python for ASCII and non-ASCII text", () => {
  assert.equal(textSha256(ASCII_TEXT), ASCII_SHA);
  assert.equal(textSha256(UNI_TEXT), UNI_SHA);
});

const chk = (data: unknown) => toCheck({ id: "c1", data });

test("toCheck: unknown or missing verdict is needs_human and never passed", () => {
  for (const data of [{ verdict: "great", passed: true }, {}, null, { verdict: 5, passed: true }]) {
    const c = chk(data);
    assert.equal(c.verdict, "needs_human");
    assert.equal(c.passed, false);
  }
});

test("toCheck: passed needs both verdict passed and data.passed true", () => {
  assert.equal(chk({ verdict: "passed", passed: true }).passed, true);
  assert.equal(chk({ verdict: "passed", passed: false }).passed, false);
  assert.equal(chk({ verdict: "passed" }).passed, false);
  assert.equal(chk({ verdict: "retry", passed: true }).passed, false);
  assert.equal(chk({ verdict: "needs_human", passed: true }).passed, false);
});

test("toCheck: problems, unknown kind, bad entries, checked sorted, attempt", () => {
  const c = chk({
    draft_id: "d1",
    attempt: 2,
    verdict: "needs_human",
    problems: [{ kind: "number", text: "A" }, { kind: "weird", text: "B" }, { kind: "number" }, "x", null, { kind: "claim", text: 5 }],
    checked: { "price.latte": "$4.50", "lead.start_date": "2027-05-01", bad: 3 },
  });
  assert.equal(c.draftId, "d1");
  assert.equal(c.attempt, 2);
  assert.deepEqual(c.problems, [{ kind: "number", text: "A" }, { kind: "other", text: "B" }]);
  assert.deepEqual(c.checked.map((n) => n.field), ["lead.start_date", "price.latte"]);
  assert.equal(c.checked[1].from, "price plan: proposed price for latte");
  assert.equal(chk({ verdict: "passed", passed: true, attempt: 0 }).attempt, 1);
  assert.equal(chk({ verdict: "passed", passed: true, attempt: 1.5 }).attempt, 1);
  assert.equal(chk({ verdict: "passed", problems: "nope" }).problems.length, 0);
});

test("toDraft: attempt defaults to 1 and the (attempt N) suffix is stripped from the lead name", () => {
  const a = toDraft({ id: "d", title: "Application for Demo Fair (attempt 3)", data: { attempt: 3, text: "t" } });
  assert.equal(a.attempt, 3);
  assert.equal(a.leadName, "Demo Fair");
  const b = toDraft({ id: "d", title: "Application for Demo Fair", data: { text: "t" } });
  assert.equal(b.attempt, 1);
  assert.equal(b.leadName, "Demo Fair");
  assert.equal(toDraft({ id: "d", title: "Application for X", data: { attempt: "2" } }).attempt, 1);
  assert.equal(toDraft({ id: "d", title: "Application for X", data: { attempt: 0 } }).attempt, 1);
  // only a trailing suffix is removed
  assert.equal(toDraft({ id: "d", title: "Application for Fair (attempt 2) Night", data: {} }).leadName, "Fair (attempt 2) Night");
});

const row = (payload: unknown, status = "pending") => ({
  id: "a1", kind: "send_application", summary: "Send it", status, created_at: new Date("2026-01-02T03:04:05Z"),
  decided_at: null, decided_by: null, note: null, payload,
});

const OK_CHECK = { kind: "check_result", data: { verdict: "passed", passed: true, draft_id: "d1" } };
const P = { draft_id: "d1", check_id: "c1", text_sha256: ASCII_SHA };

test("toApproval: textMatches true only when the hash equals sha256 of the draft text", () => {
  assert.equal(toApproval(row(P), ASCII_TEXT, OK_CHECK).textMatches, true);
  assert.equal(toApproval(row(P), ASCII_TEXT + " ", OK_CHECK).textMatches, false);
  assert.equal(toApproval(row(P), null, OK_CHECK).textMatches, false);
  assert.equal(toApproval(row({ draft_id: "d1" }), ASCII_TEXT, OK_CHECK).textMatches, false);
  assert.equal(toApproval(row({ ...P, text_sha256: UNI_SHA }), UNI_TEXT, OK_CHECK).textMatches, true);
});

test("toApproval: checkPassed is true only for a passed check_result of the same draft", () => {
  const ck = (check: { kind: unknown; data: unknown } | null, p: unknown = P) => toApproval(row(p), ASCII_TEXT, check).checkPassed;
  const data = (over: Record<string, unknown>) => ({ kind: "check_result", data: { ...OK_CHECK.data, ...over } });
  assert.equal(ck(OK_CHECK), true);
  assert.equal(ck(null), false);
  assert.equal(ck({ ...OK_CHECK, kind: "draft" }), false);
  assert.equal(ck(data({ verdict: "needs_human" })), false);
  assert.equal(ck(data({ verdict: "retry" })), false);
  assert.equal(ck(data({ passed: false })), false);
  assert.equal(ck(data({ passed: "true" })), false);
  assert.equal(ck(data({ draft_id: "d2" })), false);
  assert.equal(ck(data({ draft_id: 1 })), false);
  assert.equal(ck(data({ draft_id: undefined })), false);
  assert.equal(ck({ kind: "check_result", data: null }), false);
  assert.equal(ck(OK_CHECK, { check_id: "c1", text_sha256: ASCII_SHA }), false); // payload.draft_id missing
  assert.equal(ck(OK_CHECK, { ...P, draft_id: null }), false);
  // textMatches and checkPassed are independent
  const v = toApproval(row(P), ASCII_TEXT + "x", OK_CHECK);
  assert.deepEqual([v.textMatches, v.checkPassed], [false, true]);
});

test("toApproval: payload is never copied into the view; unknown status becomes pending", () => {
  const v = toApproval(row({ ...P, lead_id: "L", price_plan_id: "P", secret: "x" }), ASCII_TEXT, OK_CHECK);
  assert.equal("payload" in v, false);
  assert.equal(JSON.stringify(v).includes("secret"), false);
  assert.equal(v.draftId, "d1");
  assert.equal(v.checkId, "c1");
  assert.equal(toApproval(row({}, "weird"), null, null).status, "pending");
  assert.equal(toApproval(row({}, "approved"), null, null).status, "approved");
});

test("checkApprovalDecision: valid, bad decision, unknown field, note limits", () => {
  assert.deepEqual(checkApprovalDecision({ decision: "approve" }), { decision: "approve" });
  assert.deepEqual(checkApprovalDecision({ decision: "reject", note: "  no thanks " }), { decision: "reject", note: "no thanks" });
  assert.deepEqual(checkApprovalDecision({ decision: "approve", note: "" }), { decision: "approve" });
  assert.deepEqual(checkApprovalDecision({ decision: "approve", note: "   " }), { decision: "approve" });
  assert.deepEqual(checkApprovalDecision({ decision: "approve", note: null }), { decision: "approve" });
  for (const bad of [{ decision: "maybe" }, {}, { decision: "approve", extra: 1 }, { decision: "approve", note: 5 }, null, [], "approve", { decision: "APPROVE" }]) {
    const r = checkApprovalDecision(bad);
    assert.ok(isErrorResponse(r), JSON.stringify(bad));
    assert.equal((r as { error: string }).error, "invalid");
  }
  assert.ok(!isErrorResponse(checkApprovalDecision({ decision: "approve", note: "x".repeat(500) })));
  assert.ok(isErrorResponse(checkApprovalDecision({ decision: "approve", note: "x".repeat(501) })));
  // the limit is after trim
  assert.ok(!isErrorResponse(checkApprovalDecision({ decision: "approve", note: ` ${"x".repeat(500)} ` })));
});

test("toScoreboard with no rows: zeros, every agent present, no NaN", () => {
  const s = toScoreboard({ taskRows: [], costRows: [], checkRows: [], approvalRows: [], missionRows: [], missionCost: null, since: null }, new Date("2026-01-01T00:00:00Z"));
  assert.equal(s.since, null);
  assert.equal(s.serverTime, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(s.agents.map((a) => a.agent), [...SCOREBOARD_AGENTS]);
  for (const a of s.agents) {
    assert.deepEqual(a.tasks, { count: 0, total: 0 });
    assert.equal(a.missions, 0);
    assert.equal(a.costUsd, 0);
  }
  assert.deepEqual(s.missions.done, { count: 0, total: 0 });
  assert.deepEqual(s.missions.unfinished, { count: 0, total: 0 });
  assert.equal(s.missions.costUsd, 0);
  assert.deepEqual(s.checker.needsHuman, { count: 0, total: 0 });
  assert.deepEqual(s.approvals.pending, { count: 0, total: 0 });
});

test("toScoreboard with rows: counts carry totals, unknown verdict counts as needs_human", () => {
  const s = toScoreboard(
    {
      taskRows: [{ agent: "scout", done: "3", finished: "4", missions: "2" }],
      costRows: [{ agent: "scout", cost: "0.5" }],
      checkRows: [{ verdict: "passed", n: "2" }, { verdict: "retry", n: "1" }, { verdict: "needs_human", n: "1" }, { verdict: "junk", n: "1" }],
      approvalRows: [{ status: "approved", n: "1" }, { status: "pending", n: "2" }],
      missionRows: [{ status: "done", n: "3" }, { status: "queued", n: "1" }, { status: "running", n: "1" }],
      missionCost: "1.25",
      since: new Date("2026-01-01T00:00:00Z"),
    },
    new Date("2026-01-02T00:00:00Z"),
  );
  assert.equal(s.since, "2026-01-01T00:00:00.000Z");
  const scout = s.agents.find((a) => a.agent === "scout")!;
  assert.deepEqual(scout.tasks, { count: 3, total: 4 });
  assert.equal(scout.costUsd, 0.5);
  assert.deepEqual(s.checker.needsHuman, { count: 2, total: 5 });
  assert.deepEqual(s.checker.passed, { count: 2, total: 5 });
  assert.deepEqual(s.approvals.approved, { count: 1, total: 3 });
  assert.deepEqual(s.approvals.rejected, { count: 0, total: 3 });
  assert.deepEqual(s.missions.unfinished, { count: 2, total: 5 });
  assert.equal(s.missions.costUsd, 1.25);
});

test("countOf writes 'N of M'", () => {
  assert.equal(countOf({ count: 3, total: 5 }), "3 of 5");
  assert.equal(countOf({ count: 0, total: 0 }), "0 of 0");
  assert.equal(countOf({ count: 3, total: 5 }).includes("%"), false);
});

test("MISSION_STATUS_LABELS covers every status with a non-empty word", () => {
  const all: MissionStatus[] = ["queued", "running", "waiting_approval", "done", "failed", "cancelled"];
  assert.deepEqual(Object.keys(MISSION_STATUS_LABELS).sort(), [...all].sort());
  for (const s of all) assert.ok(MISSION_STATUS_LABELS[s].length > 0);
  assert.equal(MISSION_STATUS_LABELS.waiting_approval, "waiting for approval");
});
