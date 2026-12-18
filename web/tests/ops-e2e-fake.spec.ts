import { test, expect, type Page } from "@playwright/test";
import { APPROVAL_DECIDED_SUMMARIES, CHECK_NO_OVERRIDE_NOTE, CHECK_VERDICT_LABELS, DRAFT_NOTE, FORECAST_NOTE, PRICE_PLAN_NOTE } from "../lib/contracts/ops";
import { closeDb, closeStrayTestMissions } from "./helpers/seed";
import { cupsLeakedIntoLetter } from "./helpers/cups";

// Needs the $0 demo worker: python -m cafe_agents.worker --fake. Submits DEMO missions only.
// Step 6: the manager splits a mission into scouts that run at once; the fake scouts play back made-up events.
test.setTimeout(120_000);

test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

// Starts a demo mission from the form, waits for the worker, samples the strip until done.
// Returns the mission id and the largest "N scouts working" seen.
async function runMission(page: Page, prompt: string, end: RegExp = /waiting for approval/i): Promise<{ id: string; maxWorking: number }> {
  await closeStrayTestMissions();
  await page.goto("/ops");
  await expect(page.getByRole("form", { name: "New mission" })).toBeVisible();
  await expect(page.getByLabel("Demo run ($0, made-up data)")).toBeChecked();
  await page.getByLabel("Where and when, e.g. Charlottesville, March to May").fill(prompt);
  const button = page.getByRole("button", { name: "Start mission" });
  await expect(button).toBeEnabled({ timeout: 30_000 }); // not busy
  await button.click();
  await expect(page).toHaveURL(/\/ops\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByTestId("mission-title")).toContainText(prompt);

  const status = page.locator('[data-testid="status"]:visible').first();
  try {
    await expect(status).not.toContainText(/queued/i, { timeout: 30_000 });
  } catch (e) {
    if (!/Timeout/i.test(String(e))) throw e;
    await closeStrayTestMissions();
    throw new Error("Mission still queued after 30 s: the fake worker is not running (python -m cafe_agents.worker --fake).");
  }

  // Events arrive live, with no reload. Sample the "N scouts working" line while the mission runs.
  let navigations = 0;
  page.on("framenavigated", () => navigations++);
  let maxWorking = 0;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    const line = await page.locator('[data-testid="scouts-working"]:visible').first().textContent({ timeout: 500 }).catch(() => null);
    const n = Number(/^(\d+) scouts? working$/.exec(line ?? "")?.[1] ?? 0);
    maxWorking = Math.max(maxWorking, n);
    if (/done|failed|cancelled|waiting for approval/i.test((await status.textContent()) ?? "")) break;
    await page.waitForTimeout(150);
  }
  await expect(status).toContainText(end, { timeout: 10_000 });
  expect(navigations).toBe(0);
  return { id, maxWorking };
}

async function expectScoresRanked(page: Page, count: number) {
  const texts = await page.getByTestId("analyst-score").allTextContents();
  expect(texts).toHaveLength(count);
  const nums = texts.map((t) => Number(t));
  for (const n of nums) {
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThanOrEqual(100);
  }
  expect([...nums].sort((a, b) => b - a)).toEqual(nums);
}

