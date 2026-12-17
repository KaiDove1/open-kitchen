import { test, expect } from "@playwright/test";
import { PRICE_PLAN_NOTE } from "../lib/contracts/ops";
import { BAD_URL, bumpToTop, closeDb, closeStrayTestMissions, PRICE_CAFE_SCRIPT, PRICE_LEAD, PRICE_MENU_ITEMS, seedDone, seedPricePlan, SEEDED_LEADS } from "./helpers/seed";

// Step 7: menu prices and the price plan on /ops/[id]. Demo data only. Needs the dev server and the database.
test.setTimeout(60_000);

let priceId = "";
let doneId = "";
test.beforeAll(async () => {
  await closeStrayTestMissions();
  doneId = await seedDone();
  priceId = await seedPricePlan();
  await bumpToTop(priceId); // the list shows only the newest 50 missions
});
test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

const API = "http://127.0.0.1:3000/api/ops/missions";

test("price plan page: no console errors, note text, plan heading, headings in order", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/React DevTools/.test(m.text())) problems.push(m.text());
  });
  await page.goto(`/ops/${priceId}`);
  await expect(page.getByTestId("price-plan")).toBeVisible();
  await expect(page.getByTestId("price-plan-note")).toHaveText(PRICE_PLAN_NOTE);
  await expect(page.getByRole("heading", { level: 2, name: `Price plan for ${PRICE_LEAD} (Testville)` })).toBeVisible();
  const levels = await page.locator("h1, h2, h3").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
});

test("leads are not changed by menu_item and price_plan rows", async ({ page, request }) => {
  await page.goto(`/ops/${priceId}`);
  await expect(page.getByTestId("finding-row")).toHaveCount(1);
  await expect(page.getByTestId("leads")).toHaveText("Leads 1");
  const j = (await (await request.get(`${API}/${priceId}`)).json()) as { findings: unknown[]; menuItems: unknown[]; pricePlan: { items: unknown[] } | null };
  expect(j.findings).toHaveLength(1);
  expect(j.menuItems).toHaveLength(PRICE_MENU_ITEMS);
  expect(j.pricePlan?.items).toHaveLength(4);
  const list = (await (await request.get(API)).json()) as { missions: { id: string; leadCount: number }[] };
  expect(list.missions.find((m) => m.id === priceId)?.leadCount).toBe(1);
});

test("one price row per drink with change text", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const rows = page.getByTestId("price-row");
  await expect(rows).toHaveCount(4);
  expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-drink")))).toEqual(["latte", "cold brew", "matcha latte", "iced tea"]);
  await expect(rows.nth(0)).toContainText("+$0.25");
  await expect(rows.nth(0)).toContainText("$4.25");
  await expect(rows.nth(0)).toContainText("$4.50");
  await expect(rows.nth(1)).toContainText("no change");
  await expect(rows.nth(2)).toContainText("-$0.25");
  await expect(rows.nth(3)).toContainText("no change");
  await expect(rows.nth(1)).toContainText("thin evidence");
  await expect(rows.nth(0)).toContainText("both");
  await expect(rows.nth(0)).toContainText("Test reason for latte");
});

test("competitor range text, including too few prices", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const rows = page.getByTestId("price-row");
  await expect(rows.nth(0)).toContainText("$4.50-$5.00 (2 items, 2 cafes)");
  await expect(rows.nth(1)).toContainText("too few prices (0 items, 0 cafes)");
  await expect(rows.nth(2)).toContainText("too few prices (0 items, 0 cafes)");
});

test("skipped drink is listed as not priced", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  await expect(page.getByTestId("price-skipped")).toContainText("hot chocolate: not priced: no evidence");
});

test("evidence details list past event ids and links, open by keyboard", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const latte = page.getByTestId("price-row").nth(0);
  const details = latte.locator("details");
  const summary = details.locator("summary");
  await expect(summary).toHaveText("Evidence for latte");
  await expect(details).not.toHaveAttribute("open", "");
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(details).toContainText("Past events: demo-001, demo-002");
  await expect(details).toContainText("Test Cafe One: House Latte, $4.50");
  await expect(details).toContainText("Test Cafe Two");
  await expect(details.getByRole("link", { name: "https://example.com/one/menu" })).toHaveAttribute("href", "https://example.com/one/menu");
  await expect(details.getByRole("link", { name: "https://example.com/two/menu" })).toBeVisible();
  // no cited items: says so, still lists past ids
  const matcha = page.getByTestId("price-row").nth(2).locator("details");
  await matcha.locator("summary").click();
  await expect(matcha).toContainText("Past events: demo-003");
  await expect(matcha).toContainText("No competitor prices cited.");
});

test("missing cited menu id is noted", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const details = page.getByTestId("price-row").nth(1).locator("details");
  await details.locator("summary").click();
  await expect(details).toContainText("1 cited menu price could not be found.");
  // the other rows have no such note
  const latte = page.getByTestId("price-row").nth(0).locator("details");
  await latte.locator("summary").click();
  await expect(latte).not.toContainText("could not be found");
});

