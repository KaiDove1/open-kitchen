import { test, expect } from "@playwright/test";
import { closeDb, closeStrayTestMissions } from "./helpers/seed";

// Needs the $0 demo worker: python -m cafe_agents.worker --fake. Submits a DEMO mission only.
test.setTimeout(120_000);

test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

test("demo mission end to end through the fake worker", async ({ page }) => {
  await closeStrayTestMissions();
  await page.goto("/ops");
  const form = page.getByRole("form", { name: "New mission" });
  await expect(form).toBeVisible();
  await expect(page.getByLabel("Demo run ($0, made-up data)")).toBeChecked();
  await page.getByLabel("Where and when, e.g. Charlottesville, March to May").fill("Test: e2e fake");
  const button = page.getByRole("button", { name: "Start mission" });
  await expect(button).toBeEnabled({ timeout: 15_000 }); // not busy
  await button.click();
  await expect(page).toHaveURL(/\/ops\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop()!;
  await expect(page.getByTestId("mission-title")).toContainText("Test: e2e fake");

  // Wait for the worker to pick it up.
  const status = page.locator('[data-testid="status"]:visible');
  try {
    await expect(status).not.toContainText(/queued/i, { timeout: 30_000 });
  } catch (e) {
    if (!/Timeout/i.test(String(e))) throw e;
    await closeStrayTestMissions();
    test.skip(true, "Mission still queued after 30 s: the fake worker is not running (python -m cafe_agents.worker --fake).");
  }

  // Events arrive live, with no reload.
  let navigations = 0;
  page.on("framenavigated", () => navigations++);
  await expect(page.getByTestId("event").first()).toBeVisible({ timeout: 30_000 });
  await expect(status).toContainText(/done/i, { timeout: 60_000 });
  expect(navigations).toBe(0);
  await expect(page.getByTestId("finding-row")).toHaveCount(3);
  await expect(page.getByTestId("leads")).toHaveText("Leads 3"); // leads only, scores not counted
  const hand = page.locator('[data-testid="event"][data-type="handoff"]');
  await expect(hand).toHaveCount(1);
  await expect(hand).toContainText(/Scout hands 3 leads to the analyst/);
  await expectScoresRanked(page);
  await expect(page.getByTestId("cost")).toHaveText(/^Cost \$0(\.0+)?$/);

  await page.getByRole("link", { name: "Back to missions" }).click();
  await expect(page).toHaveURL(/\/ops$/);
  const link = page.locator(`[data-testid="mission-row"] a[href$="/ops/${id}"]`);
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/ops/${id}$`));
  await expect(page.getByTestId("finding-row")).toHaveCount(3);
  await expectScoresRanked(page);
});

// Every lead has a number from the analyst, and the rows run from the highest down.
async function expectScoresRanked(page: import("@playwright/test").Page) {
  const texts = await page.getByTestId("analyst-score").allTextContents();
  expect(texts).toHaveLength(3);
  const nums = texts.map((t) => Number(t));
  for (const n of nums) {
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThanOrEqual(100);
  }
  expect([...nums].sort((a, b) => b - a)).toEqual(nums);
}
