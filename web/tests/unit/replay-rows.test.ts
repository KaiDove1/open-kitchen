import test from "node:test";
import assert from "node:assert/strict";
import { toReplayEvent, toReplayPins } from "../../lib/server/ops/rows.ts";

const events = [{ id: "10" }, { id: "11" }, { id: "12" }];
const row = (o: Record<string, unknown>) => ({ id: "f1", title: "Test: lead", city: null, data_region: null, task_region: null, at_event_id: "11", ...o });

test("toReplayPins: city trimmed, empty or non-string becomes null", () => {
  assert.equal(toReplayPins([row({ city: "  Richmond " })], events, null)[0].city, "Richmond");
  assert.equal(toReplayPins([row({ city: "   " })], events, null)[0].city, null);
  assert.equal(toReplayPins([row({ city: "" })], events, null)[0].city, null);
  assert.equal(toReplayPins([row({ city: 42 })], events, null)[0].city, null);
  assert.equal(toReplayPins([row({ city: null })], events, null)[0].city, null);
});

test("toReplayPins: region from the finding wins over the task; invalid values ignored", () => {
  assert.equal(toReplayPins([row({ data_region: "cville", task_region: "richmond" })], events, null)[0].region, "cville");
  assert.equal(toReplayPins([row({ data_region: null, task_region: "richmond" })], events, null)[0].region, "richmond");
  assert.equal(toReplayPins([row({ data_region: "mars", task_region: "dc_nova" })], events, null)[0].region, "dc_nova");
  assert.equal(toReplayPins([row({ data_region: "mars", task_region: "venus" })], events, null)[0].region, null);
  assert.equal(toReplayPins([row({ data_region: "toString" })], events, null)[0].region, null);
  assert.equal(toReplayPins([row({})], events, null)[0].region, null);
});

test("toReplayPins: atEventId falls back to the last event; null when no events", () => {
  assert.equal(toReplayPins([row({ at_event_id: "11" })], events, null)[0].atEventId, "11");
  assert.equal(toReplayPins([row({ at_event_id: null })], events, null)[0].atEventId, "12");
  assert.equal(toReplayPins([row({ at_event_id: undefined })], events, null)[0].atEventId, "12");
  assert.equal(toReplayPins([row({ at_event_id: "999" })], events, null)[0].atEventId, "12"); // past the truncation cap
  assert.equal(toReplayPins([row({ at_event_id: "9" })], events, null)[0].atEventId, "9");
  assert.equal(toReplayPins([row({ at_event_id: "11" })], [], null)[0].atEventId, null);
  // bigserial ids longer than 2^53 compare by length then text
  assert.equal(toReplayPins([row({ at_event_id: "9007199254740993" })], [{ id: "9007199254740992" }], null)[0].atEventId, "9007199254740992");
});

test("toReplayPins: mergedAwayAtEventId only for listed ids and a merge event inside the bundle", () => {
  const rows = [row({ id: "dup" }), row({ id: "kept" })];
  const out = toReplayPins(rows, events, { eventId: "12", duplicateIds: ["dup"] });
  assert.equal(out[0].mergedAwayAtEventId, "12");
  assert.equal(out[1].mergedAwayAtEventId, null);
  // merge event past the truncation cap: never fades
  assert.equal(toReplayPins(rows, events, { eventId: "500", duplicateIds: ["dup"] })[0].mergedAwayAtEventId, null);
  assert.equal(toReplayPins(rows, [], { eventId: "12", duplicateIds: ["dup"] })[0].mergedAwayAtEventId, null);
  assert.equal(toReplayPins(rows, events, null)[0].mergedAwayAtEventId, null);
});

test("toReplayPins: order preserved, title kept as text", () => {
  const out = toReplayPins([row({ id: "b", title: "<b>B</b>" }), row({ id: "a", title: "A" })], events, null);
  assert.deepEqual(out.map((p) => p.findingId), ["b", "a"]);
  assert.equal(out[0].title, "<b>B</b>");
  assert.deepEqual(Object.keys(out[0]).sort(), ["atEventId", "city", "findingId", "mergedAwayAtEventId", "region", "title"]);
});

