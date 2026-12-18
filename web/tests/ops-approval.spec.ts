import { test, expect, type Page } from "@playwright/test";
import {
  APPROVAL_CHECK_NOT_PASSED, APPROVAL_CONFIRM, APPROVAL_COPY_LABEL, APPROVAL_DECIDED_SUMMARIES, APPROVAL_ERROR_MESSAGES, APPROVAL_NOTE,
  APPROVAL_TEXT_CHANGED, CHECK_NO_OVERRIDE_NOTE, CHECK_VERDICT_LABELS,
} from "../lib/contracts/ops";
import { SCOREBOARD_AGENTS, SCOREBOARD_EMPTY, SCOREBOARD_NOTE } from "../lib/contracts/scoreboard";
import {
  AP_NOTE, AP_TEXT, closeDb, closeStrayTestMissions, closeWaitingTestMissions, deleteRealTestMission, deleteStrayRealTestMissions,
  seedApproval, seedDone, seedRealTestMission, sql,
} from "./helpers/seed";

// Step 9: checker panel, approval decision, scoreboard. Demo data only. Needs the dev server and the database.
test.setTimeout(60_000);

const ORIGIN = "http://127.0.0.1:3000";
const API = `${ORIGIN}/api/ops`;
const JSON_HEADERS = { "Content-Type": "application/json", Origin: ORIGIN };

test.beforeAll(async () => {
  await closeStrayTestMissions();
  await deleteStrayRealTestMissions();
});
test.afterAll(async () => {
  await deleteStrayRealTestMissions();
  await closeWaitingTestMissions();
  await closeStrayTestMissions();
  await closeDb();
});

function watchErrors(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/React DevTools/.test(m.text())) problems.push(m.text());
  });
  return problems;
}

const status = (page: Page) => page.locator('[data-testid="status"]:visible').first();

async function state(missionId: string, approvalId: string | null) {
  const m = (await sql(`SELECT status, finished_at FROM missions WHERE id = $1`, [missionId]))[0];
  const a = approvalId ? (await sql(`SELECT status, decided_by, decided_at, note FROM approvals WHERE id = $1`, [approvalId]))[0] : null;
  const ev = Number((await sql(`SELECT count(*) AS n FROM events WHERE mission_id = $1 AND type = 'approval_decided'`, [missionId]))[0].n);
  return { m, a, ev };
}

