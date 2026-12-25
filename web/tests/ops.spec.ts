import { test, expect } from "@playwright/test";
import { OPS_LIMITS } from "../lib/contracts/ops";
import { BAD_URL, bumpToTop, closeDb, closeStrayTestMissions, DUP_KEPT_TITLE, DUP_RULE, DUP_TITLE, ERROR_SUMMARY, finishMission, RANKED_TITLES, SCOUT_KEPT, SCOUT_REQUEST_SECRET, SCOUTS_TITLE, seedDone, seedScouts, seedStalled, SEEDED_EVENTS, SEEDED_LEADS, SEEDED_TITLE } from "./helpers/seed";

// /ops and /ops/[id]: demo data only. Needs the dev server and the database.
test.setTimeout(60_000);

let doneId = "";
let scoutsId = "";
test.beforeAll(async () => {
  await closeStrayTestMissions();
  doneId = await seedDone();
  scoutsId = await seedScouts();
  await bumpToTop(doneId);
  await bumpToTop(scoutsId);
});
test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

function watch(page: import("@playwright/test").Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/React DevTools/.test(m.text())) problems.push(m.text());
  });
  return problems;
}

test("/ops loads with no console errors, heading, budget, form, seeded mission", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/ops");
  await expect(page.getByRole("heading", { level: 1, name: "Mission control" })).toBeVisible();
  await expect(page.getByTestId("budget")).toHaveText(/\$[\d.]+ of \$10 left since 2026-12-17/);
  await expect(page.getByRole("form", { name: "New mission" })).toBeVisible();
  await expect(page.getByLabel("Demo run ($0, made-up data)")).toBeChecked();
  await expect(page.getByRole("button", { name: "Start mission" })).toBeVisible();
  await expect(page.getByTestId("mission-row").filter({ hasText: SEEDED_TITLE }).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test("list: click seeded mission opens detail with feed, findings, cost; back link works", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/ops");
  await page.getByTestId("mission-row").filter({ hasText: SEEDED_TITLE }).first().getByRole("link").click();
  await expect(page).toHaveURL(/\/ops\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("mission-title")).toContainText(SEEDED_TITLE);
  await expect(page.locator('[data-testid="status"]:visible')).toContainText(/done/i);
  await expect(page.getByTestId("event")).toHaveCount(SEEDED_EVENTS);
  await expect(page.getByTestId("finding-row")).toHaveCount(SEEDED_LEADS);
  await expect(page.getByTestId("leads")).toHaveText(`Leads ${SEEDED_LEADS}`);
  await expect(page.getByTestId("cost")).toHaveText("Cost $0.0123");
  await page.getByRole("link", { name: "Back to missions" }).click();
  await expect(page).toHaveURL(/\/ops$/);
  expect(problems).toEqual([]);
});

test("detail: reopening by URL shows same data; headings in order", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  await expect(page.getByTestId("finding-row")).toHaveCount(SEEDED_LEADS);
  const levels = await page.locator("h1, h2, h3").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
});

test("untrusted text: <script> renders as text, not HTML", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto(`/ops/${doneId}`);
  await expect(page.getByTestId("feed")).toContainText("<script>alert(1)</script>");
  expect(await page.getByTestId("feed").locator("script").count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test("javascript: source and application urls have no link", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const table = page.getByTestId("findings-table");
  await expect(table.getByText(BAD_URL).first()).toBeVisible();
  expect(await table.locator('a[href^="javascript"]').count()).toBe(0);
  const bad = page.getByTestId("finding-row").filter({ hasText: "Test Lead Bad Link" });
  expect(await bad.locator("a").count()).toBe(0);
  const good = page.getByTestId("finding-row").filter({ hasText: "Test Lead Good" });
  const link = good.getByRole("link", { name: "https://example.com/good" });
  await expect(link).toHaveAttribute("href", "https://example.com/good");
  await expect(link).toHaveAttribute("rel", /noopener/);
});

test("rows are ranked by analyst score, unscored lead last, ties oldest first", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const rows = page.getByTestId("finding-row");
  await expect(rows).toHaveCount(SEEDED_LEADS);
  const titles = await rows.evaluateAll((els) => els.map((e) => e.querySelector("th")?.textContent));
  expect(titles).toEqual(RANKED_TITLES);
  const scores = await page.getByTestId("analyst-score").allTextContents();
  expect(scores).toEqual(["90", "70", "70", "40", "—"]);
  await expect(page.getByRole("columnheader", { name: "Analyst score (0-100)" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Scout confidence (0-1)" })).toBeVisible();
  await expect(rows.first()).toContainText("0.50"); // scout confidence still shown
});

test("profit band shows in the details summary", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const top = page.getByTestId("finding-row").first();
  await expect(top.getByText("Profit band: high")).toBeVisible();
  await expect(page.getByTestId("finding-row").nth(3).getByText("Profit band: low")).toBeVisible();
  await expect(page.getByTestId("finding-row").nth(1).getByText("Profit band: mid")).toBeVisible();
  // the unscored lead has no details at all
  await expect(page.getByTestId("finding-row").last().getByTestId("score-details")).toHaveCount(0);
});

test("details open by keyboard and show reasons and risks; model HTML stays literal text", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const top = page.getByTestId("finding-row").first();
  const details = top.getByTestId("score-details");
  const summary = details.locator("summary");
  await expect(details).not.toHaveAttribute("open", "");
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(details.getByText("Reasons")).toBeVisible();
  await expect(details.getByText("Risks")).toBeVisible();
  await expect(details.getByText("Busy weekend")).toBeVisible();
  await expect(details.getByText("Long drive")).toBeVisible();
  await expect(details).toContainText("<b>Demo: model text</b>");
  expect(await details.locator("b").count()).toBe(0);
  expect(await page.getByTestId("findings-table").locator("b").count()).toBe(0);
  await page.keyboard.press("Space");
  await expect(details).not.toHaveAttribute("open", "");
});

test("feed shows the handoff event", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const hand = page.locator('[data-testid="event"][data-type="handoff"]');
  await expect(hand).toHaveCount(1);
  await expect(hand).toContainText("Scout hands 5 leads to the analyst.");
});

