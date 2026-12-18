import { test, expect, type Page } from "@playwright/test";
import { DRAFT_NOT_SAVED, DRAFT_NOTE, DRAFT_TEMPLATE_BADGE, FORECAST_ASSUMPTIONS_HEADING, FORECAST_NOT_SAVED, FORECAST_NOTE } from "../lib/contracts/ops";
import { findingBadgeColor } from "../lib/theme";
import { cupsLeakedIntoLetter, plainNumbers } from "./helpers/cups";
import {
  closeDb, closeStrayTestMissions, FD_FORECAST_LATTE, FD_LEAD, FD_TEXT_HAZARD, FD_UNKNOWN_ID, finishMission, seedDone,
  seedDraftIncomplete, seedForecastFull, seedForecastOdd, seedForecastPlain, seedForecastRunning, seedPlanOnly, SEEDED_LEADS,
} from "./helpers/seed";

// Step 8: forecast and draft panels on /ops/[id]. Demo data only. Needs the dev server and the database.
test.setTimeout(60_000);

let fullId = "";
let oddId = "";
let plainId = "";
let doneId = "";
let runningId = "";
let incompleteId = "";
let planOnlyId = "";
test.beforeAll(async () => {
  await closeStrayTestMissions();
  doneId = await seedDone();
  fullId = await seedForecastFull();
  oddId = await seedForecastOdd();
  plainId = await seedForecastPlain();
  incompleteId = await seedDraftIncomplete();
  planOnlyId = await seedPlanOnly();
});
test.afterAll(async () => {
  if (runningId) await finishMission(runningId);
  await closeStrayTestMissions();
  await closeDb();
});

const API = "http://127.0.0.1:3000/api/ops/missions";

async function cells(page: Page, testId: string, drink: string): Promise<string[]> {
  return page.locator(`[data-testid="${testId}"][data-drink="${drink}"] td`).allTextContents();
}

test("full mission: no console errors, headings in order, note texts, private tag", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/React DevTools/.test(m.text())) problems.push(m.text());
  });
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("forecast")).toBeVisible();
  await expect(page.getByTestId("draft")).toBeVisible();
  await expect(page.getByTestId("forecast-note")).toContainText(FORECAST_NOTE);
  await expect(page.getByTestId("forecast-note")).toContainText("private");
  await expect(page.getByTestId("draft-note")).toHaveText(DRAFT_NOTE);
  await expect(page.getByRole("heading", { level: 2, name: `Forecast for ${FD_LEAD}` })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: `Application for ${FD_LEAD}` })).toBeVisible();
  const levels = await page.locator("h1, h2, h3").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  expect(problems).toEqual([]);
});

test("forecast table: rows in order, cups, baseline cups, total, label and event", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  const rows = page.getByTestId("forecast-row");
  await expect(rows).toHaveCount(5);
  expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-drink")))).toEqual(["latte", "cold brew", "iced tea", "chai", "zebra tea"]);
  expect(await cells(page, "forecast-row", "latte")).toEqual([String(FD_FORECAST_LATTE), "120"]);
  expect(await cells(page, "forecast-row", "cold brew")).toEqual(["61", "55"]);
  expect(await cells(page, "forecast-row", "iced tea")).toEqual(["23", "-"]); // only in the forecast
  expect(await cells(page, "forecast-row", "chai")).toEqual(["-", "9"]); // only in the baseline
  expect(await cells(page, "forecast-row", "zebra tea")).toEqual(["5", "-"]);
  expect(await page.getByTestId("forecast-total").locator("td").allTextContents()).toEqual(["226", "184"]);
  await expect(page.getByTestId("baseline-label")).toHaveText("Same event last time cups");
  await expect(page.getByTestId("baseline-event")).toHaveText("Same event last time: Test Forecast Fair 2026, 2026-05-03");
});

test("forecast lists: peak, staff, prep, notes (literal html), assumptions heading", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("forecast-peak")).toHaveText("Peak hour cups: 48");
  await expect(page.getByTestId("forecast-staff")).toHaveText("Staff needed: 4");
  await expect(page.getByTestId("forecast-prep").locator("li")).toHaveText(["latte: 137 cups", "cold brew: 61 cups"]);
  await expect(page.getByTestId("forecast-notes").locator("li")).toHaveText(["based on only 2 past event(s)", "<b>note</b> stays literal"]);
  expect(await page.getByTestId("forecast-notes").locator("b").count()).toBe(0);
  await expect(page.getByRole("heading", { level: 3, name: FORECAST_ASSUMPTIONS_HEADING })).toBeVisible();
  await expect(page.getByTestId("forecast-assumptions").locator("li")).toHaveText(["Demo assumption one", "Demo assumption two"]);
});

