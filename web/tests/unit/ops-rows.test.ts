import test from "node:test";
import assert from "node:assert/strict";
import { checkNewMission, isErrorResponse, safeHref, toEventScore, toFinding, toMergeView, toMission, toOpsEvent, toScoutView } from "../../lib/server/ops/rows.ts";

test("toMission: numeric strings, Dates, nulls", () => {
  const m = toMission({
    id: "abc",
    title: "Test: x",
    prompt: "p",
    status: "done",
    is_demo: true,
    created_at: new Date("2026-01-02T03:04:05Z"),
    started_at: "2026-01-02T03:04:06Z",
    finished_at: null,
    cost_usd: "0.01234",
    lead_count: "3",
  });
  assert.equal(m.createdAt, "2026-01-02T03:04:05.000Z");
  assert.equal(m.startedAt, "2026-01-02T03:04:06.000Z");
  assert.equal(m.finishedAt, null);
  assert.equal(m.costUsd, 0.01234);
  assert.equal(m.leadCount, 3);
  assert.equal(m.isDemo, true);
});

test("toMission: junk numbers become 0, non-true is_demo is false", () => {
  const m = toMission({ id: 1, title: "t", prompt: "p", status: "queued", is_demo: "yes", created_at: new Date(0), cost_usd: "abc", lead_count: null });
  assert.equal(m.costUsd, 0);
  assert.equal(m.leadCount, 0);
  assert.equal(m.isDemo, false);
  assert.equal(m.id, "1");
  assert.equal(m.startedAt, null);
});

test("toOpsEvent: bigserial stays a string, cost is a number", () => {
  const e = toOpsEvent({ id: "9007199254740993", agent: "scout", type: "error", summary: "s", cost_usd: "0.00100", created_at: new Date("2026-01-01T00:00:00Z") });
  assert.equal(e.id, "9007199254740993");
  assert.equal(e.costUsd, 0.001);
  assert.equal(e.createdAt, "2026-01-01T00:00:00.000Z");
  assert.equal(e.type, "error");
});

test("toFinding: full row", () => {
  const f = toFinding({
    id: "f1",
    kind: "event_lead",
    title: "Fair",
    score: "0.85",
    data: { city: "Town", start_date: "2026-03-01", event_type: "market", application_url: "https://a.example/x", quotes_checked_on_page: true },
    sources: [{ url: "https://s.example", quote: "q" }, { url: "javascript:alert(1)", quote: "bad" }, { quote: "no url" }],
  });
  assert.equal(f.score, 0.85);
  assert.equal(f.city, "Town");
  assert.equal(f.startDate, "2026-03-01");
  assert.equal(f.eventType, "market");
  assert.equal(f.applicationHref, "https://a.example/x");
  assert.equal(f.quotesCheckedOnPage, true);
  assert.equal(f.sources.length, 2);
  assert.equal(f.sources[0].href, "https://s.example/");
  assert.equal(f.sources[1].href, null);
  assert.equal(f.sources[1].url, "javascript:alert(1)");
});

test("toFinding: missing or wrong-type data fields become null", () => {
  for (const data of [{}, null, [], "x", { city: 5, start_date: false, quotes_checked_on_page: "yes", application_url: 7 }]) {
    const f = toFinding({ id: "f", kind: "k", title: "t", score: null, data, sources: null });
    assert.equal(f.city, null);
    assert.equal(f.startDate, null);
    assert.equal(f.eventType, null);
    assert.equal(f.applicationUrl, null);
    assert.equal(f.applicationHref, null);
    assert.equal(f.quotesCheckedOnPage, null);
    assert.equal(f.score, null);
    assert.deepEqual(f.sources, []);
  }
});

test("safeHref: only http and https", () => {
  assert.equal(safeHref("https://example.com/a"), "https://example.com/a");
  assert.equal(safeHref("http://example.com"), "http://example.com/");
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)", "data:text/html,<b>", "/relative/path", "example.com", "garbage ::", "", "ftp://x.example", "file:///etc/passwd", null, undefined, 5, {}]) {
    assert.equal(safeHref(bad), null, String(bad));
  }
});

const ok = (request: string, isDemo = true, confirmSpend = false) => checkNewMission({ request, isDemo, confirmSpend });

test("checkNewMission: length edges", () => {
  assert.equal(isErrorResponse(ok("ab")), true);
  assert.equal(isErrorResponse(ok("abc")), false);
  assert.equal(isErrorResponse(ok("a".repeat(120))), false);
  assert.equal(isErrorResponse(ok("a".repeat(121))), true);
  assert.equal(isErrorResponse(ok("   ")), true);
  assert.equal(isErrorResponse(ok("  ab  ")), true); // trimmed first
  const r = ok("  abc  ");
  assert.ok(!isErrorResponse(r));
  assert.equal(r.request, "abc");
});

