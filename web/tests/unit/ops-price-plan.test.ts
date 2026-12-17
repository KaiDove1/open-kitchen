import test from "node:test";
import assert from "node:assert/strict";
import { citedMenuItemIds, toAgentTask, toMenuItem, toPricePlan } from "../../lib/server/ops/rows.ts";
import type { MenuItemView } from "../../lib/contracts/ops.ts";

const plan = (items: unknown) => ({ items });

test("citedMenuItemIds: collects strings across items, ignores junk", () => {
  const s = citedMenuItemIds(plan([
    { citations: { menu_item_ids: ["a", "b", 7, null] } },
    { citations: { menu_item_ids: ["b", "c"] } },
    { citations: {} },
    { citations: { menu_item_ids: "a" } },
    null,
    "x",
  ]));
  assert.deepEqual([...s].sort(), ["a", "b", "c"]);
});

test("citedMenuItemIds: non-object or missing items give an empty set", () => {
  assert.equal(citedMenuItemIds(null).size, 0);
  assert.equal(citedMenuItemIds("x").size, 0);
  assert.equal(citedMenuItemIds({}).size, 0);
  assert.equal(citedMenuItemIds({ items: "nope" }).size, 0);
  assert.equal(citedMenuItemIds([]).size, 0);
});

test("toMenuItem: a normal row", () => {
  const m = toMenuItem({
    id: "m1", title: "Demo Cafe: Latte",
    data: { cafe_name: "Demo Cafe", city: "Testville", drink: "latte", menu_name: "House Latte", size_oz: 12, size_label: "regular", price_usd: 4.5, quotes_checked_on_page: true },
    sources: [{ url: "https://example.com/menu", quote: "Latte 4.50" }, { url: "https://example.com/two", quote: "x" }],
  }, new Set(["m1"]));
  assert.equal(m.cafeName, "Demo Cafe");
  assert.equal(m.drink, "latte");
  assert.equal(m.priceUsd, 4.5);
  assert.equal(m.sizeOz, 12);
  assert.equal(m.citedByPlan, true);
  assert.equal(m.quotesCheckedOnPage, true);
  assert.equal(m.source?.url, "https://example.com/menu"); // first source only
  assert.equal(m.source?.href, "https://example.com/menu");
});

test("toMenuItem: drink not allowed becomes other, 'other' stays other", () => {
  assert.equal(toMenuItem({ id: "1", title: "t", data: { drink: "espresso" } }, new Set()).drink, "other");
  assert.equal(toMenuItem({ id: "1", title: "t", data: { drink: 5 } }, new Set()).drink, "other");
  assert.equal(toMenuItem({ id: "1", title: "t", data: {} }, new Set()).drink, "other");
  assert.equal(toMenuItem({ id: "1", title: "t", data: { drink: "other" } }, new Set()).drink, "other");
  assert.equal(toMenuItem({ id: "1", title: "t", data: { drink: "cold brew" } }, new Set()).drink, "cold brew");
});

test("toMenuItem: non-finite or non-number price becomes null; not cited by default", () => {
  for (const bad of [Infinity, NaN, "4.50", null, undefined]) {
    const m = toMenuItem({ id: "1", title: "t", data: { price_usd: bad, size_oz: bad } }, new Set());
    assert.equal(m.priceUsd, null);
    assert.equal(m.sizeOz, null);
    assert.equal(m.citedByPlan, false);
  }
});

test("toMenuItem: javascript: url has href null but keeps the url text", () => {
  const m = toMenuItem({ id: "1", title: "t", data: {}, sources: [{ url: "javascript:alert(1)", quote: "q" }] }, new Set());
  assert.equal(m.source?.url, "javascript:alert(1)");
  assert.equal(m.source?.href, null);
});

test("toMenuItem: no sources gives null source", () => {
  assert.equal(toMenuItem({ id: "1", title: "t", data: {}, sources: [] }, new Set()).source, null);
  assert.equal(toMenuItem({ id: "1", title: "t", data: {}, sources: "x" }, new Set()).source, null);
});

test("toMenuItem: cafeName falls back to the title before ': '", () => {
  assert.equal(toMenuItem({ id: "1", title: "Fallback Cafe: Iced Tea", data: {} }, new Set()).cafeName, "Fallback Cafe");
  assert.equal(toMenuItem({ id: "1", title: "no separator", data: {} }, new Set()).cafeName, "");
  assert.equal(toMenuItem({ id: "1", title: "A: B", data: { cafe_name: "Named" } }, new Set()).cafeName, "Named");
});