test("forecast with no baseline and null cells: fallback text and dashes", async ({ page }) => {
  await page.goto(`/ops/${oddId}`);
  await expect(page.getByTestId("baseline-event")).toHaveText("No past event with sales to compare.");
  await expect(page.getByTestId("baseline-label")).toHaveText("Past event cups");
  expect(await page.getByTestId("forecast-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-drink")))).toEqual(["latte", "cold brew", "iced tea"]);
  expect(await cells(page, "forecast-row", "latte")).toEqual(["77", "-"]);
  expect(await cells(page, "forecast-row", "cold brew")).toEqual(["-", "-"]); // negative cups
  expect(await cells(page, "forecast-row", "iced tea")).toEqual(["-", "-"]); // string cups
  expect(await page.getByTestId("forecast-total").locator("td").allTextContents()).toEqual(["-", "-"]);
  await expect(page.getByTestId("forecast-peak")).toHaveText("Peak hour cups: -");
  await expect(page.getByTestId("forecast-staff")).toHaveText("Staff needed: -");
  // empty lists: no empty headings
  await expect(page.getByTestId("forecast-prep")).toHaveCount(0);
  await expect(page.getByTestId("forecast-notes")).toHaveCount(0);
  await expect(page.getByTestId("forecast-assumptions")).toHaveCount(0);
});

test("draft text with <script>, **bold** and newlines shows literally", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await page.goto(`/ops/${oddId}`);
  const text = page.getByTestId("draft-text");
  await expect(text).toBeVisible();
  expect(await text.evaluate((e) => e.tagName)).toBe("PRE");
  expect(await text.evaluate((e) => (e as HTMLElement).textContent)).toBe(FD_TEXT_HAZARD);
  expect(await text.locator("*").count()).toBe(0); // no child elements: no html was built
  expect(await text.evaluate((e) => getComputedStyle(e).whiteSpace)).toMatch(/pre/);
  await expect(text).toContainText("**not bold**");
  expect(await page.getByTestId("draft").locator("script, b").count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test("draft text keeps its line breaks on screen (several lines tall)", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  const h = await page.getByTestId("draft-text").evaluate((e) => ({ box: e.getBoundingClientRect().height, line: parseFloat(getComputedStyle(e).lineHeight) || 16 }));
  expect(h.box).toBeGreaterThan(h.line * 3);
});

test("Built from: matching ids link to the plan and forecast sections", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  const inputs = page.getByTestId("draft-input");
  await expect(inputs).toHaveCount(2);
  await expect(inputs.nth(0)).toContainText("Price plan:");
  await expect(inputs.nth(0).getByRole("link")).toHaveAttribute("href", "#price-plan-section");
  await expect(inputs.nth(1)).toContainText("Forecast:");
  await expect(inputs.nth(1).getByRole("link")).toHaveAttribute("href", "#forecast-section");
  await expect(page.locator("#price-plan-section")).toHaveCount(1);
  await expect(page.locator("#forecast-section")).toHaveCount(1);
  await expect(page.getByText("Profile version: demo-1")).toBeVisible();
});

test("Built from: ids that are not on the page say so, with no link", async ({ page }) => {
  await page.goto(`/ops/${oddId}`);
  const inputs = page.getByTestId("draft-input");
  await expect(inputs).toHaveCount(2);
  await expect(inputs.nth(0)).toContainText(`${FD_UNKNOWN_ID} (not on this page)`);
  await expect(inputs.nth(1)).toContainText(`${FD_UNKNOWN_ID} (not on this page)`);
  expect(await page.getByTestId("draft").getByRole("link").count()).toBe(0);
});

test("Built from: null id says none; an id with nothing on the page says not on this page", async ({ page }) => {
  await page.goto(`/ops/${plainId}`);
  const inputs = page.getByTestId("draft-input");
  await expect(inputs.nth(0)).toHaveText("Price plan: none");
  await expect(inputs.nth(1)).toContainText("(not on this page)");
  await expect(page.getByTestId("forecast")).toHaveCount(0); // no forecast finding in this mission
  expect(await page.getByTestId("draft").getByRole("link").count()).toBe(0);
});

test("template badge only when the paragraph came from the template", async ({ page }) => {
  await page.goto(`/ops/${plainId}`);
  await expect(page.getByTestId("draft-template-badge")).toHaveText(DRAFT_TEMPLATE_BADGE);
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("draft")).toBeVisible();
  await expect(page.getByTestId("draft-template-badge")).toHaveCount(0);
  await page.goto(`/ops/${oddId}`);
  await expect(page.getByTestId("draft")).toBeVisible();
  await expect(page.getByTestId("draft-template-badge")).toHaveCount(0);
});

