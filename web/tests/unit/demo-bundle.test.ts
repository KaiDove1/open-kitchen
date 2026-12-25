import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { dirname, join } from "node:path";
import { DEMO_BUNDLE } from "../../lib/demo/demoBundle.ts";
import { DEMO_BUNDLE_KEYS, DEMO_ENDED_STATUSES, DEMO_TEST_IDS, DEMO_TEXT, DEMO_TITLE_PREFIX, demoOwnerDecided, demoStatusNote } from "../../lib/contracts/demo.ts";
import { rebuildDemoBundle } from "../../lib/demo/exportDemo.ts";

// Step 13 (D-042): the committed demo bundle is public, so it is checked against the same allow-list the export uses.
const sorted = (keys: readonly string[]) => [...keys].sort();
const keysOf = (o: object) => sorted(Object.keys(o));

test("bundle: keys at every level equal the allow-list exactly", () => {
  assert.deepEqual(keysOf(DEMO_BUNDLE), sorted(DEMO_BUNDLE_KEYS.bundle));
  assert.deepEqual(keysOf(DEMO_BUNDLE.mission), sorted(DEMO_BUNDLE_KEYS.mission));
  assert.ok(DEMO_BUNDLE.events.length > 0);
  DEMO_BUNDLE.events.forEach((e, i) => assert.deepEqual(keysOf(e), sorted(DEMO_BUNDLE_KEYS.event), `event ${i}`));
  assert.ok(DEMO_BUNDLE.pins.length > 0);
  DEMO_BUNDLE.pins.forEach((p, i) => assert.deepEqual(keysOf(p), sorted(DEMO_BUNDLE_KEYS.pin), `pin ${i}`));
});

test("bundle: the mission is a free, ended demo mission", () => {
  const m = DEMO_BUNDLE.mission;
  assert.equal(m.isDemo, true);
  assert.ok(m.title.startsWith(DEMO_TITLE_PREFIX));
  assert.equal(m.title.slice(0, 5), "Demo:");
  assert.equal(m.costUsd, 0);
  assert.ok(DEMO_ENDED_STATUSES.includes(m.status));
});

test("bundle: 214 events, 7 pins, not truncated, done, owner decided", () => {
  assert.equal(DEMO_BUNDLE.events.length, 214);
  assert.equal(DEMO_BUNDLE.pins.length, 7);
  assert.equal(DEMO_BUNDLE.totalEvents, DEMO_BUNDLE.events.length);
  assert.equal(DEMO_BUNDLE.truncated, false);
  assert.equal(DEMO_BUNDLE.mission.status, "done");
  assert.equal(demoOwnerDecided(DEMO_BUNDLE.events), true);
});