function item(id: string): MenuItemView {
  return toMenuItem({ id, title: `Cafe ${id}: Latte`, data: { drink: "latte", price_usd: 4 } }, new Set());
}

test("toPricePlan: basis invalid becomes null, valid kept", () => {
  const p = toPricePlan({ id: "p", title: "Price plan for Demo Fair", data: { items: [
    { drink: "latte", basis: "guess" }, { drink: "cold brew", basis: "both" }, { drink: "iced tea", basis: "past events" }, { drink: "lemonade", basis: "competitor range" }, { drink: "x" },
  ] } }, new Map());
  assert.deepEqual(p.items.map((i) => i.basis), [null, "both", "past events", "competitor range", null]);
});

test("toPricePlan: flags keep strings only", () => {
  const p = toPricePlan({ id: "p", title: "t", data: { items: [{ drink: "latte", flags: ["a", 1, null, "b", {}] }, { drink: "x", flags: "a" }] } }, new Map());
  assert.deepEqual(p.items[0].flags, ["a", "b"]);
  assert.deepEqual(p.items[1].flags, []);
});

test("toPricePlan: cited order kept, missing ids counted, past ids strings only", () => {
  const map = new Map<string, MenuItemView>([["a", item("a")], ["b", item("b")], ["c", item("c")]]);
  const p = toPricePlan({ id: "p", title: "t", data: { items: [
    { drink: "latte", citations: { menu_item_ids: ["c", "gone1", "a", 5, "gone2", "b"], past_event_ids: ["demo-002", 3, "demo-001"] } },
  ] } }, map);
  const c = p.items[0].citations;
  assert.deepEqual(c.menuItems.map((m) => m.id), ["c", "a", "b"]);
  assert.equal(c.missingMenuItems, 2);
  assert.deepEqual(c.pastEventIds, ["demo-002", "demo-001"]);
});

test("toPricePlan: non-object items skipped, bad numbers null or 0", () => {
  const p = toPricePlan({ id: "p", title: "t", data: { items: [
    null, "x", 3, [], { drink: "latte", current_price: Infinity, proposed_price: "5", change: 0.25, competitor_low: NaN, competitor_items: -1, competitor_cafes: 2, above_cost_floor: "yes" },
  ] } }, new Map());
  assert.equal(p.items.length, 1);
  const i = p.items[0];
  assert.equal(i.currentPrice, null);
  assert.equal(i.proposedPrice, null);
  assert.equal(i.change, 0.25);
  assert.equal(i.competitorLow, null);
  assert.equal(i.competitorItemCount, 0);
  assert.equal(i.competitorCafeCount, 2);
  assert.equal(i.aboveCostFloor, null);
  assert.equal(i.citations.missingMenuItems, 0);
});

test("toPricePlan: lead name from data, or from the title; items missing gives empty list", () => {
  assert.equal(toPricePlan({ id: "p", title: "Price plan for Title Fair", data: {} }, new Map()).leadName, "Title Fair");
  assert.equal(toPricePlan({ id: "p", title: "Other", data: {} }, new Map()).leadName, "Other");
  const p = toPricePlan({ id: "p", title: "t", data: { lead_name: "Data Fair", city: "Testville", items: "bad", skipped: ["x", 1] } }, new Map());
  assert.equal(p.leadName, "Data Fair");
  assert.deepEqual(p.items, []);
  assert.deepEqual(p.skipped, ["x"]);
});

test("toAgentTask: pricer stays pricer, anything else is menu; label from OPS_AGENTS", () => {
  const a = toAgentTask({ id: "t1", agent: "pricer", status: "done", started_at: "2026-01-01T00:00:00Z", finished_at: null });
  assert.equal(a.agent, "pricer");
  assert.equal(a.label, "Pricer");
  assert.equal(a.finishedAt, null);
  const b = toAgentTask({ id: "t2", agent: "whatever", status: "running", started_at: "junk" });
  assert.equal(b.agent, "menu");
  assert.equal(b.label, "Menu agent");
  assert.equal(b.startedAt, null);
});