test("approve: panel, confirm step, done, copy button, one owner event, no note leak", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const s = await seedApproval();
  const problems = watchErrors(page);
  await page.goto(`/ops/${s.id}`);

  await expect(status(page)).toContainText("waiting for approval");
  await expect(page.getByTestId("check-panel")).toBeVisible();
  await expect(page.getByTestId("check-verdict")).toContainText(CHECK_VERDICT_LABELS.passed);
  await expect(page.getByTestId("check-number")).toHaveCount(2);
  await expect(page.getByTestId("check-problems")).toHaveCount(0);
  await expect(page.getByTestId("draft-attempt")).toHaveCount(0); // attempt 1
  await expect(page.getByTestId("approval-panel")).toContainText(APPROVAL_NOTE);
  await expect(page.getByTestId("approval-status")).toHaveText("pending");
  await expect(page.getByTestId("approval-text-changed")).toHaveCount(0);
  await expect(page.getByTestId("approval-check-not-passed")).toHaveCount(0);
  expect((await (await page.request.get(`${API}/missions/${s.id}`)).json()).approval).toMatchObject({ textMatches: true, checkPassed: true });
  await expect(page.getByTestId("copy-approved")).toHaveCount(0);
  // headings in order: h1 then h2s, none skipped
  const levels = await page.locator("h1, h2, h3").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);

  // two steps: Approve only opens the confirm step, nothing is written
  await page.getByLabel("Note (optional)").fill(AP_NOTE);
  await page.getByTestId("approve").click();
  await expect(page.getByText(APPROVAL_CONFIRM.approve)).toBeVisible();
  expect((await state(s.id, s.approvalId)).a?.status).toBe("pending");
  await page.getByTestId("confirm-decision").click();

  await expect(page.getByTestId("approval-status")).toHaveText("approved");
  // after a decision the result is announced (role=status) and holds keyboard focus
  await expect(page.getByTestId("approval-status")).toHaveAttribute("role", "status");
  await expect(page.getByTestId("approval-status")).toBeFocused();
  await expect(status(page)).toContainText("done");
  await expect(page.getByTestId("approval-decided")).toContainText("Decided by Owner");
  await expect(page.getByTestId("approval-decided")).toContainText(AP_NOTE);
  await expect(page.getByTestId("approve")).toHaveCount(0);
  await expect(page.getByTestId("reject")).toHaveCount(0);
  const copy = page.getByTestId("copy-approved");
  await expect(copy).toHaveText(APPROVAL_COPY_LABEL);
  await copy.click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  // the Windows clipboard turns \n into \r\n
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n")).toBe(AP_TEXT);

  // the feed has the owner's fixed sentence, never the note
  const line = page.locator('[data-testid="event"][data-type="approval_decided"]');
  await expect(line).toHaveCount(1);
  await expect(line).toContainText("Owner");
  await expect(line).toContainText(APPROVAL_DECIDED_SUMMARIES.approve);
  await expect(page.getByTestId("feed")).not.toContainText(AP_NOTE);

  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("done");
  expect(st.m.finished_at).not.toBeNull();
  expect(st.a).toMatchObject({ status: "approved", decided_by: "owner", note: AP_NOTE });
  expect(st.a!.decided_at).not.toBeNull();
  expect(st.ev).toBe(1);
  const ev = (await sql(`SELECT agent, summary, payload::text AS p FROM events WHERE mission_id = $1 AND type = 'approval_decided'`, [s.id]))[0];
  expect(ev.agent).toBe("owner");
  expect(ev.summary).toBe(APPROVAL_DECIDED_SUMMARIES.approve);
  expect(ev.p ?? "").not.toContain(AP_NOTE);

  // a reload shows the same decided state, and a second POST is refused
  await page.reload();
  await expect(page.getByTestId("approval-status")).toHaveText("approved");
  await expect(page.getByTestId("copy-approved")).toBeVisible();
  const again = await page.request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "approve" }, headers: JSON_HEADERS });
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toBe("already_decided");
  const flip = await page.request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "reject" }, headers: JSON_HEADERS });
  expect(flip.status()).toBe(409);
  const after = await state(s.id, s.approvalId);
  expect(after.m.status).toBe("done");
  expect(after.a!.status).toBe("approved");
  expect(after.ev).toBe(1); // nothing written after the 409s
  expect(problems).toEqual([]);
});

test("reject: cancelled, no copy button, owner event with the reject sentence", async ({ page }) => {
  const s = await seedApproval();
  await page.goto(`/ops/${s.id}`);
  await page.getByTestId("reject").click();
  await expect(page.getByText(APPROVAL_CONFIRM.reject)).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click(); // backing out writes nothing
  await expect(page.getByTestId("reject")).toBeVisible();
  expect((await state(s.id, s.approvalId)).a?.status).toBe("pending");
  await page.getByTestId("reject").click();
  await page.getByTestId("confirm-decision").click();
  await expect(page.getByTestId("approval-status")).toHaveText("rejected");
  await expect(page.getByTestId("approval-status")).toBeFocused();
  await expect(status(page)).toContainText("cancelled");
  await expect(page.getByTestId("copy-approved")).toHaveCount(0);
  await expect(page.locator('[data-testid="event"][data-type="approval_decided"]')).toContainText(APPROVAL_DECIDED_SUMMARIES.reject);
  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("cancelled");
  expect(st.m.finished_at).not.toBeNull();
  expect(st.a).toMatchObject({ status: "rejected", decided_by: "owner", note: null });
  expect(st.ev).toBe(1);
});

test("another tab decides first: the poll shows it without a reload", async ({ page, request }) => {
  const s = await seedApproval();
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("approve")).toBeVisible();
  const r = await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "reject" }, headers: JSON_HEADERS });
  expect(r.status()).toBe(200);
  await expect(page.getByTestId("approval-status")).toHaveText("rejected", { timeout: 15_000 });
  await expect(status(page)).toContainText("cancelled");
});