test("bundle: the checker fails the draft's paragraph, the drafter revises, the checker passes the revision, then the approval is requested", () => {
  const events = DEMO_BUNDLE.events;
  const at = (agent: string, type: string, text: string) => events.findIndex((e) => e.agent === agent && e.type === type && e.summary.startsWith(text));
  const failed = at("checker", "finding", "Check of attempt 1 found a problem in the paragraph: back to the drafter");
  const sentBack = events.findIndex((e) => e.type === "handoff" && e.handoffFrom === "checker" && e.handoffTo === "drafter");
  const revised = at("drafter", "task_started", "Drafter is writing the application again (attempt 2)");
  const revisedDone = events.findIndex((e, i) => i > revised && e.agent === "drafter" && e.type === "task_finished");
  const handedBack = events.findIndex((e) => e.type === "handoff" && e.handoffFrom === "drafter" && e.handoffTo === "checker" && e.summary.includes("attempt 2"));
  const passed = at("checker", "finding", "Check of attempt 2 passed");
  const requested = events.findIndex((e) => e.type === "approval_requested");
  const finished = events.findIndex((e) => e.type === "mission_finished");
  const order = [failed, sentBack, revised, revisedDone, handedBack, passed, requested, finished];
  order.forEach((n) => assert.ok(n >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.equal(new Set(order).size, order.length);
  assert.equal(events.filter((e) => e.agent === "checker" && e.type === "finding" && e.summary.includes("passed")).length, 1);
  assert.equal(events.filter((e) => e.agent === "drafter" && e.type === "task_started").length, 2);
  const ids = events.map((e) => BigInt(e.id));
  ids.forEach((id, i) => i > 0 && assert.ok(id > ids[i - 1]));
  const times = events.map((e) => Date.parse(e.createdAt));
  times.forEach((t, i) => i > 0 && assert.ok(t >= times[i - 1]));
});

test("bundle: the manager's telegram call and result come after mission_finished and before the owner's approval", () => {
  const events = DEMO_BUNDLE.events;
  const telegram = events.filter((e) => e.tool === "telegram");
  assert.deepEqual(telegram.map((e) => [e.agent, e.type]), [["manager", "tool_call"], ["manager", "tool_result"]]);
  const order = [
    events.findIndex((e) => e.type === "mission_finished"),
    events.indexOf(telegram[0]),
    events.indexOf(telegram[1]),
    events.findIndex((e) => e.agent === "owner" && e.type === "approval_decided"),
  ];
  order.forEach((n) => assert.ok(n >= 0));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test("demoStatusNote: waiting, done with the owner event, done without it", () => {
  const owner = { agent: "owner", type: "approval_decided" } as const;
  const other = { agent: "checker", type: "task_finished" } as const;
  assert.deepEqual(demoStatusNote({ mission: { status: "waiting_approval" as const }, events: [other] }), {
    text: DEMO_TEXT.waitingForOwner,
    testId: DEMO_TEST_IDS.waitingForOwner,
  });
  assert.deepEqual(demoStatusNote({ mission: { status: "done" as const }, events: [other, owner] }), {
    text: DEMO_TEXT.ownerApproved,
    testId: DEMO_TEST_IDS.ownerApproved,
  });
  assert.equal(demoStatusNote({ mission: { status: "done" as const }, events: [other] }), null);
  assert.deepEqual(demoStatusNote(DEMO_BUNDLE)?.testId, DEMO_TEST_IDS.ownerApproved);
});

test("DEMO_TEXT.realMissionCost: its figures appear in docs/RESULTS.md", () => {
  const results = readFileSync(join(process.cwd(), "..", "docs", "RESULTS.md"), "utf8");
  for (const figure of ["$0.102", "$0.037", "$0.32", "n = 15"]) assert.ok(results.includes(figure), `RESULTS.md lacks ${figure}`);
  for (const figure of ["$0.102", "$0.037", "$0.32", "15 missions"]) assert.ok(DEMO_TEXT.realMissionCost.includes(figure), `DEMO_TEXT lacks ${figure}`);
});

test("bundle: rebuilding it with the export's rebuild gives the same bundle", () => {
  assert.deepEqual(rebuildDemoBundle(DEMO_BUNDLE), DEMO_BUNDLE);
  // key order is part of what the script writes
  assert.equal(JSON.stringify(rebuildDemoBundle(DEMO_BUNDLE)), JSON.stringify(DEMO_BUNDLE));
});

// ---- business-name check (never prints the name or the pattern) -------------------------------------------------

// Same conversion as name_pattern() in agents/cafe_agents/checker.py.
function namePattern(grep: string): RegExp {
  for (const [posix, js] of [["[:space:]", "\\s"], ["[:alpha:]", "a-zA-Z"], ["[:digit:]", "\\d"], ["[:punct:]", "\\W"]]) {
    grep = grep.split(posix).join(js);
  }
  return new RegExp(grep, "i");
}
function privatePattern(): string | undefined {
  if (process.env.PRIVATE_NAME_PATTERN) return process.env.PRIVATE_NAME_PATTERN;
  const envFile = join(process.cwd(), "..", ".env");
  if (!existsSync(envFile)) return undefined;
  return parseEnv(readFileSync(envFile, "utf8")).PRIVATE_NAME_PATTERN || undefined;
}

test("bundle: no business name in the bundle file or the demo texts", () => {
  const raw = privatePattern();
  // A missing pattern is a failure, never a skip: the check must not silently pass.
  assert.ok(raw, "PRIVATE_NAME_PATTERN is not set (process.env or the repo-root .env): the business-name check cannot run");
  let re: RegExp;
  try {
    re = namePattern(raw);
  } catch {
    assert.fail("PRIVATE_NAME_PATTERN could not be turned into a JavaScript regular expression");
  }
  for (const file of ["lib/demo/demoBundle.ts", "lib/contracts/demo.ts", "app/demo/page.tsx", "app/demo/DemoView.tsx"]) {
    const text = readFileSync(join(process.cwd(), file), "utf8");
    assert.ok(!re.test(text), `${file} matches the private business-name pattern`);
  }
  // the matcher must be able to match at all (it is not an empty or broken pattern)
  assert.ok(re.source.length > 0);
});

// ---- the public page imports nothing server-side --------------------------------------------------------------

const FORBIDDEN = [/(^|\/)lib\/server(\/|$)/, /^pg$/, /^pg\//, /^server-only$/, /(^|\/)app\/ops(\/|$)/, /^(\.\.?\/)+ops(\/|$)/];
const web = process.cwd();

function specifiersOf(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*|import\s+|require\s*\(\s*)["']([^"']+)["']/g)) out.push(m[1]);
  return out;
}
function resolveLocal(spec: string, from: string): string | null {
  const base = spec.startsWith("@/") ? join(web, spec.slice(2)) : spec.startsWith(".") ? join(dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(c) && /\.(ts|tsx)$/.test(c)) return c;
  }
  return null;
}
// Walks the import tree from the entry files; returns every forbidden specifier found and every file visited.
function walk(entries: string[]): { bad: string[]; fetches: string[]; seen: Set<string> } {
  const seen = new Set<string>();
  const bad: string[] = [];
  const fetches: string[] = [];
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    if (/\bfetch\s*\(/.test(text)) fetches.push(file.slice(web.length + 1));
    for (const spec of specifiersOf(text)) {
      if (FORBIDDEN.some((f) => f.test(spec))) bad.push(`${file.slice(web.length + 1)} imports ${spec}`);
      const next = resolveLocal(spec, file);
      if (next) queue.push(next);
    }
  }
  return { bad, fetches, seen };
}

test("static: /demo and ReplayPlayer import nothing from lib/server, pg, server-only or app/ops", () => {
  const entries = ["app/demo/page.tsx", "app/demo/DemoView.tsx", "components/ReplayPlayer.tsx"].map((f) => join(web, f));
  const { bad, seen } = walk(entries);
  assert.deepEqual(bad, []);
  assert.ok(seen.size > 10, "the walk should reach the whole player tree");
});

test("static: the demo tree has no fetch call; the three entry files name no /api path", () => {
  const entries = ["app/demo/page.tsx", "app/demo/DemoView.tsx", "components/ReplayPlayer.tsx"].map((f) => join(web, f));
  assert.deepEqual(walk(entries).fetches, []);
  // (lib/contracts/replay.ts holds the ops route's path string for the ops page, so only the entry files are checked)
  for (const f of entries) assert.ok(!/\/api\//.test(readFileSync(f, "utf8")), `${f.slice(web.length + 1)} names an /api path`);
});

test("static: the walker flags a forbidden import (self-check)", () => {
  assert.ok(FORBIDDEN.some((f) => f.test("@/lib/server/ops/queries")));
  assert.ok(FORBIDDEN.some((f) => f.test("server-only")));
  assert.ok(FORBIDDEN.some((f) => f.test("@/app/ops/[id]/replay/ReplayView")));
  assert.ok(!FORBIDDEN.some((f) => f.test("@/lib/replay/timeline")));
});
