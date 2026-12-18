import test from "node:test";
import assert from "node:assert/strict";
import { toAgentTask, toDraft, toForecast } from "../../lib/server/ops/rows.ts";
import { BASELINE_LABELS, draftNumberSource } from "../../lib/contracts/ops.ts";

// Step 8: forecast and draft row mapping. Demo numbers only.
const fc = (data: unknown, title = "Forecast for Demo Fair") => toForecast({ id: "f1", title, data });
const dr = (data: unknown, title = "Application for Demo Fair") => toDraft({ id: "d1", title, data });

test("toForecast: same-event baseline wins over nearest", () => {
  const f = fc({
    cups_by_drink: { latte: 10 },
    baseline_same_event_last_time: { event_id: "e1", event_name: "Same Fair", date: "2025-05-03", cups_by_drink: { latte: 8, "cold brew": 4 } },
    baseline_nearest_past_event: { event_id: "e2", event_name: "Near Fair", date: "2025-04-01", cups_by_drink: { latte: 99 } },
  });
  assert.equal(f.baseline?.kind, "same event last time");
  assert.equal(f.baseline?.label, BASELINE_LABELS["same event last time"]);
  assert.equal(f.baseline?.eventId, "e1");
  assert.equal(f.baseline?.eventName, "Same Fair");
  assert.equal(f.baseline?.date, "2025-05-03");
  assert.equal(f.baseline?.totalCups, 12);
});

test("toForecast: only nearest gives the nearest-past-event label; neither gives null", () => {
  const f = fc({ cups_by_drink: { latte: 1 }, baseline_same_event_last_time: null, baseline_nearest_past_event: { event_name: "Near", cups_by_drink: { latte: 3 } } });
  assert.equal(f.baseline?.kind, "nearest past event");
  assert.equal(f.baseline?.label, "Nearest past event (no same-name event found)");
  assert.equal(f.baseline?.eventId, "");
  assert.equal(f.baseline?.date, "");
  const g = fc({ cups_by_drink: { latte: 1 }, baseline_same_event_last_time: null, baseline_nearest_past_event: null });
  assert.equal(g.baseline, null);
  assert.equal(fc({}).baseline, null);
  assert.equal(fc({ baseline_same_event_last_time: "x", baseline_nearest_past_event: [1] }).baseline, null);
});

test("toForecast: baseline totalCups sums only finite non-negative cups", () => {
  const f = fc({ baseline_same_event_last_time: { cups_by_drink: { a: 5, b: -2, c: NaN, d: "7", e: null, f: 3 } } });
  assert.equal(f.baseline?.totalCups, 8);
});

test("toForecast: drink order is PRICED_DRINKS first, then others A-Z", () => {
  const f = fc({
    cups_by_drink: { zebra: 1, lemonade: 2, latte: 3, apple: 4, "iced tea": 5 },
    baseline_nearest_past_event: { cups_by_drink: { mango: 1, "cold brew": 2 } },
  });
  assert.deepEqual(f.drinks.map((d) => d.drink), ["latte", "cold brew", "iced tea", "lemonade", "apple", "mango", "zebra"]);
});

test("toForecast: drink only in the baseline has cups null, only in forecast has baselineCups null", () => {
  const f = fc({
    cups_by_drink: { latte: 10, "iced tea": 5 },
    baseline_same_event_last_time: { cups_by_drink: { latte: 8, "cold brew": 4 } },
  });
  const by = Object.fromEntries(f.drinks.map((d) => [d.drink, d]));
  assert.equal(by["cold brew"].cups, null);
  assert.equal(by["cold brew"].baselineCups, 4);
  assert.equal(by["iced tea"].cups, 5);
  assert.equal(by["iced tea"].baselineCups, null);
  assert.equal(by.latte.cups, 10);
  assert.equal(by.latte.baselineCups, 8);
});

test("toForecast: no baseline means baselineCups null everywhere", () => {
  const f = fc({ cups_by_drink: { latte: 10 } });
  assert.equal(f.drinks[0].baselineCups, null);
});

test("toForecast: NaN, negative, string and null cups become null", () => {
  const f = fc({ cups_by_drink: { latte: NaN, "cold brew": -1, "iced tea": "5", lemonade: null, "hot chocolate": 0 } });
  const by = Object.fromEntries(f.drinks.map((d) => [d.drink, d.cups]));
  assert.equal(by.latte, null);
  assert.equal(by["cold brew"], null);
  assert.equal(by["iced tea"], null);
  assert.equal(by.lemonade, null);
  assert.equal(by["hot chocolate"], 0); // zero is a real value
});

test("toForecast: non-finite or non-number totals become null", () => {
  const f = fc({ total_cups: Infinity, peak_hour_cups: "9", staff_needed: null });
  assert.equal(f.totalCups, null);
  assert.equal(f.peakHourCups, null);
  assert.equal(f.staffNeeded, null);
  const g = fc({ total_cups: 100, peak_hour_cups: 20, staff_needed: 3 });
  assert.deepEqual([g.totalCups, g.peakHourCups, g.staffNeeded], [100, 20, 3]);
});

test("toForecast: non-string list entries are dropped; non-lists become []", () => {
  const f = fc({ based_on: ["a", 1, null], prep_list: ["x", {}], notes: ["n", false, "m"], assumptions: "oops" });
  assert.deepEqual(f.basedOn, ["a"]);
  assert.deepEqual(f.prepList, ["x"]);
  assert.deepEqual(f.notes, ["n", "m"]);
  assert.deepEqual(f.assumptions, []);
});