test("draft numbers: sorted, with plain-words source, non-string dropped", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  const rows = page.getByTestId("draft-number");
  await expect(rows).toHaveCount(4);
  expect(await rows.evaluateAll((els) => els.map((e) => e.getAttribute("data-field")))).toEqual(["lead.start_date", "mystery_field", "price.cold brew", "price.latte"]);
  expect(await rows.nth(0).locator("td").allTextContents()).toEqual(["2027-05-02", "lead: start date"]);
  expect(await rows.nth(1).locator("td").allTextContents()).toEqual(["42", "mystery_field"]);
  expect(await rows.nth(3).locator("td").allTextContents()).toEqual(["$4.50", "price plan: proposed price for latte"]);
  await page.goto(`/ops/${oddId}`);
  await expect(page.getByTestId("draft-number")).toHaveCount(0);
  await expect(page.getByTestId("draft")).toContainText("No numbers in this draft.");
});

test("plainNumbers ignores prices and dates but keeps bare numbers", () => {
  expect(plainNumbers("Latte $4.50, cold brew $5.00 on 2027-05-02 and May 12, 2027 or 3 June.")).toEqual([]);
  expect(plainNumbers("We expect 137 cups, 5 stalls. Call 4.")).toEqual(["137", "5", "4"]);
});

test("no forecast cup number appears inside the letter text", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("draft-text")).toBeVisible();
  const { cups, leaked } = await cupsLeakedIntoLetter(page);
  // every cup cell was read: forecast, baseline and totals
  for (const n of [String(FD_FORECAST_LATTE), "61", "23", "5", "120", "55", "9", "226", "184"]) expect(cups).toContain(n);
  expect(leaked).toEqual([]);
  // the numbers are on the page, just not inside the letter
  expect((await page.getByTestId("forecast").textContent()) ?? "").toContain(String(FD_FORECAST_LATTE));
});

test("finished mission with no price plan: no not-saved texts", async ({ page }) => {
  for (const id of [doneId, plainId]) {
    await page.goto(`/ops/${id}`);
    await expect(page.getByTestId("mission-title")).toBeVisible();
    await expect(page.getByTestId("forecast-missing")).toHaveCount(0);
    await expect(page.getByTestId("draft-missing")).toHaveCount(0);
  }
});

test("finished mission with a price plan but no forecast or draft: both not-saved texts", async ({ page }) => {
  await page.goto(`/ops/${planOnlyId}`);
  await expect(page.getByTestId("price-row").first().or(page.locator("#price-plan-section"))).toBeVisible();
  await expect(page.getByTestId("forecast-missing")).toHaveText(FORECAST_NOT_SAVED);
  await expect(page.getByTestId("draft-missing")).toHaveText(DRAFT_NOT_SAVED);
  await expect(page.getByTestId("forecast-pending")).toHaveCount(0);
  await expect(page.getByTestId("draft-pending")).toHaveCount(0);
  await expect(page.getByTestId("forecast")).toHaveCount(0);
  await expect(page.getByTestId("draft")).toHaveCount(0);
});

test("mission with forecast and draft shows no not-saved texts", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("draft")).toBeVisible();
  await expect(page.getByTestId("forecast-missing")).toHaveCount(0);
  await expect(page.getByTestId("draft-missing")).toHaveCount(0);
});

test("draft with data.missing shows the incomplete warning as an alert", async ({ page }) => {
  await page.goto(`/ops/${incompleteId}`);
  const warn = page.getByTestId("draft-incomplete");
  await expect(warn).toHaveText("Incomplete: no prices, no forecast");
  await expect(warn).toHaveAttribute("role", "alert");
  await expect(page.getByRole("alert").filter({ hasText: "Incomplete: no prices, no forecast" })).toHaveCount(1);
});

test("complete drafts show no incomplete warning", async ({ page }) => {
  for (const id of [fullId, oddId, plainId]) {
    await page.goto(`/ops/${id}`);
    await expect(page.getByTestId("draft")).toBeVisible();
    await expect(page.getByTestId("draft-incomplete")).toHaveCount(0);
  }
});

test("template badge colour is the dark amber and readable", async ({ page }) => {
  expect(findingBadgeColor.template).toBe("#92400e");
  await page.goto(`/ops/${plainId}`);
  const badge = page.getByTestId("draft-template-badge");
  await expect(badge).toBeVisible();
  expect(await badge.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(146, 64, 14)");
});

test("price plan and forecast sections can take focus from a link (tabindex -1)", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  await expect(page.locator("#price-plan-section")).toHaveAttribute("tabindex", "-1");
  await expect(page.locator("#forecast-section")).toHaveAttribute("tabindex", "-1");
});