test("stale click: the page is out of date (polls blocked), the confirm click gets the 409 message and writes nothing", async ({ page, request }) => {
  const s = await seedApproval();
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("approve")).toBeVisible();
  // keep the page stale: every later poll fails, so it cannot learn about the other decision
  await page.route(`**/api/ops/missions/${s.id}*`, (route) => route.abort());
  await page.getByTestId("approve").click();
  await expect(page.getByTestId("confirm-decision")).toBeVisible();
  const other = await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "reject" }, headers: JSON_HEADERS });
  expect(other.status()).toBe(200);
  await page.getByTestId("confirm-decision").click(); // the stale click
  await expect(page.getByTestId("approval-error")).toContainText("already decided");
  await expect(page.getByTestId("approval-status")).toHaveText("pending"); // the page still believes it is pending
  const st = await state(s.id, s.approvalId);
  expect(st.a).toMatchObject({ status: "rejected" }); // the other decision stands
  expect(st.m.status).toBe("cancelled");
  expect(st.ev).toBe(1); // only the other tab's event
});

test("stale poll: an old 'pending' answer that arrives after our decision does not bring Approve back", async ({ page }) => {
  const s = await seedApproval();
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("approve")).toBeVisible();
  let captured: () => void = () => {};
  const gotOne = new Promise<void>((r) => (captured = r));
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  let held = false;
  await page.route(`**/api/ops/missions/${s.id}*`, async (route) => {
    if (held) return route.continue();
    held = true;
    const response = await route.fetch(); // the server answers now: approval still pending
    captured();
    await gate; // ...but the browser only receives it after the decision
    await route.fulfill({ response });
  });
  await gotOne;
  await page.getByTestId("approve").click();
  await page.getByTestId("confirm-decision").click();
  await expect(page.getByTestId("approval-status")).toHaveText("approved");
  release();
  await page.waitForTimeout(800); // the old answer is processed; the next poll is 2 s apart
  await expect(page.getByTestId("approval-status")).toHaveText("approved");
  await expect(page.getByTestId("approve")).toHaveCount(0);
  await expect(page.getByTestId("reject")).toHaveCount(0);
  await expect(status(page)).toContainText("done");
});

test("tampered hash: note shown, no Approve, Reject and note stay; POST approve 409 text_changed; POST reject works", async ({ page, request }) => {
  const s = await seedApproval({ hash: "wrong" });
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("approval-text-changed")).toHaveText(APPROVAL_TEXT_CHANGED);
  await expect(page.getByTestId("approval-check-not-passed")).toHaveCount(0);
  await expect(page.getByTestId("approve")).toHaveCount(0);
  await expect(page.getByTestId("reject")).toBeVisible();
  await expect(page.getByLabel("Note (optional)")).toBeVisible();
  await expect(page.getByTestId("copy-approved")).toHaveCount(0);
  const r = await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "approve" }, headers: JSON_HEADERS });
  expect(r.status()).toBe(409);
  const body = await r.json();
  expect(body.error).toBe("text_changed");
  expect(body.message).toBe(APPROVAL_ERROR_MESSAGES.text_changed);
  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("waiting_approval");
  expect(st.m.finished_at).toBeNull();
  expect(st.a).toMatchObject({ status: "pending", decided_by: null, note: null });
  expect(st.ev).toBe(0);
  // Reject still works, from the page
  await page.getByTestId("reject").click();
  await page.getByTestId("confirm-decision").click();
  await expect(page.getByTestId("approval-status")).toHaveText("rejected");
  const after = await state(s.id, s.approvalId);
  expect(after.m.status).toBe("cancelled");
  expect(after.ev).toBe(1);
});