test("demo mission with no region: 3 region scouts, 7 leads, 0 duplicates", async ({ page }) => {
  const { id, maxWorking } = await runMission(page, "Test: e2e fake");
  expect(maxWorking, "at least 2 scouts were seen working at the same time").toBeGreaterThanOrEqual(2);

  const strip = page.locator('[data-testid="scout-strip"]:visible');
  await expect(strip.getByTestId("scouts-working")).toHaveText("3 scouts, all finished");
  const cards = strip.getByTestId("scout-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.filter({ hasText: "Charlottesville" })).toContainText("3 leads found");
  await expect(cards.filter({ hasText: "Richmond" })).toContainText("2 leads found");
  await expect(cards.filter({ hasText: "DC and Northern Virginia" })).toContainText("2 leads found");

  await expect(page.getByTestId("finding-row")).toHaveCount(7);
  await expect(page.getByTestId("leads")).toHaveText("Leads 7"); // leads only, scores not counted
  await expect(page.locator('[data-testid="duplicates-merged"]:visible')).toContainText("0 duplicates merged");
  const hand = page.locator('[data-testid="event"][data-type="handoff"]');
  await expect(hand.filter({ hasText: /Manager hands 7 leads to the analyst/ })).toHaveCount(1);
  expect(await page.locator('[data-testid="event-scout"]:visible').count()).toBeGreaterThan(0);
  await expectScoresRanked(page, 7);
  await expect(page.getByTestId("cost")).toHaveText(/^Cost \$0(\.0+)?$/);

  // Step 7: the menu agent and the pricer ran after the analyst.
  const agentCards = page.locator('[data-testid="agent-task-strip"]:visible').getByTestId("agent-task-card");
  await expect(agentCards).toHaveCount(5); // menu, pricer, forecaster, drafter, checker
  for (const c of await agentCards.all()) await expect(c.getByTestId("status")).toContainText(/done/i);
  for (const a of ["menu", "pricer", "forecaster", "drafter", "checker"]) await expect(page.locator(`[data-testid="agent-task-card"][data-agent="${a}"]`)).toHaveCount(1);
  await expect(page.getByTestId("menu-item")).toHaveCount(10);
  await expect(page.locator('[data-testid="menu-item"][data-drink="other"]')).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 2, name: "Menu prices collected (10)" })).toBeVisible();
  await expect(page.getByTestId("price-plan-note")).toHaveText(PRICE_PLAN_NOTE);
  await expect(page.getByTestId("price-row")).toHaveCount(6);
  await expect(page.locator('[data-testid="price-row"][data-drink="latte"]')).toContainText("$4.50");
  await expect(page.locator('[data-testid="price-row"][data-drink="cold brew"]')).toContainText("$5.50");
  await expect(page.locator('[data-testid="price-row"][data-drink="matcha latte"]')).toContainText("$5.75");
  const hosts = await page.locator('[data-testid="menu-items"] a').evaluateAll((els) => els.map((e) => new URL((e as HTMLAnchorElement).href).host));
  expect(hosts.length).toBeGreaterThan(0);
  for (const h of hosts) expect(h).toMatch(/^demo-cafe-[a-d]\.example\.org$/);
  await expect(page.getByTestId("feed")).toContainText("Menu agent");
  await expect(page.getByTestId("feed")).toContainText("Pricer");

  // Step 8: the forecaster and drafter ran after the pricer.
  await expect(page.getByTestId("forecast")).toBeVisible();
  await expect(page.getByTestId("forecast-note")).toContainText(FORECAST_NOTE);
  expect(await page.getByTestId("forecast-row").count()).toBeGreaterThan(0);
  await expect(page.getByTestId("forecast-total")).toBeVisible();
  await expect(page.getByTestId("draft")).toBeVisible();
  await expect(page.getByTestId("draft-note")).toHaveText(DRAFT_NOTE);
  expect(((await page.getByTestId("draft-text").textContent()) ?? "").trim().length).toBeGreaterThan(20);
  await expect(page.getByTestId("draft-template-badge")).toHaveCount(0); // the fake draft's paragraph is from the model
  await expect(page.getByTestId("forecast-pending")).toHaveCount(0);
  await expect(page.getByTestId("draft-pending")).toHaveCount(0);
  const inputs = page.getByTestId("draft-input");
  await expect(inputs).toHaveCount(2);
  await expect(inputs.nth(0).getByRole("link")).toHaveAttribute("href", "#price-plan-section");
  await expect(inputs.nth(1).getByRole("link")).toHaveAttribute("href", "#forecast-section");
  // no forecast cup number (any forecast, baseline or total cell) appears as a whole number in the letter text
  const { cups, leaked } = await cupsLeakedIntoLetter(page);
  expect(cups.length).toBeGreaterThan(0);
  expect(leaked).toEqual([]);
  const y = async (sel: string) => (await page.locator(sel).first().evaluate((e) => e.getBoundingClientRect().top + window.scrollY));
  const ys = [await y("#price-plan-section"), await y("#forecast-section"), await y("#draft-section"), await y('[data-testid="menu-items"]')];
  expect([...ys].sort((a, b) => a - b)).toEqual(ys); // price plan, forecast, draft, menu prices
  await expect(page.getByTestId("feed")).toContainText("Forecaster");
  await expect(page.getByTestId("feed")).toContainText("Drafter");

  // Step 9: the checker passed the clean draft and one approval waits for the owner.
  await expect(page.getByTestId("check-verdict")).toContainText(CHECK_VERDICT_LABELS.passed);
  await expect(page.getByTestId("check-problems")).toHaveCount(0);
  expect(await page.getByTestId("check-number").count()).toBeGreaterThan(0);
  await expect(page.getByTestId("approval-status")).toHaveText("pending");
  await expect(page.getByTestId("feed")).toContainText("Checker");
  const detail = await (await page.request.get(`/api/ops/missions/${id}`)).json();
  expect(detail.approval.textMatches).toBe(true);
  expect(detail.approval.status).toBe("pending");

  await page.getByRole("link", { name: "Back to missions" }).click();
  await expect(page).toHaveURL(/\/ops$/);
  const link = page.locator(`[data-testid="mission-row"] a[href$="/ops/${id}"]`);
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/ops/${id}$`));
  await expect(page.getByTestId("finding-row")).toHaveCount(7);
  await expectScoresRanked(page, 7);

  // Approve it through the page: the mission becomes done and the copy button appears.
  await page.getByTestId("approve").click();
  await page.getByTestId("confirm-decision").click();
  await expect(page.locator('[data-testid="status"]:visible').first()).toContainText(/done/i);
  await expect(page.getByTestId("copy-approved")).toBeVisible();
  await expect(page.locator('[data-testid="event"][data-type="approval_decided"]')).toContainText(APPROVAL_DECIDED_SUMMARIES.approve);
});

test("demo mission naming Charlottesville: 3 scouts share the region, 3 leads, 6 duplicates merged", async ({ page }) => {
  await runMission(page, "Test: Charlottesville e2e");
  const strip = page.locator('[data-testid="scout-strip"]:visible');
  await expect(strip.getByTestId("scouts-working")).toHaveText("3 scouts, all finished");
  const cards = strip.getByTestId("scout-card");
  await expect(cards).toHaveCount(3);
  for (let i = 0; i < 3; i++) {
    await expect(cards.nth(i)).toContainText("Charlottesville");
    await expect(cards.nth(i)).toContainText("3 leads found");
  }
  await expect(page.getByTestId("finding-row")).toHaveCount(3);
  await expect(page.getByTestId("leads")).toHaveText("Leads 3");
  const note = page.locator('[data-testid="duplicates-merged"]:visible');
  await expect(note).toContainText("6 duplicates merged");
  await note.locator("summary").click();
  await expect(note.getByTestId("duplicate")).toHaveCount(6);
  const hand = page.locator('[data-testid="event"][data-type="handoff"]');
  await expect(hand.filter({ hasText: /Manager hands 3 leads to the analyst/ })).toHaveCount(1);
  await expectScoresRanked(page, 3);
  await expect(page.getByTestId("cost")).toHaveText(/^Cost \$0(\.0+)?$/);

  // leave no mission waiting: reject its approval
  await page.getByTestId("reject").click();
  await page.getByTestId("confirm-decision").click();
  await expect(page.locator('[data-testid="status"]:visible').first()).toContainText(/cancelled/i);
});

test("seeded wrong number: the checker catches it, mission is done with no approval and no override", async ({ page }) => {
  const { id } = await runMission(page, "Test: seed wrong number e2e", /done/i);
  await expect(page.getByTestId("check-verdict")).toContainText(CHECK_VERDICT_LABELS.needs_human);
  await expect(page.getByTestId("check-panel")).toContainText(CHECK_NO_OVERRIDE_NOTE);
  await expect(page.getByTestId("check-problems")).toContainText("latte");
  await expect(page.getByTestId("approval-panel")).toHaveCount(0);
  await expect(page.getByTestId("approve")).toHaveCount(0);
  const detail = await (await page.request.get(`/api/ops/missions/${id}`)).json();
  expect(detail.approval).toBeNull();
  expect(detail.check.passed).toBe(false);
});