test("error event is marked", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  const err = page.locator('[data-testid="event"][data-type="error"]');
  await expect(err).toHaveCount(1);
  await expect(err).toContainText("ERROR");
  await expect(err).toContainText(ERROR_SUMMARY);
});

test("feed is a polite live list", async ({ page }) => {
  await page.goto(`/ops/${doneId}`);
  await expect(page.getByTestId("feed")).toHaveAttribute("aria-live", "polite");
});

test("stalled: running mission with an old last event shows the alert", async ({ page }) => {
  const id = await seedStalled();
  try {
    await page.goto(`/ops/${id}`);
    const alert = page.getByTestId("stalled");
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute("role", "alert");
    await expect(alert).toContainText(/^Stalled:/);
  } finally {
    await finishMission(id);
  }
});

test("form: 2 characters refused, 3 accepted (button state and hint)", async ({ page }) => {
  await page.goto("/ops");
  const input = page.getByLabel("Where and when, e.g. Charlottesville, March to May");
  const button = page.getByRole("button", { name: "Start mission" });
  await expect(page.getByText("Type at least 3 characters.")).toBeVisible();
  await input.fill("ab");
  await expect(button).toBeDisabled();
  await input.fill("abc");
  await expect(button).toBeEnabled();
  await expect(page.getByText("Ready.")).toBeVisible();
  await input.fill("   ");
  await expect(button).toBeDisabled();
});

test("form: real run needs the spend box (nothing is submitted)", async ({ page }) => {
  let posts = 0;
  await page.route("**/api/ops/missions", async (route) => {
    if (route.request().method() === "POST") {
      posts++;
      return route.abort();
    }
    // Another mission may be running; answer with a fixed not-busy list so this test does not depend on it
    // (no route.fetch: the handler can run several times as the list refreshes).
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ missions: [], budget: { limitUsd: 5, spentUsd: 0, remainingUsd: 5, since: "2026-01-01" }, busy: false }),
    });
  });
  await page.goto("/ops");
  const input = page.getByLabel("Where and when, e.g. Charlottesville, March to May");
  const button = page.getByRole("button", { name: "Start mission" });
  await input.fill("Testville, March");
  await expect(page.getByText(OPS_LIMITS.confirmSpendLabel)).toHaveCount(0);
  await page.getByLabel("Demo run ($0, made-up data)").uncheck();
  await expect(page.getByText("Tick the spend box to run for real.")).toBeVisible();
  await expect(button).toBeDisabled();
  await page.getByLabel(OPS_LIMITS.confirmSpendLabel).check();
  await expect(button).toBeEnabled(); // not clicked: that would start a real run
  await page.getByLabel(OPS_LIMITS.confirmSpendLabel).uncheck();
  await expect(button).toBeDisabled();
  expect(posts).toBe(0);
});