for (const [name, opts] of [
  ["a needs_human check", { verdict: "needs_human", withApproval: true }],
  ["a passed check of another draft", { checkOf: "other_draft" }],
] as const) {
  test(`approval pointing to ${name}: check-not-passed note, no Approve, POST approve 409 check_not_passed, reject works`, async ({ page, request }) => {
    const s = await seedApproval(opts);
    await page.goto(`/ops/${s.id}`);
    await expect(page.getByTestId("approval-check-not-passed")).toHaveText(APPROVAL_CHECK_NOT_PASSED);
    await expect(page.getByTestId("approval-text-changed")).toHaveCount(0);
    await expect(page.getByTestId("approve")).toHaveCount(0);
    await expect(page.getByTestId("reject")).toBeVisible();
    await expect(page.getByLabel("Note (optional)")).toBeVisible();
    const view = (await (await page.request.get(`${API}/missions/${s.id}`)).json()).approval;
    expect(view).toMatchObject({ textMatches: true, checkPassed: false });
    const before = await state(s.id, s.approvalId);
    const r = await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "approve" }, headers: JSON_HEADERS });
    expect(r.status()).toBe(409);
    const body = await r.json();
    expect(body.error).toBe("check_not_passed");
    expect(body.message).toBe(APPROVAL_ERROR_MESSAGES.check_not_passed);
    expect(await state(s.id, s.approvalId)).toEqual(before); // no rows changed
    expect(before.a).toMatchObject({ status: "pending" });
    expect(before.m.status).toBe("waiting_approval");
    expect(before.ev).toBe(0);
    const rej = await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "reject" }, headers: JSON_HEADERS });
    expect(rej.status()).toBe(200);
    const after = await state(s.id, s.approvalId);
    expect(after.m.status).toBe("cancelled");
    expect(after.a).toMatchObject({ status: "rejected", decided_by: "owner" });
    expect(after.ev).toBe(1);
  });
}

test("two concurrent approves: exactly one 200, one 409 already_decided, one approval_decided event", async ({ request }) => {
  const s = await seedApproval();
  const post = () => request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "approve" }, headers: JSON_HEADERS });
  const rs = await Promise.all([post(), post()]);
  expect(rs.map((r) => r.status()).sort()).toEqual([200, 409]);
  const loser = rs.find((r) => r.status() === 409)!;
  expect((await loser.json()).error).toBe("already_decided");
  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("done");
  expect(st.a).toMatchObject({ status: "approved" });
  expect(st.ev).toBe(1);
});

test("approved but the text no longer matches: no Copy button", async ({ page }) => {
  const s = await seedApproval({ hash: "wrong" });
  // an approved row whose hash does not match (as if the draft text changed after the decision); UPDATE of the test row only
  await sql(`UPDATE approvals SET status = 'approved', decided_by = 'owner', decided_at = now() WHERE id = $1`, [s.approvalId]);
  await sql(`UPDATE missions SET status = 'done', finished_at = now() WHERE id = $1`, [s.id]);
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("approval-status")).toHaveText("approved");
  await expect(page.getByTestId("copy-approved")).toHaveCount(0);
  await expect(page.getByTestId("approve")).toHaveCount(0);
});

test("needs_human check: problems and no-override note, no approval section, no buttons", async ({ page }) => {
  const s = await seedApproval({ verdict: "needs_human", problems: [{ kind: "number", text: "A price in the text is not the price plan's." }] });
  const problems = watchErrors(page);
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("check-verdict")).toContainText(CHECK_VERDICT_LABELS.needs_human);
  await expect(page.getByTestId("check-panel")).toContainText(CHECK_NO_OVERRIDE_NOTE);
  await expect(page.getByTestId("check-problems")).toContainText("A price in the text is not the price plan's.");
  await expect(page.getByTestId("approval-panel")).toHaveCount(0);
  await expect(page.locator('h2:visible', { hasText: /^Approval$/ })).toHaveCount(0);
  await expect(page.getByTestId("approve")).toHaveCount(0);
  await expect(page.getByTestId("reject")).toHaveCount(0);
  const api = await page.request.get(`${API}/missions/${s.id}`);
  const body = await api.json();
  expect(body.approval).toBeNull();
  expect(body.check.verdict).toBe("needs_human");
  expect(body.check.passed).toBe(false);
  expect(problems).toEqual([]);
});

test("later attempt: the draft panel says 'Attempt 2 of 3' and the suffix is not in the lead name", async ({ page }) => {
  const s = await seedApproval({ attempt: 2 });
  await page.goto(`/ops/${s.id}`);
  await expect(page.getByTestId("draft-attempt")).toHaveText("Attempt 2 of 3");
  await expect(page.getByTestId("check-panel")).toContainText("Attempt 2 of 3");
  const body = await (await page.request.get(`${API}/missions/${s.id}`)).json();
  expect(body.draft.leadName).toBe("Test Approval Fair");
  expect(body.draft.attempt).toBe(2);
});

