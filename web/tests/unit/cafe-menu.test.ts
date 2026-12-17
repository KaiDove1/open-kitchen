import test from "node:test";
import assert from "node:assert/strict";
import { CAFE_ROLES } from "../../lib/contracts/cafe.ts";
import {
  CAFE_ACTION_TEXT,
  CAFE_CHARACTER_ACTIONS,
  CAFE_SCOUT_DEFAULT_REGION,
  CAFE_SEND_DEFAULT_CHOICE,
  cafeBudgetText,
  cafeCharacterActions,
  cafeDefaultSendDraft,
  cafeFocusMaxChars,
  cafeSendBody,
  cafeSendProblems,
  cafeSendRequestText,
  type CafeSendDraft,
} from "../../lib/contracts/cafeMenu.ts";
import { OPS_LIMITS, SCOUT_REGIONS, scoutRegionsNamed } from "../../lib/contracts/ops.ts";

const IDLE = { busy: false, remainingUsd: 10 };
const demo = { isDemo: true, confirmSpend: false };
const real = (confirmSpend: boolean) => ({ isDemo: false, confirmSpend });
const full = (request: string): CafeSendDraft => ({ kind: "full", request });
const region = (r: keyof typeof SCOUT_REGIONS, focus = ""): CafeSendDraft => ({ kind: "region", region: r, focus });

test("cafeCharacterActions: three unique, labelled ids for every role, details and configure always enabled", () => {
  for (const role of CAFE_ROLES) {
    for (const canSend of [true, false]) {
      const actions = cafeCharacterActions(role, canSend);
      assert.deepEqual(actions.map((a) => a.id), [...CAFE_CHARACTER_ACTIONS]);
      assert.equal(new Set(actions.map((a) => a.id)).size, 3);
      for (const a of actions) assert.ok(a.label.trim().length > 0, `${role} ${a.id}`);
      assert.equal(actions[0].disabledReason, null);
      assert.equal(actions[2].disabledReason, null);
    }
  }
});

test("cafeCharacterActions: manager and scouts can send, the other roles say why not, demo says read only", () => {
  const sender = new Set(["manager", "scout_1", "scout_2", "scout_3"]);
  for (const role of CAFE_ROLES) {
    const on = cafeCharacterActions(role, true)[1];
    const off = cafeCharacterActions(role, false)[1];
    assert.equal(on.disabledReason, sender.has(role) ? null : CAFE_ACTION_TEXT.needsEarlierAgents, role);
    assert.equal(off.disabledReason, CAFE_ACTION_TEXT.demoReadOnly, role);
  }
  assert.equal(cafeCharacterActions("manager", true)[1].label, "Start a full mission");
  assert.equal(cafeCharacterActions("scout_1", true)[1].label, "Start a mission focused on Charlottesville");
  assert.equal(cafeCharacterActions("scout_2", true)[1].label, "Start a mission focused on Richmond");
  assert.equal(cafeCharacterActions("scout_3", true)[1].label, "Start a mission focused on DC and Northern Virginia");
});

test("default drafts: manager full, scouts their region, nobody else", () => {
  assert.deepEqual(cafeDefaultSendDraft("manager"), { kind: "full", request: "" });
  for (const role of ["scout_1", "scout_2", "scout_3"] as const) {
    assert.deepEqual(cafeDefaultSendDraft(role), { kind: "region", region: CAFE_SCOUT_DEFAULT_REGION[role], focus: "" });
  }
  for (const role of CAFE_ROLES.filter((r) => r !== "manager" && !r.startsWith("scout"))) assert.equal(cafeDefaultSendDraft(role), null);
});

test("cafeSendRequestText: trims a full request, joins region and focus, region alone without a focus", () => {
  assert.equal(cafeSendRequestText(full("  find markets  ")), "find markets");
  assert.equal(cafeSendRequestText(region("richmond")), "Richmond");
  assert.equal(cafeSendRequestText(region("richmond", "  food trucks ")), "Richmond, food trucks");
  assert.equal(cafeSendRequestText(region("richmond", "   ")), "Richmond");
});

test("cafeSendProblems: a good full request and a good region draft have none", () => {
  assert.deepEqual(cafeSendProblems(full("find markets"), demo, IDLE), []);
  assert.deepEqual(cafeSendProblems(region("cville"), demo, IDLE), []);
  assert.deepEqual(cafeSendProblems(region("cville", "farmers markets"), demo, IDLE), []);
  assert.deepEqual(cafeSendProblems(region("richmond", "richmond markets"), demo, IDLE), []);
});

