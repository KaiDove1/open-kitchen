import test from "node:test";
import assert from "node:assert/strict";
import { checkNewMission, isErrorResponse, safeHref, toEventScore, toFinding, toMission, toOpsEvent } from "../../lib/server/ops/rows.ts";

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