test("API: GET detail has check and approval and never the payload or the hash input", async ({ request }) => {
  const s = await seedApproval();
  const res = await request.get(`${API}/missions/${s.id}`);
  expect(res.status()).toBe(200);
  const text = await res.text();
  const body = JSON.parse(text);
  expect(body.check).toMatchObject({ id: s.checkId, draftId: s.draftId, verdict: "passed", passed: true });
  expect(body.approval).toMatchObject({ id: s.approvalId, status: "pending", textMatches: true, checkPassed: true, draftId: s.draftId, checkId: s.checkId });
  expect("payload" in body.approval).toBe(false);
  expect(text).not.toContain("price_plan_id");
  expect(text).not.toContain('"payload"');
  expect(body.mission.status).toBe("waiting_approval");
});

test("API: bad uuid and unknown id answer 404, invalid bodies 400, nothing written", async ({ request }) => {
  const s = await seedApproval();
  const bad = await request.post(`${API}/approvals/not-a-uuid`, { data: { decision: "approve" }, headers: JSON_HEADERS });
  expect(bad.status()).toBe(404);
  expect((await bad.json()).error).toBe("not_found");
  const none = await request.post(`${API}/approvals/00000000-0000-4000-8000-000000000000`, { data: { decision: "approve" }, headers: JSON_HEADERS });
  expect(none.status()).toBe(404);
  const url = `${API}/approvals/${s.approvalId}`;
  for (const data of [{ decision: "maybe" }, {}, { decision: "approve", extra: 1 }, { decision: "approve", note: "x".repeat(501) }, { decision: "approve", note: 5 }]) {
    const r = await request.post(url, { data, headers: JSON_HEADERS });
    expect(r.status(), JSON.stringify(data).slice(0, 40)).toBe(400);
    expect((await r.json()).error).toBe("invalid");
  }
  const notJson = await request.post(url, { data: "{nope", headers: JSON_HEADERS });
  expect(notJson.status()).toBe(400);
  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("waiting_approval");
  expect(st.a?.status).toBe("pending");
  expect(st.ev).toBe(0);
});

test("API: wrong Origin, no Origin, wrong Content-Type, foreign Host answer 403 and write nothing", async ({ request }) => {
  const s = await seedApproval();
  const url = `${API}/approvals/${s.approvalId}`;
  const data = JSON.stringify({ decision: "approve" });
  const a = await request.post(url, { data, headers: { "Content-Type": "application/json", Origin: "http://evil.example" } });
  expect(a.status()).toBe(403);
  const b = await request.post(url, { data, headers: { "Content-Type": "application/json" } });
  expect(b.status()).toBe(403);
  const c = await request.post(url, { data, headers: { "Content-Type": "text/plain", Origin: ORIGIN } });
  expect(c.status()).toBe(403);
  const d = await request.post(url, { data, headers: { ...JSON_HEADERS, Host: "evil.example" } });
  expect(d.status()).toBe(403);
  const st = await state(s.id, s.approvalId);
  expect(st.m.status).toBe("waiting_approval");
  expect(st.a?.status).toBe("pending");
  expect(st.ev).toBe(0);
});

test("API: a note of exactly 500 characters is accepted and an empty note is stored as null", async ({ request }) => {
  const s1 = await seedApproval();
  const ok = await request.post(`${API}/approvals/${s1.approvalId}`, { data: { decision: "reject", note: "n".repeat(500) }, headers: JSON_HEADERS });
  expect(ok.status()).toBe(200);
  const body = await ok.json();
  expect(body.missionStatus).toBe("cancelled");
  expect(body.approval.status).toBe("rejected");
  expect(body.approval.note).toHaveLength(500);
  const s2 = await seedApproval();
  const empty = await request.post(`${API}/approvals/${s2.approvalId}`, { data: { decision: "approve", note: "   " }, headers: JSON_HEADERS });
  expect(empty.status()).toBe(200);
  expect((await empty.json()).missionStatus).toBe("done");
  expect((await state(s2.id, s2.approvalId)).a?.note).toBeNull();
});