test("section order: leads, price plan, forecast, draft, menu prices", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("draft")).toBeVisible();
  const order = await page.evaluate(() => {
    const ids = ["price-plan-section", "forecast-section", "draft-section"];
    const els = ids.map((i) => document.getElementById(i));
    const leads = Array.from(document.querySelectorAll("h2")).find((h) => /^Leads/.test(h.textContent ?? ""));
    const all = [leads, ...els];
    if (all.some((e) => !e)) return null;
    return all.map((e) => e!.getBoundingClientRect().top + window.scrollY);
  });
  expect(order).not.toBeNull();
  expect([...order!].sort((a, b) => a - b)).toEqual(order);
});

test("task strip shows the forecaster and drafter cards, done", async ({ page }) => {
  await page.goto(`/ops/${fullId}`);
  const strip = page.locator('[data-testid="agent-task-strip"]:visible');
  await expect(strip).toHaveAttribute("aria-label", "Menu, pricer, forecaster and drafter");
  const cards = strip.getByTestId("agent-task-card");
  await expect(cards).toHaveCount(3); // pricer, forecaster, drafter
  await expect(page.locator('[data-testid="agent-task-card"][data-agent="forecaster"]')).toContainText("Forecaster");
  await expect(page.locator('[data-testid="agent-task-card"][data-agent="drafter"]')).toContainText("Drafter");
  for (const c of await cards.all()) await expect(c.getByTestId("status")).toContainText(/done/i);
  await expect(page.getByTestId("feed")).toContainText("Forecaster");
  await expect(page.getByTestId("feed")).toContainText("Drafter");
});

test("running mission: pending texts and a running forecaster card; finished missions have none", async ({ page }) => {
  runningId = await seedForecastRunning();
  await page.goto(`/ops/${runningId}`);
  await expect(page.getByTestId("forecast-pending")).toHaveText("No forecast yet.");
  await expect(page.getByTestId("draft-pending")).toHaveText("No draft yet.");
  await expect(page.getByTestId("forecast")).toHaveCount(0);
  await expect(page.getByTestId("draft")).toHaveCount(0);
  await expect(page.locator('[data-testid="agent-task-card"][data-agent="forecaster"]').getByTestId("status")).toContainText(/running/i);
  await finishMission(runningId);
  runningId = "";
  for (const id of [doneId, fullId, plainId]) {
    await page.goto(`/ops/${id}`);
    await expect(page.getByTestId("mission-title")).toBeVisible();
    await expect(page.getByTestId("forecast-pending")).toHaveCount(0);
    await expect(page.getByTestId("draft-pending")).toHaveCount(0);
  }
});

test("API: forecast and draft shape, no payload; mission without them gets null", async ({ request }) => {
  const text = await (await request.get(`${API}/${fullId}`)).text();
  const j = JSON.parse(text) as {
    forecast: { id: string; drinks: unknown[]; baseline: { kind: string } | null };
    draft: { inputs: { pricePlanId: string; forecastId: string }; paragraphFrom: string };
    pricePlan: { id: string };
    agentTasks: { agent: string }[];
    findings: unknown[];
  };
  expect(j.forecast.drinks).toHaveLength(5);
  expect(j.forecast.baseline?.kind).toBe("same event last time");
  expect(j.draft.inputs.forecastId).toBe(j.forecast.id);
  expect(j.draft.inputs.pricePlanId).toBe(j.pricePlan.id);
  expect(j.draft.paragraphFrom).toBe("model");
  expect(j.agentTasks.map((t) => t.agent).sort()).toEqual(["drafter", "forecaster", "pricer"]);
  expect(j.findings).toHaveLength(1); // forecast and draft rows are never leads
  expect(text).not.toContain('"payload"');
  const done = (await (await request.get(`${API}/${doneId}`)).json()) as { forecast: unknown; draft: unknown; findings: unknown[] };
  expect(done.forecast).toBeNull();
  expect(done.draft).toBeNull();
  expect(done.findings).toHaveLength(SEEDED_LEADS);
});

test("lead count ignores forecast and draft rows", async ({ page, request }) => {
  const list = (await (await request.get(API)).json()) as { missions: { id: string; leadCount: number }[] };
  const row = list.missions.find((m) => m.id === fullId);
  if (row) expect(row.leadCount).toBe(1); // the list shows the newest 50; only check when it is there
  await page.goto(`/ops/${fullId}`);
  await expect(page.getByTestId("leads")).toHaveText("Leads 1");
});