test("toReplayEvent: no payload, cost or model keys; taskId kept; id is a string", () => {
  const e = toReplayEvent({
    id: 12345,
    agent: "scout",
    type: "tool_call",
    summary: "s",
    created_at: new Date("2026-01-01T00:00:00Z"),
    task_id: "t1",
    payload: { secret: 1 },
    cost_usd: "0.5",
    model: "m",
    tokens_in: 5,
  });
  assert.equal(e.id, "12345");
  assert.equal(typeof e.id, "string");
  assert.equal(e.taskId, "t1");
  assert.equal(e.createdAt, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(Object.keys(e).sort(), ["agent", "createdAt", "handoffFrom", "handoffTo", "id", "summary", "taskId", "tool", "type"]);
  assert.equal(toReplayEvent({ id: "1", agent: "a", type: "error", summary: "s", created_at: new Date(0), task_id: null }).taskId, null);
  assert.equal(toReplayEvent({ id: "1", agent: "a", type: "error", summary: "s", created_at: new Date(0) }).taskId, null);
});

// Step 12 (D-041): handoffFrom / handoffTo are the only two payload values that reach the browser.
const handoffRow = (o: Record<string, unknown>) => ({ id: "1", agent: "manager", type: "handoff", summary: "s", created_at: new Date(0), task_id: null, ...o });

test("toReplayEvent: handoff names that are known agents pass", () => {
  const e = toReplayEvent(handoffRow({ handoff_from: "scout", handoff_to: "manager" }));
  assert.equal(e.handoffFrom, "scout");
  assert.equal(e.handoffTo, "manager");
  const f = toReplayEvent(handoffRow({ handoff_from: "manager", handoff_to: "analyst" }));
  assert.deepEqual([f.handoffFrom, f.handoffTo], ["manager", "analyst"]);
});

test("toReplayEvent: unknown or non-string handoff names become null", () => {
  for (const bad of ["chef", "owner", "", null, undefined, 5, {}, "Scout", " scout", ["scout"], "toString"]) {
    const e = toReplayEvent(handoffRow({ handoff_from: bad, handoff_to: bad }));
    assert.equal(e.handoffFrom, null, `from ${JSON.stringify(bad)}`);
    assert.equal(e.handoffTo, null, `to ${JSON.stringify(bad)}`);
  }
});

test("toReplayEvent: a non-handoff row has both keys, both null", () => {
  const e = toReplayEvent({ id: "1", agent: "scout", type: "tool_call", summary: "s", created_at: new Date(0), task_id: null });
  assert.ok("handoffFrom" in e && "handoffTo" in e);
  assert.equal(e.handoffFrom, null);
  assert.equal(e.handoffTo, null);
});

test("toReplayEvent: one valid end and one invalid end", () => {
  const e = toReplayEvent(handoffRow({ handoff_from: "scout", handoff_to: "chef" }));
  assert.equal(e.handoffFrom, "scout");
  assert.equal(e.handoffTo, null);
  const g = toReplayEvent(handoffRow({ handoff_from: "owner", handoff_to: "analyst" }));
  assert.equal(g.handoffFrom, null);
  assert.equal(g.handoffTo, "analyst");
});

test("toReplayEvent: the payload itself never travels, even for a handoff", () => {
  const e = toReplayEvent(handoffRow({ handoff_from: "scout", handoff_to: "manager", payload: { found: 5, secret: "x" } }));
  assert.deepEqual(Object.keys(e).sort(), ["agent", "createdAt", "handoffFrom", "handoffTo", "id", "summary", "taskId", "tool", "type"]);
});

test("toReplayEvent: an allow-listed tool name passes, anything else becomes null", () => {
  const base = { id: "1", agent: "scout", type: "tool_call", summary: "s", created_at: new Date(0), task_id: null };
  assert.equal(toReplayEvent({ ...base, tool: "web_search" }).tool, "web_search");
  for (const bad of ["square_secret", "", 5, {}, undefined, null]) {
    assert.equal(toReplayEvent({ ...base, tool: bad }).tool, null, JSON.stringify(bad));
  }
});

test("toReplayEvent: non-tool events get tool null", () => {
  const e = toReplayEvent({ id: "1", agent: "scout", type: "error", summary: "s", created_at: new Date(0), task_id: null });
  assert.ok("tool" in e);
  assert.equal(e.tool, null);
});