test("toForecast: lead name from data, else the title without 'Forecast for '", () => {
  assert.equal(fc({ lead_name: "Data Fair" }).leadName, "Data Fair");
  assert.equal(fc({}, "Forecast for Title Fair").leadName, "Title Fair");
  assert.equal(fc({}, "Other").leadName, "Other");
  assert.equal(fc({ lead_id: "L1" }).leadId, "L1");
  assert.equal(fc({ lead_id: 5 }).leadId, null);
  assert.equal(fc(null).id, "f1");
});

test("toDraft: text passes through unchanged, including <script> and newlines", () => {
  const text = "Dear <script>alert(1)</script>,\n\n**bold** line\r\n  indented";
  assert.equal(dr({ text }).text, text);
  assert.equal(dr({ text: 5 }).text, "");
  assert.equal(dr({}).text, "");
});

test("toDraft: numbersUsed sorted by field, non-string values dropped", () => {
  const d = dr({ numbers_used: { "price.latte": "$4.50", "lead.start_date": "2027-05-01", "price.cold brew": "$5.00", bad: 5, worse: null } });
  assert.deepEqual(d.numbersUsed.map((n) => n.field), ["lead.start_date", "price.cold brew", "price.latte"]);
  assert.deepEqual(d.numbersUsed.map((n) => n.value), ["2027-05-01", "$5.00", "$4.50"]);
  assert.deepEqual(dr({ numbers_used: ["x"] }).numbersUsed, []);
});

test("draftNumberSource: price, lead and unknown fields", () => {
  assert.equal(draftNumberSource("price.latte"), "price plan: proposed price for latte");
  assert.equal(draftNumberSource("price.cold brew"), "price plan: proposed price for cold brew");
  assert.equal(draftNumberSource("lead.start_date"), "lead: start date");
  assert.equal(draftNumberSource("mystery"), "mystery");
  assert.equal(draftNumberSource("constructor"), "constructor"); // not an inherited object key
  const d = dr({ numbers_used: { "price.latte": "$4.50", "lead.start_date": "x", odd: "y" } });
  assert.equal(d.numbersUsed.find((n) => n.field === "odd")?.from, "odd");
});

test("toDraft: non-string inputs become null; strings are kept", () => {
  const d = dr({ inputs: { lead_id: 1, price_plan_id: null, forecast_id: {}, profile_version: 2 } });
  assert.deepEqual(d.inputs, { leadId: null, pricePlanId: null, forecastId: null, profileVersion: null });
  const e = dr({ inputs: { lead_id: "L", price_plan_id: "P", forecast_id: "F", profile_version: "demo-1" } });
  assert.deepEqual(e.inputs, { leadId: "L", pricePlanId: "P", forecastId: "F", profileVersion: "demo-1" });
  assert.deepEqual(dr({}).inputs, { leadId: null, pricePlanId: null, forecastId: null, profileVersion: null });
});

test("toDraft: missing keeps string entries; [] when absent or not an array", () => {
  assert.deepEqual(dr({ missing: ["prices", "forecast"] }).missing, ["prices", "forecast"]);
  assert.deepEqual(dr({ missing: ["prices", 1, null, {}, "forecast", false] }).missing, ["prices", "forecast"]);
  assert.deepEqual(dr({ missing: [] }).missing, []);
  assert.deepEqual(dr({}).missing, []);
  assert.deepEqual(dr({ missing: "prices" }).missing, []);
  assert.deepEqual(dr({ missing: { 0: "prices" } }).missing, []);
  assert.deepEqual(dr({ missing: null }).missing, []);
  assert.deepEqual(dr(null).missing, []);
});

test("toDraft: paragraphFrom is model, template or null", () => {
  assert.equal(dr({ paragraph_from: "model" }).paragraphFrom, "model");
  assert.equal(dr({ paragraph_from: "template" }).paragraphFrom, "template");
  assert.equal(dr({ paragraph_from: "other" }).paragraphFrom, null);
  assert.equal(dr({}).paragraphFrom, null);
});

test("toDraft: 'Application for ' is stripped from the title; kind defaults to application", () => {
  assert.equal(dr({}, "Application for Title Fair").leadName, "Title Fair");
  assert.equal(dr({}, "Plain").leadName, "Plain");
  assert.equal(dr({}).kind, "application");
  assert.equal(dr({ kind: "quote" }).kind, "quote");
});

test("toDraft: a forecast-looking field in data never appears in the output", () => {
  const d = dr({
    text: "Hello",
    cups_by_drink: { latte: 777 },
    total_cups: 777,
    forecast: { total_cups: 777 },
    numbers_used: { "price.latte": "$4.50" },
  });
  assert.equal(JSON.stringify(d).includes("777"), false);
  assert.equal("cupsByDrink" in d, false);
});

test("toAgentTask: forecaster and drafter keep their names and labels; unknown becomes menu", () => {
  const f = toAgentTask({ id: "t1", agent: "forecaster", status: "done", started_at: "2026-01-01T00:00:00Z", finished_at: "2026-01-01T00:00:05Z" });
  assert.equal(f.agent, "forecaster");
  assert.equal(f.label, "Forecaster");
  const d = toAgentTask({ id: "t2", agent: "drafter", status: "running", started_at: null });
  assert.equal(d.agent, "drafter");
  assert.equal(d.label, "Drafter");
  assert.equal(d.finishedAt, null);
  const u = toAgentTask({ id: "t3", agent: "nobody", status: "queued" });
  assert.equal(u.agent, "menu");
  assert.equal(u.label, "Menu agent");
});
