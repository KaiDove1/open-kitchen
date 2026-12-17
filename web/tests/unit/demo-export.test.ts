import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_BUNDLE } from "../../lib/demo/demoBundle.ts";
import { DEMO_BUNDLE_KEYS, DEMO_EXPORT_REFUSALS, isDemoModeOn } from "../../lib/contracts/demo.ts";
import { demoExportProblems, rebuildDemoBundle } from "../../lib/demo/exportDemo.ts";
import type { ReplayBundle } from "../../lib/contracts/replay.ts";

// Step 13 (D-042): each export guard alone, and the rebuild's allow-list and type checks. Made-up data only.
const clone = (): ReplayBundle => structuredClone(DEMO_BUNDLE);
const withMission = (patch: Partial<ReplayBundle["mission"]>): ReplayBundle => {
  const b = clone();
  Object.assign(b.mission, patch);
  return b;
};

test("guards: the committed demo bundle passes, with DEMO_MODE true, unset or any case", () => {
  assert.deepEqual(demoExportProblems(DEMO_BUNDLE, "true"), []);
  assert.deepEqual(demoExportProblems(DEMO_BUNDLE, undefined), []);
  assert.deepEqual(demoExportProblems(DEMO_BUNDLE, " TRUE "), []);
});

test("guards: isDemo false refuses with exactly its own message", () => {
  assert.deepEqual(demoExportProblems(withMission({ isDemo: false }), "true"), [DEMO_EXPORT_REFUSALS.notDemo]);
});

test("guards: a title without the Demo: prefix refuses with exactly its own message", () => {
  assert.deepEqual(demoExportProblems(withMission({ title: "Scout: spring events" }), "true"), [DEMO_EXPORT_REFUSALS.noPrefix]);
  assert.deepEqual(demoExportProblems(withMission({ title: "demo: lower case" }), "true"), [DEMO_EXPORT_REFUSALS.noPrefix]);
  assert.deepEqual(demoExportProblems(withMission({ title: " Demo: leading space" }), "true"), [DEMO_EXPORT_REFUSALS.noPrefix]);
});

test("guards: a cost other than exactly 0 refuses with exactly its own message", () => {
  assert.deepEqual(demoExportProblems(withMission({ costUsd: 0.01 }), "true"), [DEMO_EXPORT_REFUSALS.notFree]);
  assert.deepEqual(demoExportProblems(withMission({ costUsd: 1e-9 }), "true"), [DEMO_EXPORT_REFUSALS.notFree]);
  assert.deepEqual(demoExportProblems(withMission({ costUsd: -0.01 }), "true"), [DEMO_EXPORT_REFUSALS.notFree]);
});

test('guards: DEMO_MODE " False " (trimmed, any case) refuses with exactly its own message', () => {
  assert.deepEqual(demoExportProblems(DEMO_BUNDLE, " False "), [DEMO_EXPORT_REFUSALS.demoModeOff]);
  assert.deepEqual(demoExportProblems(DEMO_BUNDLE, "false"), [DEMO_EXPORT_REFUSALS.demoModeOff]);
  assert.equal(isDemoModeOn("0"), true); // only the word false turns it off, as in Python
  assert.equal(isDemoModeOn(""), true);
});

test("guards: statuses that have not ended refuse with exactly their own message; done and waiting_approval pass", () => {
  for (const status of ["running", "queued", "failed", "cancelled"] as const) {
    assert.deepEqual(demoExportProblems(withMission({ status }), "true"), [DEMO_EXPORT_REFUSALS.notEnded], status);
  }
  for (const status of ["done", "waiting_approval"] as const) {
    assert.deepEqual(demoExportProblems(withMission({ status }), "true"), [], status);
  }
});

test("guards: several failures give every message, in the contract's order", () => {
  const b = withMission({ isDemo: false, title: "x", costUsd: 2, status: "running" });
  assert.deepEqual(demoExportProblems(b, "false"), Object.values(DEMO_EXPORT_REFUSALS));
});

// ---- rebuild: allow-list and types ------------------------------------------------------------------------------

test("rebuild: unknown keys at every level are dropped", () => {
  const raw = JSON.parse(JSON.stringify(DEMO_BUNDLE));
  raw.payload = { secret: 1 };
  raw.mission.prompt = "private prompt";
  raw.mission.payload = {};
  raw.events[0].payload = { x: 1 };
  raw.events[0].prompt = "p";
  raw.events[0].costUsd = 0.5;
  raw.pins[0].data = { x: 1 };
  raw.pins[0].sources = ["http://x"];
  const out = rebuildDemoBundle(raw);
  assert.deepEqual(out, DEMO_BUNDLE);
  assert.deepEqual(Object.keys(out), [...DEMO_BUNDLE_KEYS.bundle]);
  assert.deepEqual(Object.keys(out.mission), [...DEMO_BUNDLE_KEYS.mission]);
  assert.deepEqual(Object.keys(out.events[0]), [...DEMO_BUNDLE_KEYS.event]);
  assert.deepEqual(Object.keys(out.pins[0]), [...DEMO_BUNDLE_KEYS.pin]);
  assert.ok(!JSON.stringify(out).includes("private prompt"));
});

test("rebuild: absent handoff keys become null, and an unknown handoff name becomes null", () => {
  const raw = JSON.parse(JSON.stringify(DEMO_BUNDLE));
  delete raw.events[0].handoffFrom;
  raw.events[0].handoffTo = "not-an-agent";
  const e = rebuildDemoBundle(raw).events[0];
  assert.equal(e.handoffFrom, null);
  assert.equal(e.handoffTo, null);
});

test("rebuild: wrong types throw", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the test edits a raw JSON copy on purpose
  const bad = (edit: (raw: Record<string, any>) => void, why: string) => {
    const raw = JSON.parse(JSON.stringify(DEMO_BUNDLE));
    edit(raw);
    assert.throws(() => rebuildDemoBundle(raw), /Bad demo bundle/, why);
  };
  bad((r) => (r.events[0].id = 14151), "numeric event id");
  bad((r) => (r.mission.status = "paused"), "unknown status");
  bad((r) => (r.events[0].type = "secret_type"), "unknown event type");
  bad((r) => (r.mission.isDemo = "true"), "string isDemo");
  bad((r) => (r.mission.costUsd = "0"), "string cost");
  bad((r) => (r.mission.costUsd = NaN), "NaN cost");
  bad((r) => (r.truncated = "no"), "string truncated");
  bad((r) => (r.totalEvents = 1.5), "fractional totalEvents");
  bad((r) => (r.events = {}), "events not an array");
  bad((r) => (r.pins = null), "pins not an array");
  bad((r) => (r.pins[0].region = "Atlantis"), "unknown region");
  bad((r) => (r.pins[0].city = 5), "numeric city");
  bad((r) => (r.mission = null), "no mission");
  bad((r) => (r.events[0] = "x"), "event not an object");
});

test("rebuild: non-object input throws", () => {
  for (const v of [null, 5, "x", [], undefined]) assert.throws(() => rebuildDemoBundle(v), /Bad demo bundle/);
});