test("cafeSendProblems: loading, too short, too long", () => {
  assert.deepEqual(cafeSendProblems(full("find markets"), demo, null), ["loading"]);
  assert.ok(cafeSendProblems(full(""), demo, IDLE).includes("too_short"));
  assert.ok(cafeSendProblems(full("ab"), demo, IDLE).includes("too_short"));
  assert.ok(!cafeSendProblems(full("abc"), demo, IDLE).includes("too_short"));
  assert.ok(cafeSendProblems(full("x".repeat(OPS_LIMITS.requestMaxChars + 1)), demo, IDLE).includes("too_long"));
  assert.ok(!cafeSendProblems(full("x".repeat(OPS_LIMITS.requestMaxChars)), demo, IDLE).includes("too_long"));
  assert.ok(cafeSendProblems(region("cville", "x".repeat(200)), demo, IDLE).includes("too_long"));
});

test("cafeSendProblems: a focus that names another region is refused, the same region is not", () => {
  assert.ok(cafeSendProblems(region("cville", "and also Richmond"), demo, IDLE).includes("other_region"));
  assert.ok(cafeSendProblems(region("richmond", "near Arlington"), demo, IDLE).includes("other_region"));
  assert.ok(!cafeSendProblems(region("dc_nova", "Arlington"), demo, IDLE).includes("other_region"));
  assert.ok(!cafeSendProblems(full("Richmond and Arlington"), demo, IDLE).includes("other_region"));
});

test("cafeSendProblems: busy applies to every run; no budget and confirm needed only to a real run", () => {
  const busy = { busy: true, remainingUsd: 10 };
  assert.deepEqual(cafeSendProblems(full("find markets"), demo, busy), ["busy"]);
  assert.deepEqual(cafeSendProblems(full("find markets"), real(true), busy), ["busy"]);
  const empty = { busy: false, remainingUsd: 0 };
  assert.deepEqual(cafeSendProblems(full("find markets"), demo, empty), []);
  assert.deepEqual(cafeSendProblems(full("find markets"), real(true), empty), ["no_budget"]);
  assert.deepEqual(cafeSendProblems(full("find markets"), real(false), IDLE), ["confirm_needed"]);
  assert.deepEqual(cafeSendProblems(full("find markets"), real(true), IDLE), []);
  assert.deepEqual(cafeSendProblems(full("find markets"), demo, IDLE), []);
  assert.deepEqual(cafeSendProblems(full("find markets"), real(false), null), ["loading", "confirm_needed"]);
});

test("cafeSendBody always says startedFrom cafe and confirmSpend is false on a demo run", () => {
  assert.deepEqual(cafeSendBody(full("  find markets "), CAFE_SEND_DEFAULT_CHOICE), {
    request: "find markets",
    isDemo: true,
    confirmSpend: false,
    startedFrom: "cafe",
  });
  assert.equal(cafeSendBody(full("find markets"), { isDemo: true, confirmSpend: true }).confirmSpend, false);
  const realBody = cafeSendBody(region("richmond", "markets"), real(true));
  assert.deepEqual(realBody, { request: "Richmond, markets", isDemo: false, confirmSpend: true, startedFrom: "cafe" });
});

test("focus room and budget text", () => {
  for (const r of Object.keys(SCOUT_REGIONS) as (keyof typeof SCOUT_REGIONS)[]) {
    const max = cafeFocusMaxChars(r);
    assert.equal(cafeSendRequestText(region(r, "x".repeat(max))).length, OPS_LIMITS.requestMaxChars);
  }
  assert.equal(cafeBudgetText(7.5), "$7.50 left of $10.00");
  assert.equal(cafeBudgetText(-2), "$0.00 left of $10.00");
});

test("scoutRegionsNamed finds whole words only", () => {
  assert.deepEqual(scoutRegionsNamed("Richmond"), ["richmond"]);
  assert.deepEqual(scoutRegionsNamed("rva and cville"), ["cville", "richmond"]);
  assert.deepEqual(scoutRegionsNamed("Northern Virginia"), ["dc_nova"]);
  assert.deepEqual(scoutRegionsNamed("adcock"), []);
  assert.deepEqual(scoutRegionsNamed("farmers markets"), []);
});