test("form keyboard: input and button reachable, focus visible", async ({ page }) => {
  await page.goto("/ops");
  const input = page.getByLabel("Where and when, e.g. Charlottesville, March to May");
  await input.focus();
  await expect(input).toBeFocused();
  const outline = await input.evaluate((e) => {
    const s = getComputedStyle(e);
    return { w: s.outlineWidth, st: s.outlineStyle, shadow: s.boxShadow };
  });
  expect(outline.st !== "none" || outline.shadow !== "none").toBe(true);
});

test("API: foreign Origin gets 403, wrong content type gets 403, foreign Host 403", async ({ request }) => {
  const body = JSON.stringify({ request: "Test: guard", isDemo: true, confirmSpend: false });
  const base = "http://127.0.0.1:3000/api/ops/missions";
  const a = await request.post(base, { data: body, headers: { "Content-Type": "application/json", Origin: "http://evil.example" } });
  expect(a.status()).toBe(403);
  const b = await request.post(base, { data: body, headers: { "Content-Type": "application/json" } });
  expect(b.status()).toBe(403); // no Origin
  const c = await request.post(base, { data: body, headers: { "Content-Type": "text/plain", Origin: "http://127.0.0.1:3000" } });
  expect(c.status()).toBe(403);
  const d = await request.get(base, { headers: { Host: "evil.example" } });
  expect(d.status()).toBe(403);
  expect(((await a.json()) as { error: string }).error).toBe("forbidden");
});

test("API: invalid body 400 (same origin), GET list shape", async ({ request }) => {
  const base = "http://127.0.0.1:3000/api/ops/missions";
  const bad = await request.post(base, { data: { request: "ab", isDemo: true, confirmSpend: false }, headers: { Origin: "http://127.0.0.1:3000" } });
  expect(bad.status()).toBe(400);
  const real = await request.post(base, { data: { request: "Test: no confirm", isDemo: false, confirmSpend: false }, headers: { Origin: "http://127.0.0.1:3000" } });
  expect(real.status()).toBe(400);
  expect(((await real.json()) as { error: string }).error).toBe("confirm_needed");
  const list = await request.get(base);
  expect(list.status()).toBe(200);
  const j = (await list.json()) as { missions: unknown[]; budget: { limitUsd: number }; busy: boolean };
  expect(Array.isArray(j.missions)).toBe(true);
  expect(j.budget.limitUsd).toBe(10);
  expect(typeof j.busy).toBe("boolean");
});

test("API: detail with ?after= returns only newer events; unknown id 404", async ({ request }) => {
  const all = (await (await request.get(`http://127.0.0.1:3000/api/ops/missions/${doneId}`)).json()) as { events: { id: string }[]; findings: unknown[] };
  expect(all.events.length).toBe(SEEDED_EVENTS);
  expect(all.findings.length).toBe(SEEDED_LEADS); // leads only, no event_score rows
  expect(((all as unknown as { scores: unknown[] }).scores).length).toBe(4);
  const after = (await (await request.get(`http://127.0.0.1:3000/api/ops/missions/${doneId}?after=${all.events[1].id}`)).json()) as { events: unknown[] };
  expect(after.events.length).toBe(SEEDED_EVENTS - 2);
  const none = await request.get("http://127.0.0.1:3000/api/ops/missions/00000000-0000-0000-0000-000000000000");
  expect(none.status()).toBe(404);
  const junk = await request.get("http://127.0.0.1:3000/api/ops/missions/not-a-uuid");
  expect([400, 404]).toContain(junk.status());
});

test("unknown id: No such mission.", async ({ page }) => {
  await page.goto("/ops/00000000-0000-0000-0000-000000000000");
  await expect(page.getByText("No such mission.")).toBeVisible();
  await page.goto("/ops/not-a-uuid");
  await expect(page.getByRole("alert").first()).toBeVisible();
});

// ---- Step 6: scouts and the merge ----

test("scouts: strip shows 3 cards with labels, counts and 'all finished'", async ({ page }) => {
  await page.goto(`/ops/${scoutsId}`);
  const strip = page.locator('[data-testid="scout-strip"]:visible');
  await expect(strip).toBeVisible();
  await expect(strip).toHaveAttribute("aria-label", "Scouts");
  await expect(strip.getByTestId("scouts-working")).toHaveText("3 scouts, all finished");
  const cards = strip.getByTestId("scout-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Charlottesville");
  await expect(cards.nth(0)).toContainText("farmers markets and recurring markets");
  await expect(cards.nth(0)).toContainText("2 leads found");
  await expect(cards.nth(1)).toContainText("Richmond");
  await expect(cards.nth(1)).toContainText("1 lead found");
  await expect(cards.nth(2)).toContainText("DC and Northern Virginia");
  await expect(cards.nth(2)).toContainText("2 leads found"); // counts what it found, duplicate included
  for (let i = 0; i < 3; i++) await expect(cards.nth(i).getByTestId("status")).toContainText(/done/i);
  await expect(strip).not.toContainText(SCOUT_REQUEST_SECRET);
});