test("every link in the plan and menu list opens in a new tab safely; javascript: url is not a link", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  await expect(page.getByTestId("price-row")).toHaveCount(4);
  await expect(page.getByTestId("menu-item")).toHaveCount(PRICE_MENU_ITEMS);
  for (const d of await page.getByTestId("price-row").locator("details").all()) await d.locator("summary").click();
  const links = page.locator('[data-testid="price-plan"] a, [data-testid="menu-items"] a');
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await expect(links.nth(i)).toHaveAttribute("target", "_blank");
    await expect(links.nth(i)).toHaveAttribute("rel", "noopener noreferrer");
    expect(await links.nth(i).getAttribute("href")).toMatch(/^https?:\/\//);
  }
  expect(await page.locator('a[href^="javascript"]').count()).toBe(0);
  // the url is still visible as plain text
  const script = page.getByTestId("menu-item").filter({ hasText: PRICE_CAFE_SCRIPT });
  await expect(script).toContainText(BAD_URL);
  expect(await script.locator("a").count()).toBe(0);
});

test("menu items list: count heading, rows, (not used), used in the plan, <script> literal", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto(`/ops/${priceId}`);
  await expect(page.getByRole("heading", { level: 2, name: `Menu prices collected (${PRICE_MENU_ITEMS})` })).toBeVisible();
  const rows = page.getByTestId("menu-item");
  await expect(rows).toHaveCount(PRICE_MENU_ITEMS);
  await expect(page.locator('[data-testid="menu-item"][data-cited="true"]')).toHaveCount(3);
  for (const t of await page.locator('[data-testid="menu-item"][data-cited="true"]').all()) await expect(t).toContainText("used in the plan");
  const other = page.locator('[data-testid="menu-item"][data-drink="other"]');
  await expect(other).toHaveCount(1);
  await expect(other).toContainText("(not used)");
  await expect(other).toContainText("Test Smoothie");
  await expect(other).not.toContainText("used in the plan");
  await expect(page.getByTestId("menu-items")).toContainText("(not used)");
  const script = rows.filter({ hasText: PRICE_CAFE_SCRIPT });
  await expect(script).toHaveCount(1);
  expect(await page.getByTestId("menu-items").locator("script").count()).toBe(0);
  expect(await page.getByTestId("price-plan").locator("script").count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test("<script> cafe name in a plan citation is literal text", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const details = page.getByTestId("price-row").nth(1).locator("details");
  await details.locator("summary").click();
  await expect(details).toContainText(PRICE_CAFE_SCRIPT);
  await expect(details).toContainText("$5.25");
  expect(await details.locator("script").count()).toBe(0);
});

test("agent task cards: menu agent and pricer, with status", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const strip = page.locator('[data-testid="agent-task-strip"]:visible');
  await expect(strip).toHaveAttribute("aria-label", "Menu, pricer, forecaster and drafter");
  const cards = strip.getByTestId("agent-task-card");
  await expect(cards).toHaveCount(2);
  await expect(page.locator('[data-testid="agent-task-card"][data-agent="menu"]')).toContainText("Menu agent");
  await expect(page.locator('[data-testid="agent-task-card"][data-agent="pricer"]')).toContainText("Pricer");
  for (const c of await cards.all()) await expect(c.getByTestId("status")).toContainText(/done/i);
});

test("feed shows Menu agent and Pricer labels", async ({ page }) => {
  await page.goto(`/ops/${priceId}`);
  const feed = page.getByTestId("feed");
  await expect(feed).toContainText("Menu agent");
  await expect(feed).toContainText("Pricer");
  await expect(feed).toContainText("Test: menu agent reading a menu page");
});

test("API: menu items and plan shape; citedByPlan flags; no payload", async ({ request }) => {
  const text = await (await request.get(`${API}/${priceId}`)).text();
  const j = JSON.parse(text) as {
    agentTasks: { agent: string; label: string }[];
    menuItems: { citedByPlan: boolean; drink: string; source: { href: string | null } | null }[];
    pricePlan: { items: { citations: { menuItems: unknown[]; missingMenuItems: number; pastEventIds: string[] } }[] };
  };
  expect(j.agentTasks.map((t) => t.agent).sort()).toEqual(["menu", "pricer"]);
  expect(j.menuItems.filter((m) => m.citedByPlan)).toHaveLength(3);
  expect(j.menuItems.filter((m) => m.drink === "other")).toHaveLength(1);
  expect(j.menuItems.filter((m) => m.source?.href === null)).toHaveLength(1);
  expect(j.pricePlan.items[0].citations.pastEventIds).toEqual(["demo-001", "demo-002"]);
  expect(j.pricePlan.items[1].citations.missingMenuItems).toBe(1);
  expect(text).not.toContain('"payload"');
});

test("mission without these rows: no plan, no menu list, no task strip, no crash", async ({ page, request }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto(`/ops/${doneId}`);
  await expect(page.getByTestId("finding-row")).toHaveCount(SEEDED_LEADS);
  await expect(page.getByTestId("price-plan")).toHaveCount(0);
  await expect(page.getByTestId("price-plan-note")).toHaveCount(0);
  await expect(page.getByTestId("menu-items")).toHaveCount(0);
  await expect(page.locator('[data-testid="agent-task-strip"]:visible')).toHaveCount(0);
  await expect(page.getByTestId("price-plan-pending")).toHaveCount(0); // finished mission: no "No price plan yet."
  const j = (await (await request.get(`${API}/${doneId}`)).json()) as { pricePlan: unknown; menuItems: unknown[]; agentTasks: unknown[] };
  expect(j.pricePlan).toBeNull();
  expect(j.menuItems).toEqual([]);
  expect(j.agentTasks).toEqual([]);
  expect(problems).toEqual([]);
});