test("checkNewMission: real run needs confirmSpend", () => {
  const r = ok("Town, May", false, false);
  assert.ok(isErrorResponse(r));
  assert.equal(r.error, "confirm_needed");
  assert.ok(!isErrorResponse(ok("Town, May", false, true)));
});

test("checkNewMission: bad shapes", () => {
  for (const body of [null, undefined, [], "x", 5, {}, { request: 5, isDemo: true, confirmSpend: false }, { request: "abc", isDemo: "true", confirmSpend: false }, { request: "abc", isDemo: true, confirmSpend: 0 }, { request: "abc", isDemo: true }, { request: "abc", isDemo: true, confirmSpend: false, extra: 1 }]) {
    const r = checkNewMission(body);
    assert.ok(isErrorResponse(r), JSON.stringify(body));
    assert.equal(r.error, "invalid");
  }
});

test("checkNewMission: startedFrom", () => {
  const base = { request: "abc", isDemo: true, confirmSpend: false };
  const none = checkNewMission(base);
  assert.ok(!isErrorResponse(none));
  assert.equal(none.startedFrom, undefined);
  for (const value of ["form", "cafe"] as const) {
    const r = checkNewMission({ ...base, startedFrom: value });
    assert.ok(!isErrorResponse(r));
    assert.equal(r.startedFrom, value);
  }
  for (const value of ["door", "", null, 5, "CAFE"]) {
    const r = checkNewMission({ ...base, startedFrom: value });
    assert.ok(isErrorResponse(r), String(value));
    assert.equal(r.error, "invalid");
    assert.match(r.message, /startedFrom/);
  }
});

test("toEventScore: normal row", () => {
  const v = toEventScore({
    id: "s1",
    title: "Fair",
    score: "75",
    data: { lead_id: "L1", score: 75, predicted_profit_band: "mid", reasons: ["a", "b"], risks: ["c"] },
  });
  assert.deepEqual(v, { id: "s1", leadId: "L1", title: "Fair", score: 75, band: "mid", reasons: ["a", "b"], risks: ["c"] });
});

test("toEventScore: null score column falls back to data.score", () => {
  assert.equal(toEventScore({ id: "s", title: "t", score: null, data: { lead_id: "L", score: 61.5 } }).score, 61.5);
  assert.equal(toEventScore({ id: "s", title: "t", score: null, data: { lead_id: "L", score: "61" } }).score, null); // not a number
  assert.equal(toEventScore({ id: "s", title: "t", score: null, data: { lead_id: "L" } }).score, null);
  assert.equal(toEventScore({ id: "s", title: "t", score: "abc", data: { score: 5 } }).score, 5);
});

test("toEventScore: unknown band becomes null, the three known bands pass", () => {
  for (const b of ["low", "mid", "high"]) assert.equal(toEventScore({ id: "s", title: "t", score: 1, data: { predicted_profit_band: b } }).band, b);
  for (const b of ["huge", "HIGH", "", 3, null, undefined, {}]) assert.equal(toEventScore({ id: "s", title: "t", score: 1, data: { predicted_profit_band: b } }).band, null, String(b));
});

test("toEventScore: reasons and risks keep only strings", () => {
  const v = toEventScore({ id: "s", title: "t", score: 1, data: { reasons: ["ok", 5, null, { a: 1 }, "<b>x</b>"], risks: "not a list" } });
  assert.deepEqual(v.reasons, ["ok", "<b>x</b>"]);
  assert.deepEqual(v.risks, []);
});

test("toEventScore: missing lead_id gives null leadId", () => {
  assert.equal(toEventScore({ id: "s", title: "t", score: 1, data: {} }).leadId, null);
  assert.equal(toEventScore({ id: "s", title: "t", score: 1, data: { lead_id: 7 } }).leadId, null);
});

test("toEventScore: data that is not an object never throws", () => {
  for (const data of [null, undefined, [], "x", 5, true]) {
    const v = toEventScore({ id: "s", title: "t", score: null, data });
    assert.equal(v.leadId, null);
    assert.equal(v.score, null);
    assert.equal(v.band, null);
    assert.deepEqual(v.reasons, []);
    assert.deepEqual(v.risks, []);
  }
  assert.equal(toEventScore({ id: 3, data: null }).title, "");
});

// ---- step 6: scouts and the merge ----

const scoutRow = (over: Record<string, unknown> = {}) => ({
  id: "t1",
  input: { region: "richmond", focus: "festivals", request: "SECRET request text" },
  status: "running",
  started_at: new Date("2026-01-01T00:00:00Z"),
  finished_at: null,
  leads_found: "2",
  ...over,
});