type Board = Record<string, unknown> & { missions: Record<string, { count: number; total: number }>; agents: { agent: string }[] };
async function readBoard(request: import("@playwright/test").APIRequestContext): Promise<Board> {
  const r = await request.get(`${API}/scoreboard`);
  expect(r.status()).toBe(200);
  const v = await r.json();
  delete v.serverTime;
  return v;
}

test("scoreboard: demo missions, approvals and tasks are not counted", async ({ request }) => {
  // Compares two reads around the seeding. A real mission finishing in between would change the board, so a
  // differing pair is read again (up to 3 tries) before it counts as a failure.
  let before: Board = await readBoard(request);
  let after: Board = before;
  for (let i = 0; i < 3; i++) {
    before = await readBoard(request);
    await seedDone();
    await seedApproval();
    const s = await seedApproval();
    await request.post(`${API}/approvals/${s.approvalId}`, { data: { decision: "approve" }, headers: JSON_HEADERS });
    after = await readBoard(request);
    if (JSON.stringify(after) === JSON.stringify(before)) break;
  }
  expect(after).toEqual(before);
  expect(before.agents.map((a) => a.agent)).toEqual([...SCOREBOARD_AGENTS]);
});

test("scoreboard page: link from /ops, empty or filled branch, 'N of M', never a percentage", async ({ page, request }) => {
  const board = await readBoard(request);
  const problems = watchErrors(page);
  await page.goto("/ops");
  await page.getByRole("link", { name: "Scoreboard" }).click();
  await expect(page).toHaveURL(/\/ops\/scoreboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Which branch shows depends on whether real missions exist; the next test always covers the filled one.
  if (board.missions.done.total === 0) {
    await expect(page.getByTestId("scoreboard-note")).toHaveText(SCOREBOARD_EMPTY);
    await expect(page.getByTestId("scoreboard")).toHaveCount(0);
  } else {
    await expect(page.getByTestId("scoreboard-note")).toHaveText(SCOREBOARD_NOTE);
    await expect(page.getByTestId("scoreboard")).toBeVisible();
  }
  expect(await page.locator("main:visible").innerText()).not.toContain("%");
  expect(problems).toEqual([]);
});

test("scoreboard with one real mission: non-empty branch, counts grow by it, agent rows, 'N of M', no %", async ({ page, request }) => {
  const before = await readBoard(request);
  const id = await seedRealTestMission(); // is_demo = false; deleted again in finally
  try {
    const after = await readBoard(request);
    // >= rather than +1: a real mission running at the same moment could add more
    expect(after.missions.done.total).toBeGreaterThanOrEqual(before.missions.done.total + 1);
    expect(after.missions.done.count).toBeGreaterThanOrEqual(before.missions.done.count + 1);
    const scoutOf = (b: Board) => (b.agents as unknown as { agent: string; tasks: { count: number } }[]).find((a) => a.agent === "scout")!.tasks.count;
    expect(scoutOf(after)).toBeGreaterThanOrEqual(scoutOf(before) + 1);

    const problems = watchErrors(page);
    await page.goto("/ops/scoreboard");
    await expect(page.getByTestId("scoreboard-note")).toHaveText(SCOREBOARD_NOTE);
    const table = page.getByTestId("scoreboard");
    await expect(table).toBeVisible();
    await expect(page.getByTestId("scoreboard-agent")).toHaveCount(SCOREBOARD_AGENTS.length);
    for (const agent of SCOREBOARD_AGENTS) await expect(page.locator(`[data-testid="scoreboard-agent"][data-agent="${agent}"]`)).toHaveCount(1);
    expect((await table.locator("td").allTextContents()).some((t) => /^\d+ of \d+$/.test(t))).toBe(true);
    expect(await table.innerText()).not.toContain("%");
    for (const c of await table.locator('[data-testid="scoreboard-agent"] td:last-child').allTextContents()) expect(c).toMatch(/^\$\d+\.\d{4}$/);
    expect(await page.locator("main:visible").innerText()).not.toContain("%");
    expect(problems).toEqual([]);
  } finally {
    await deleteRealTestMission(id);
  }
  const gone = await sql(`SELECT 1 FROM missions WHERE id = $1`, [id]);
  expect(gone).toHaveLength(0);
});