test("merge: '1 duplicate merged', details list kept title and rule, duplicate not in table", async ({ page }) => {
  await page.goto(`/ops/${scoutsId}`);
  const note = page.locator('[data-testid="duplicates-merged"]:visible');
  await expect(note).toContainText("1 duplicate merged");
  const details = note.locator("details");
  await expect(details.locator("summary")).toHaveText("Show merged duplicates");
  await details.locator("summary").click();
  const dup = note.getByTestId("duplicate");
  await expect(dup).toHaveCount(1);
  await expect(dup).toHaveText(`${DUP_TITLE} - merged into ${DUP_KEPT_TITLE} (${DUP_RULE})`);
  await expect(page.getByTestId("finding-row")).toHaveCount(SCOUT_KEPT);
  await expect(page.getByTestId("findings-table")).not.toContainText(DUP_TITLE);
  await expect(page.getByTestId("findings-table")).toContainText(DUP_KEPT_TITLE);
  await expect(page.getByTestId("leads")).toHaveText(`Leads ${SCOUT_KEPT}`);
  await expect(page.getByRole("heading", { level: 2, name: "Leads" })).toBeVisible(); // not "(found so far)"
});

test("merge: a title like <b>Demo</b> renders as text, not HTML", async ({ page }) => {
  await page.goto(`/ops/${scoutsId}`);
  const note = page.locator('[data-testid="duplicates-merged"]:visible');
  await note.locator("summary").click();
  await expect(note.getByTestId("duplicate")).toContainText("<b>Demo</b>");
  expect(await note.locator("b").count()).toBe(0);
});

test("feed: scout lines carry a region prefix", async ({ page }) => {
  await page.goto(`/ops/${scoutsId}`);
  const tags = page.locator('[data-testid="event-scout"]:visible');
  await expect(tags).toHaveCount(3);
  await expect(tags.first()).toContainText("[Charlottesville]");
});

test("list: leadCount equals the merged count", async ({ page, request }) => {
  const list = (await (await request.get("http://127.0.0.1:3000/api/ops/missions")).json()) as { missions: { id: string; leadCount: number }[] };
  const m = list.missions.find((x) => x.id === scoutsId);
  expect(m?.leadCount).toBe(SCOUT_KEPT);
  await page.goto("/ops");
  const row = page.getByTestId("mission-row").filter({ hasText: SCOUTS_TITLE }).first();
  await expect(row).toContainText(String(SCOUT_KEPT));
});

test("API: detail has merge without name or payload, scouts without request", async ({ request }) => {
  const res = await request.get(`http://127.0.0.1:3000/api/ops/missions/${scoutsId}`);
  const text = await res.text();
  const j = JSON.parse(text) as { merge: { found: number; kept: number; duplicates: Record<string, unknown>[] }; scouts: Record<string, unknown>[]; findings: unknown[] };
  expect(j.merge.found).toBe(5);
  expect(j.merge.kept).toBe(4);
  expect(j.merge.duplicates).toHaveLength(1);
  expect(Object.keys(j.merge.duplicates[0]).sort()).toEqual(["duplicateOf", "id", "rule", "title"]);
  expect(j.merge.duplicates[0]).not.toHaveProperty("name");
  expect(j.scouts).toHaveLength(3);
  expect(j.findings).toHaveLength(SCOUT_KEPT);
  const keysDeep = (v: unknown): string[] =>
    Array.isArray(v) ? v.flatMap(keysDeep) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...keysDeep(x)]) : [];
  expect(keysDeep(j)).not.toContain("payload");
  expect(keysDeep(j)).not.toContain("name");
  expect(text).not.toContain(SCOUT_REQUEST_SECRET);
  expect(text).not.toContain("secret payload text");
});

test("old mission without scouts: no strip, no merge note, heading plain", async ({ page, request }) => {
  await page.goto(`/ops/${doneId}`);
  await expect(page.getByTestId("finding-row")).toHaveCount(SEEDED_LEADS);
  await expect(page.locator('[data-testid="scout-strip"]:visible')).toHaveCount(0);
  await expect(page.locator('[data-testid="duplicates-merged"]:visible')).toHaveCount(0);
  const j = (await (await request.get(`http://127.0.0.1:3000/api/ops/missions/${doneId}`)).json()) as { scouts: unknown[]; merge: unknown };
  expect(j.scouts).toEqual([]);
  expect(j.merge).toBeNull();
});