test("toScoutView: normal row", () => {
  const s = toScoutView(scoutRow());
  assert.equal(s.taskId, "t1");
  assert.equal(s.region, "richmond");
  assert.equal(s.regionLabel, "Richmond");
  assert.equal(s.focus, "festivals");
  assert.equal(s.status, "running");
  assert.equal(s.startedAt, "2026-01-01T00:00:00.000Z");
  assert.equal(s.finishedAt, null);
  assert.equal(s.leadsFound, 2);
});

test("toScoutView: unknown, missing or non-string region gives All regions", () => {
  for (const region of ["mars", 5, null, undefined, "__proto__", "toString"]) {
    const s = toScoutView(scoutRow({ input: { region } }));
    assert.equal(s.region, null);
    assert.equal(s.regionLabel, "All regions");
  }
  assert.equal(toScoutView(scoutRow({ input: null })).region, null);
  assert.equal(toScoutView(scoutRow({ input: "text" })).regionLabel, "All regions");
});

test("toScoutView: focus is null when missing or not a string", () => {
  assert.equal(toScoutView(scoutRow({ input: { region: "cville" } })).focus, null);
  assert.equal(toScoutView(scoutRow({ input: { region: "cville", focus: 7 } })).focus, null);
  assert.equal(toScoutView(scoutRow({ input: { region: "cville", focus: { a: 1 } } })).focus, null);
});

test("toScoutView: never exposes input.request", () => {
  const s = toScoutView(scoutRow());
  assert.ok(!JSON.stringify(s).includes("SECRET"));
  assert.ok(!("request" in s) && !("input" in s));
});

test("toScoutView: null or bad dates become null, junk lead count becomes 0", () => {
  const s = toScoutView(scoutRow({ started_at: null, finished_at: "not a date", leads_found: "x" }));
  assert.equal(s.startedAt, null);
  assert.equal(s.finishedAt, null);
  assert.equal(s.leadsFound, 0);
  assert.equal(toScoutView(scoutRow({ started_at: undefined })).startedAt, null);
});

test("toMergeView: normal payload, titles looked up, kept counted", () => {
  const titles = new Map([["d1", "Dup title"]]);
  const m = toMergeView({ found: 5, kept: ["a", "b", "c", "d"], duplicates: [{ id: "d1", name: "ignored", duplicate_of: "a", rule: "same name" }] }, titles, 99);
  assert.deepEqual(m, { found: 5, kept: 4, duplicates: [{ id: "d1", title: "Dup title", duplicateOf: "a", rule: "same name" }] });
  assert.ok(!JSON.stringify(m).includes("ignored")); // payload name is never sent
});

test("toMergeView: non-array duplicates and kept give empty results", () => {
  for (const bad of ["x", {}, null, 3, undefined]) {
    const m = toMergeView({ found: 2, kept: bad, duplicates: bad }, new Map(), 2);
    assert.deepEqual(m.duplicates, []);
    assert.equal(m.kept, 0);
  }
  assert.deepEqual(toMergeView(null, new Map(), 4), { found: 4, kept: 0, duplicates: [] });
  assert.deepEqual(toMergeView("junk", new Map(), 1), { found: 1, kept: 0, duplicates: [] });
});

test("toMergeView: entries with null or non-string ids are skipped; missing fields are empty text", () => {
  const m = toMergeView(
    { duplicates: [{ id: null }, { id: 5 }, null, "str", { duplicate_of: "a" }, { id: "x", duplicate_of: 3, rule: null }] },
    new Map(),
    0,
  );
  assert.deepEqual(m.duplicates, [{ id: "x", title: "", duplicateOf: "", rule: "" }]);
});

test("toMergeView: missing title in the map gives empty title", () => {
  const m = toMergeView({ duplicates: [{ id: "gone", duplicate_of: "a", rule: "r" }] }, new Map([["other", "T"]]), 0);
  assert.equal(m.duplicates[0].title, "");
});

test("toMergeView: found falls back to leadCount unless a non-negative integer", () => {
  assert.equal(toMergeView({ found: 7 }, new Map(), 3).found, 7);
  assert.equal(toMergeView({ found: 0 }, new Map(), 3).found, 0);
  for (const bad of [-1, 2.5, "5", null, NaN]) assert.equal(toMergeView({ found: bad }, new Map(), 3).found, 3);
  assert.equal(toMergeView({}, new Map(), 3).found, 3);
});

test("toMergeView: kept ignores non-string entries", () => {
  assert.equal(toMergeView({ kept: ["a", 1, null, "b", {}] }, new Map(), 0).kept, 2);
});
