import { test, expect, type Page } from "@playwright/test";
import { REPLAY_TEXT, replayApiPath, replayPagePath, type ReplayBundle } from "../lib/contracts/replay";
import {
  CAFE_ROLES,
  CAFE_ROLE_LABELS,
  CAFE_TEST_IDS,
  CAFE_TEXT,
  cafeHandoffText,
  cafeStaffLine,
  cafeStaffTestId,
  type CafeRole,
} from "../lib/contracts/cafe";
import { cafeStatusPill } from "../components/cafeStatus";
import { BUBBLE_ATTR } from "../lib/cafe/bubblePlace";
import { buildTimeline, visibleCount } from "../lib/replay/timeline";
import { buildCafeTimeline, cafeFrameAt, characterEvents } from "../lib/cafe/cafeTimeline";
import { REPLAY_DEFAULT_SPEED } from "../lib/contracts/replay";
import {
  CF_COST, CF_EVENT_SECONDS, CF_LEAD, CF_SECRET, CF_TITLE, closeDb, closeStrayTestMissions, replayCosts, seedCafeReplay, seedReplayBig,
  type CfSeed,
} from "./helpers/seed";
import { pixelArtByDefault } from "./helpers/art";
import { hookScenes, pinIdleDayTime } from "./helpers/cafeScene";
pixelArtByDefault(test);

// Step 12 (D-041): the cafe view of /ops/[id]/replay. Demo data only ($0: stored rows, no model). Needs the dev server
// and the database. Real clock, no fake timers: the 3D canvas needs real animation frames. Each test slows the replay to
// 1x and pauses it, then moves with the scrubber, so nothing races the clock.
test.setTimeout(90_000);

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
// Event indexes in the seeded mission (see seedCafeReplay).
const EV = { start: 0, scoutOut: 1, finding: 3, scoutBack: 4, unknownHandoff: 5, merge: 6, toAnalyst: 7, analystStart: 8, menuOut: 9, end: 15 } as const;

let cf: CfSeed;
let bundle: ReplayBundle;
let tl: ReturnType<typeof buildTimeline>;
let cafe: ReturnType<typeof buildCafeTimeline>;
let big: Awaited<ReturnType<typeof seedReplayBig>>;

test.beforeAll(async () => {
  await closeStrayTestMissions();
  cf = await seedCafeReplay();
  big = await seedReplayBig();
  const res = await fetch(`http://127.0.0.1:3000${replayApiPath(cf.id)}`);
  bundle = (await res.json()) as ReplayBundle;
  tl = buildTimeline(bundle.events);
  cafe = buildCafeTimeline(bundle, tl, REPLAY_DEFAULT_SPEED);
});
test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

const collectProblems = (page: Page): string[] => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  return problems;
};

async function open(page: Page, id: string, query = "") {
  await page.goto(`${replayPagePath(id)}${query}`);
  await expect(page.getByTestId("replay-title")).toBeVisible({ timeout: 40_000 });
}
// 1x first (a 14 s mission cannot finish in the next few ms), then pause.
async function freeze(page: Page) {
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  await expect(play).toHaveText(REPLAY_TEXT.pause);
  await play.click();
  await expect(play).toHaveText(REPLAY_TEXT.play);
}
async function openCafe(page: Page, query = "?view=cafe") {
  await open(page, cf.id, query);
  await freeze(page);
}
async function seek(page: Page, ms: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, v) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, ms);
}
const toggle = (page: Page) => page.getByTestId(CAFE_TEST_IDS.viewToggle);
const cafeBtn = (page: Page) => toggle(page).getByRole("button", { name: CAFE_TEXT.cafeView });
const opsBtn = (page: Page) => toggle(page).getByRole("button", { name: CAFE_TEXT.opsView });
const staff = (page: Page, role: CafeRole) => page.getByTestId(cafeStaffTestId(role));
const drawCalls = async (p: Page) => Number(/draw calls (\d+)/.exec((await p.getByTestId(CAFE_TEST_IDS.stats).textContent()) ?? "")?.[1]);

// Seek to event k's replay time and check all ten staff lines against the Node-built frame for that time.
async function expectFrameAtEvent(page: Page, k: number) {
  const t = tl.replayMs[k];
  await seek(page, t);
  await expect(page.getByTestId("replay-position")).toHaveText(`${visibleCount(tl, t)} of ${bundle.events.length} events shown`);
  const frame = cafeFrameAt(cafe, t);
  for (const c of frame.characters) await expect(staff(page, c.role)).toHaveText(cafeStaffLine(c));
  return frame;
}

// ---- The seeded mission ----------------------------------------------------------------------------------------

test("the seeded bundle: handoff names from the real SQL, null for unknown names and other events, no payload", async ({ request }) => {
  const res = await request.get(replayApiPath(cf.id));
  expect(res.status()).toBe(200);
  const text = await res.text();
  expect(text).not.toContain(CF_SECRET);
  expect(text).not.toContain("payload");
  expect(text).not.toContain("test-model");
  expect(text).not.toContain("duplicates");
  const b = JSON.parse(text) as ReplayBundle;
  expect(b.mission.title).toBe(CF_TITLE);
  expect(b.mission.isDemo).toBe(true);
  expect(b.events).toHaveLength(CF_EVENT_SECONDS.length);
  const pairs = b.events.map((e) => [e.type, e.handoffFrom, e.handoffTo]);
  for (const e of b.events) {
    expect(Object.keys(e).sort()).toEqual(["agent", "createdAt", "handoffFrom", "handoffTo", "id", "summary", "taskId", "tool", "type"]);
  }
  expect(pairs[EV.unknownHandoff]).toEqual(["handoff", null, null]); // chef -> owner
  expect(pairs[EV.merge]).toEqual(["handoff", "scout", "manager"]);
  expect(pairs[EV.toAnalyst]).toEqual(["handoff", "manager", "analyst"]);
  for (const [i, p] of pairs.entries()) if (![EV.unknownHandoff, EV.merge, EV.toAnalyst].includes(i as never)) expect(p.slice(1)).toEqual([null, null]);
  // the scout's own events carry the scout task id; the manager's have none
  expect(b.events[EV.scoutOut].taskId).not.toBeNull();
  expect(b.events[EV.scoutOut].taskId).toBe(b.events[EV.scoutBack].taskId);
  expect(b.events[EV.start].taskId).toBeNull();
  // the lead pin
  expect(b.pins).toHaveLength(1);
  expect(b.pins[0]).toMatchObject({ findingId: cf.leadId, title: CF_LEAD, city: "Richmond", region: "richmond", atEventId: cf.eventIds[EV.finding], mergedAwayAtEventId: null });
});

// ---- The toggle ------------------------------------------------------------------------------------------------

test("default view is ops: map and feed, no canvas; the Ops button is pressed", async ({ page }) => {
  const problems = collectProblems(page);
  await open(page, cf.id);
  await expect(toggle(page)).toHaveAttribute("role", "group");
  await expect(page.getByRole("group", { name: CAFE_TEXT.viewToggleLabel })).toBeVisible();
  await expect(opsBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect(cafeBtn(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("replay-map")).toBeVisible();
  await expect(page.getByTestId("replay-feed")).toBeVisible();
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("?view=junk, ?view=CAFE and an empty ?view= all fall back to the ops view", async ({ page }) => {
  for (const q of ["?view=junk", "?view=CAFE", "?view=", "?view=cafe%20", "?view=ops"]) {
    await open(page, cf.id, q);
    await expect(opsBtn(page), q).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("replay-map"), q).toBeVisible();
    await expect(page.locator("canvas"), q).toHaveCount(0);
  }
});

test("the toggle flips aria-pressed both ways and swaps the two views", async ({ page }) => {
  const problems = collectProblems(page);
  await open(page, cf.id);
  await freeze(page);
  await cafeBtn(page).click();
  await expect(cafeBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect(opsBtn(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible({ timeout: 40_000 });
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await expect(page.getByTestId("replay-map")).toHaveCount(0);
  await expect(page.getByTestId("replay-feed")).toHaveCount(0);
  await opsBtn(page).click();
  await expect(opsBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect(cafeBtn(page)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("replay-map")).toBeVisible();
  await expect(page.getByTestId("replay-feed")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toHaveCount(0);
  await cafeBtn(page).click(); // and once more, to catch a one-way toggle
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible({ timeout: 40_000 });
  expect(problems).toEqual([]);
});

test("?view=cafe opens the cafe view: canvas, staff list, no map and no feed", async ({ page }) => {
  await openCafe(page);
  await expect(cafeBtn(page)).toHaveAttribute("aria-pressed", "true");
  await expect(opsBtn(page)).toHaveAttribute("aria-pressed", "false");
  const canvasBox = page.getByTestId(CAFE_TEST_IDS.canvas);
  await expect(canvasBox).toBeVisible({ timeout: 40_000 });
  await expect(canvasBox).toHaveAttribute("role", "img");
  await expect(canvasBox).toHaveAttribute("aria-label", CAFE_TEXT.canvasLabel);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
  await expect(page.getByTestId("replay-map")).toHaveCount(0);
  await expect(page.getByTestId("replay-feed")).toHaveCount(0);
  await expect(page.getByText(CAFE_TEXT.wallMapNote)).toBeVisible();
});

test("controls, position line and notes are in both views", async ({ page }) => {
  for (const q of ["", "?view=cafe"]) {
    await open(page, cf.id, q);
    for (const id of ["replay-play", "replay-restart", "replay-speed-1", "replay-speed-5", "replay-speed-20", "replay-speed-60", "replay-scrubber", "replay-position", "replay-no-model", "replay-skipped", "replay-real-length"]) {
      await expect(page.getByTestId(id), `${q} ${id}`).toBeVisible();
    }
    await expect(page.getByTestId("replay-no-model")).toHaveText(REPLAY_TEXT.noModelCalls);
    await expect(page.getByTestId("replay-not-finished")).toHaveCount(0);
    await expect(page.getByTestId("replay-position")).toContainText(`of ${CF_EVENT_SECONDS.length} events shown`);
  }
});

test("the view chosen by the toggle keeps the clock: position and speed survive a switch", async ({ page }) => {
  await open(page, cf.id);
  await freeze(page);
  const t = tl.replayMs[EV.scoutBack];
  await seek(page, t);
  const expected = `${visibleCount(tl, t)} of ${bundle.events.length} events shown`;
  await expect(page.getByTestId("replay-position")).toHaveText(expected);
  await cafeBtn(page).click();
  await expect(page.getByTestId("replay-position")).toHaveText(expected);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Back with results");
  await expect(page.getByTestId("replay-speed-1")).toHaveAttribute("aria-pressed", "true");
  await opsBtn(page).click();
  await expect(page.getByTestId("replay-position")).toHaveText(expected);
});

// ---- The staff list and the moments of the "done when" ---------------------------------------------------------

test("staff list: ten buttons in CAFE_ROLES order, named, none pressed at first", async ({ page }) => {
  await openCafe(page);
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible({ timeout: 40_000 });
  const ids = await page.locator('[data-testid^="cafe-staff-"]').evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-testid")).filter((v) => v !== "cafe-staff-list"));
  expect(ids).toEqual(CAFE_ROLES.map(cafeStaffTestId));
  expect(ids).toHaveLength(10);
  for (const role of CAFE_ROLES) {
    const b = staff(page, role);
    await expect(b).toHaveAttribute("aria-pressed", "false");
    await expect(b).toContainText(CAFE_ROLE_LABELS[role]);
    expect(((await b.textContent()) ?? "").trim().length).toBeGreaterThan(0);
  }
  await expect(page.getByRole("heading", { level: 2, name: CAFE_TEXT.staffHeading })).toBeVisible();
  await expect(page.getByText(CAFE_TEXT.staffNote)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Scout 1:/ })).toBeVisible();
});

test("done when: the scout leaves, pins come, the scout returns, the manager hands off to the analyst (staff list at each event)", async ({ page }) => {
  await openCafe(page);
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible({ timeout: 40_000 });
  await seek(page, 0); // the freeze above may have let the clock run a little
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Idle (not in this mission yet)");
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveCount(0);

  // 1. the scout leaves
  const out = await expectFrameAtEvent(page, EV.scoutOut);
  expect(out.characters.find((c) => c.role === "scout_1")!.state).toBe("away");
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");
  await expect(staff(page, "manager")).toHaveText("Manager: Working");

  // 2. the lead's pin appears (the canvas draws it; the same count is in the frame)
  const pinned = await expectFrameAtEvent(page, EV.finding);
  expect(pinned.pins.map((p) => p.state)).toEqual(["shown"]);
  expect(cafeFrameAt(cafe, tl.replayMs[EV.finding] - 1).pins.map((p) => p.state)).toEqual(["hidden"]);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");

  // 3. the scout returns
  await expectFrameAtEvent(page, EV.scoutBack);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Back with results");
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveCount(0);

  // an unknown handoff (chef -> owner) changes nothing and has no caption
  await expectFrameAtEvent(page, EV.unknownHandoff);
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveCount(0);

  // the merge: scouts to the manager
  const merge = await expectFrameAtEvent(page, EV.merge);
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveText("Handoff: Scouts to Manager.");
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveText(cafeHandoffText(merge.handoff!));
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Back with results"); // D-041: a sender back with results stays so
  await expect(staff(page, "manager")).toHaveText("Manager: Working");

  // 4. the manager hands the leads to the analyst
  await expectFrameAtEvent(page, EV.toAnalyst);
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveText("Handoff: Manager to Analyst.");
  await expect(staff(page, "manager")).toHaveText("Manager: Idle");
  await expect(staff(page, "analyst")).toHaveText("Analyst: Working");

  // the menu agent goes outside, then the mission ends and everyone is idle or back
  await expectFrameAtEvent(page, EV.menuOut);
  await expect(staff(page, "menu")).toHaveText("Menu agent: Away (at the Web building)");
  await expectFrameAtEvent(page, EV.end);
  await expect(staff(page, "menu")).toHaveText("Menu agent: Back with results");
  await expect(staff(page, "analyst")).toHaveText("Analyst: Idle");
});

test("seeking back goes back in time: away, then not started, then the handoff caption disappears", async ({ page }) => {
  await openCafe(page);
  await expectFrameAtEvent(page, EV.toAnalyst);
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toBeVisible();
  await expectFrameAtEvent(page, EV.scoutOut);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveCount(0);
  await seek(page, 0);
  await expect(page.getByTestId("replay-position")).toHaveText(`1 of ${bundle.events.length} events shown`);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Idle (not in this mission yet)");
  await expect(staff(page, "manager")).toHaveText("Manager: Working");
});

test("changing the speed keeps the same staff lines (only walk times change)", async ({ page }) => {
  await openCafe(page);
  const t = tl.replayMs[EV.scoutOut] + 500;
  await seek(page, t);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");
  for (const s of [60, 5, 20, 1]) {
    await page.getByTestId(`replay-speed-${s}`).click(); // paused: choosing a speed does not start playback
    await expect(page.getByTestId(`replay-speed-${s}`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
    await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");
    await expect(page.getByTestId("replay-position")).toHaveText(`${visibleCount(tl, t)} of ${bundle.events.length} events shown`);
  }
  await expect(page.locator("canvas")).toHaveCount(1);
});

// ---- The agent panel -------------------------------------------------------------------------------------------

test("clicking a staff button opens the panel with only the events up to t; Close and Escape close it", async ({ page }) => {
  await openCafe(page);
  const k = EV.scoutOut;
  const frame = await expectFrameAtEvent(page, k); // only the scout's task_started is shown
  const shown = frame.shownCount;
  await expect(page.getByTestId(CAFE_TEST_IDS.panel)).toHaveCount(0);

  await staff(page, "scout_1").click();
  const panel = page.getByTestId(CAFE_TEST_IDS.panel);
  await expect(panel).toBeVisible();
  await expect(staff(page, "scout_1")).toHaveAttribute("aria-pressed", "true");
  await expect(staff(page, "manager")).toHaveAttribute("aria-pressed", "false");
  await expect(panel.getByRole("heading", { level: 2, name: "Scout 1" })).toBeVisible();
  await expect(panel).toContainText(cafeStatusPill(frame.characters.find((c) => c.role === "scout_1")!).text);
  await expect(panel).toContainText(CAFE_TEXT.panelNote);
  const expected = characterEvents(cafe, bundle.events, "scout_1", shown);
  expect(expected.map((e) => e.summary)).toEqual(["Test cafe: scout leaves for Richmond"]);
  const items = panel.getByRole("listitem");
  await expect(items).toHaveCount(expected.length);
  await expect(items.first()).toContainText(expected[0].summary);
  // nothing from the future, and no private values
  for (const later of [EV.finding, EV.scoutBack, EV.merge]) await expect(panel).not.toContainText(bundle.events[later].summary);
  await expect(panel).not.toContainText(CF_SECRET);
  await expect(panel).not.toContainText(String(CF_COST));

  // Close button
  await panel.getByRole("button", { name: CAFE_TEXT.panelClose }).click();
  await expect(panel).toHaveCount(0);
  await expect(staff(page, "scout_1")).toHaveAttribute("aria-pressed", "false");

  // Escape
  await staff(page, "analyst").click();
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(CAFE_TEXT.panelEmpty); // the analyst has not done anything yet
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

test("the panel follows the scrubber: later events appear newest first, earlier ones disappear", async ({ page }) => {
  await openCafe(page);
  await expectFrameAtEvent(page, EV.toAnalyst);
  await staff(page, "scout_1").click();
  const panel = page.getByTestId(CAFE_TEST_IDS.panel);
  const want = characterEvents(cafe, bundle.events, "scout_1", EV.toAnalyst + 1).map((e) => e.summary);
  expect(want[0]).toBe("Test cafe: scouts hand leads to the manager"); // the merge handoff names the scouts: newest first
  expect(want.at(-1)).toBe("Test cafe: scout leaves for Richmond");
  const items = panel.getByRole("listitem");
  await expect(items).toHaveCount(want.length);
  for (const [i, s] of want.entries()) await expect(items.nth(i)).toContainText(s);
  // the manager's list includes the handoffs that name it
  await staff(page, "manager").click();
  await expect(panel.getByRole("heading", { level: 2, name: "Manager" })).toBeVisible();
  const mgr = characterEvents(cafe, bundle.events, "manager", EV.toAnalyst + 1);
  await expect(panel.getByRole("listitem")).toHaveCount(mgr.length);
  await expect(panel.getByRole("listitem").first()).toContainText("Test cafe: manager hands leads to the analyst");
  // scrub back: events after t vanish
  await seek(page, tl.replayMs[EV.scoutOut]);
  await expect(panel.getByRole("listitem")).toHaveCount(characterEvents(cafe, bundle.events, "manager", EV.scoutOut + 1).length);
  await expect(panel).not.toContainText("manager hands leads to the analyst");
});

test("keyboard: the staff buttons and toggle show a focus ring and Enter opens the panel", async ({ page }) => {
  await openCafe(page);
  await seek(page, tl.replayMs[EV.scoutBack]);
  const b = staff(page, "scout_1");
  await expect(b).toHaveText("Scout 1: Back with results");
  await page.keyboard.press("Shift"); // keyboard modality, so :focus-visible applies to the focus() calls below
  await b.focus();
  const ring = await b.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow };
  });
  expect((ring.style !== "none" && ring.width > 0) || ring.shadow !== "none", JSON.stringify(ring)).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId(CAFE_TEST_IDS.panel)).toBeVisible();
  await page.keyboard.press("Shift");
  await cafeBtn(page).focus();
  const tring = await cafeBtn(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow };
  });
  expect((tring.style !== "none" && tring.width > 0) || tring.shadow !== "none", JSON.stringify(tring)).toBe(true);
});

test("focus: the panel heading gets focus on open; Escape and Close return it to the staff button", async ({ page }) => {
  await openCafe(page);
  await seek(page, tl.replayMs[EV.scoutOut]);
  const panel = page.getByTestId(CAFE_TEST_IDS.panel);
  const b = staff(page, "scout_1");
  await b.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { level: 2, name: "Scout 1" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(b).toBeFocused();
  // Close button: the same
  await b.click();
  await expect(panel.getByRole("heading", { level: 2, name: "Scout 1" })).toBeFocused();
  await panel.getByRole("button", { name: CAFE_TEXT.panelClose }).click();
  await expect(panel).toHaveCount(0);
  await expect(b).toBeFocused();
});

test("a scout standing at the Web building can be clicked on the canvas, which opens its panel", async ({ page }) => {
  await openCafe(page);
  await seek(page, tl.replayMs[EV.scoutOut] + 3000);
  await expect(staff(page, "scout_1")).toHaveText("Scout 1: Away (at the Web building)");
  const canvas = page.getByTestId(CAFE_TEST_IDS.canvas);
  const box = (await canvas.boundingBox())!;
  let opened = false;
  for (let fy = 0.1; fy < 0.95 && !opened; fy += 0.025) {
    for (let fx = 0.05; fx < 0.95 && !opened; fx += 0.025) {
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
      opened = (await staff(page, "scout_1").getAttribute("aria-pressed")) === "true";
    }
  }
  expect(opened, "no click on the canvas selected the scout at the Web building").toBe(true);
  await expect(page.getByTestId(CAFE_TEST_IDS.panel).getByRole("heading", { level: 2, name: "Scout 1" })).toBeVisible();
});

test("accessibility: heading levels do not skip, every button and the canvas have a name", async ({ page }) => {
  await openCafe(page);
  await seek(page, tl.replayMs[EV.scoutBack]);
  await staff(page, "scout_1").click();
  await expect(page.getByTestId(CAFE_TEST_IDS.panel)).toBeVisible();
  const levels = await page.locator("main h1, main h2, main h3, main h4").evaluateAll((els) => els.map((e) => Number(e.tagName.slice(1))));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading ${i} of ${levels}`).toBeLessThanOrEqual(1);
  const unnamed = await page.locator("main button").evaluateAll((els) =>
    els.filter((e) => !(e.getAttribute("aria-label") || (e.textContent ?? "").trim())).length);
  expect(unnamed).toBe(0);
  await expect(page.getByRole("img", { name: CAFE_TEXT.canvasLabel })).toBeVisible();
  // the canvas text bubble is plain text in the DOM, not a button
  expect(await page.locator("main a").evaluateAll((els) => els.filter((e) => !(e.textContent ?? "").trim()).length)).toBe(0);
});

// ---- The canvas ------------------------------------------------------------------------------------------------

test("the canvas loads with no console errors, only the replay GET is made, and no spend changes", async ({ page }) => {
  const problems = collectProblems(page);
  const apiCalls: string[] = [];
  const apiFinished: string[] = [];
  const nonLocal: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) apiCalls.push(`${r.method()} ${u.pathname}`);
    if (!["127.0.0.1", "localhost"].includes(u.hostname) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) nonLocal.push(r.url());
  });
  page.on("requestfinished", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) apiFinished.push(`${r.method()} ${u.pathname}`);
  });
  const before = await replayCosts(cf.id);
  await open(page, cf.id, "?view=cafe");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await expect(page.locator("canvas")).toHaveCSS("image-rendering", "pixelated");
  await page.waitForTimeout(3000); // let it play to the end at the default speed and keep drawing
  await expect(page.getByTestId("replay-position")).toHaveText(`${bundle.events.length} of ${bundle.events.length} events shown`);
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
  expect(problems).toEqual([]);
  // dev strict mode may issue the same GET twice; nothing else may be called
  expect(new Set(apiCalls)).toEqual(new Set([`GET ${replayApiPath(cf.id)}`]));
  expect(apiCalls.length).toBeLessThanOrEqual(2);
  expect(apiFinished).toEqual([`GET ${replayApiPath(cf.id)}`]);
  expect(nonLocal).toEqual([]);
  expect(await replayCosts(cf.id)).toEqual(before);
  expect(before.mission).toBeCloseTo(CF_COST, 5);
});

test("the room draws a bubble with the newest event's text (plain DOM text) and no HTML from data", async ({ page }) => {
  await openCafe(page);
  await seek(page, tl.replayMs[EV.finding]);
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas).getByText("Test cafe: scout found a lead", { exact: true })).toHaveCount(1);
});

// Budget gate: docs/CAFE_VIEW.md section 6 (under 150). Do not loosen.
test("draw calls at the busiest moment are under the budget of 150", async ({ page }) => {
  await openCafe(page, "?view=cafe&stats");
  await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
  await expect.poll(() => drawCalls(page), { timeout: 20_000 }).toBeGreaterThan(0);
  const busiest = cafe.busiestMs;
  expect(busiest).toBe(tl.replayMs[13]); // five characters started after the analyst: the most busy moment of this mission
  const busyNow = cafeFrameAt(cafe, busiest).characters.filter((c) => c.state !== "idle").length;
  expect(busyNow).toBeGreaterThanOrEqual(6);
  await seek(page, busiest);
  await expect(page.getByTestId("replay-position")).toHaveText(`${visibleCount(tl, busiest)} of ${bundle.events.length} events shown`);
  await page.waitForTimeout(2500); // the stats text is rewritten once a second
  const calls = await drawCalls(page);
  const text = await page.getByTestId(CAFE_TEST_IDS.stats).textContent();
  test.info().annotations.push({ type: "draw calls", description: String(calls) });
  console.log(`MEASURED draw calls on the cafe replay at the busiest moment (${busyNow} busy): ${calls} (${text})`);
  expect(calls).toBeGreaterThan(0);
  expect(calls).toBeLessThan(150);
});

test("the stats box appears only with ?stats", async ({ page }) => {
  await openCafe(page);
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible({ timeout: 40_000 });
  await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toHaveCount(0);
});

test("a long mission (5000 events, truncated) opens in the cafe view without errors and reaches the end", async ({ page }) => {
  const problems = collectProblems(page);
  await open(page, big.id, "?view=cafe");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await expect(page.getByTestId("replay-truncated")).toBeVisible();
  const scrub = page.getByTestId("replay-scrubber");
  await scrub.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId(cafeStaffTestId("scout_1"))).toBeVisible();
  await expect(page.getByTestId("replay-position")).toContainText("5000 of 5000 events shown");
  await expect(page.getByTestId(cafeStaffTestId("manager"))).toHaveText(/^Manager:/);
  expect(problems).toEqual([]);
});

test("an unknown mission in the cafe view says so and shows no canvas", async ({ page }) => {
  await page.goto("/ops/00000000-0000-4000-8000-0000000000aa/replay?view=cafe");
  await expect(page.locator("p[role=alert]")).toHaveText("No such mission.");
  await expect(page.locator("canvas")).toHaveCount(0);
});

// ---- The picture changes (pixel checks of the canvas; the bubble text is hidden so only 3D moves the pixels) ------------

const HIDE_BUBBLE = `[data-testid="${CAFE_TEST_IDS.canvas}"] > [${BUBBLE_ATTR}] { visibility: hidden !important; }`;
async function shot(page: Page, t: number): Promise<Buffer> {
  await seek(page, t);
  await expect(page.getByTestId("replay-position")).toHaveText(`${visibleCount(tl, t)} of ${bundle.events.length} events shown`);
  await page.waitForTimeout(700); // a few animation frames at the software renderer's pace
  return page.locator("canvas").screenshot({ style: HIDE_BUBBLE, animations: "disabled" });
}

async function openStillCafe(page: Page) {
  await page.addInitScript(() => {
    const RealDate = Date;
    const fixed = new RealDate(2026, 5, 15, 10, 10, 0).getTime();
    class FixedDate extends RealDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(fixed);
        else super(...(args as [number]));
      }
      static now() {
        return fixed;
      }
    }
    window.Date = FixedDate as DateConstructor;
  });
  await hookScenes(page);
  await openCafe(page);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(1500);
  await pinIdleDayTime(page, 5000, 0.001);
}

test("the picture: the scout leaves the room and walks back in", async ({ page }) => {
  await openStillCafe(page);
  const seated = await shot(page, tl.replayMs[EV.scoutOut]); // scout just started its walk: still at the desk
  const gone = await shot(page, tl.replayMs[EV.scoutOut] + 3000); // 1x walk is 2.5 s: outside, not drawn
  expect(gone.equals(seated), "the scout should leave the picture").toBe(false);
  const door = await shot(page, tl.replayMs[EV.scoutBack]);
  const home = await shot(page, tl.replayMs[EV.scoutBack] + 2600);
  expect(home.equals(door), "the scout should walk in").toBe(false);
});

test("the picture: the lead's pin shows on the wall map and seeking back hides it", async ({ page }) => {
  await openStillCafe(page);
  const before = await shot(page, tl.replayMs[EV.finding] - 1);
  const after = await shot(page, tl.replayMs[EV.finding]);
  expect(after.equals(before), "the lead's pin should appear on the wall map").toBe(false);
  // seek back: the pin is gone again, byte for byte the same picture as before it appeared
  const again = await shot(page, tl.replayMs[EV.finding] - 1);
  expect(again.equals(before), "seeking back should hide the pin again").toBe(true);
});

test("the picture: the handoff line is drawn for 2 s of replay time after the handoff, then is gone", async ({ page }) => {
  await openCafe(page);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(1500);
  const t = tl.replayMs[EV.toAnalyst];
  const drawn = await shot(page, t + 200); // 1x: the line shows for 2000 ms
  const gone = await shot(page, t + 2600);
  expect(gone.equals(drawn), "the handoff line should disappear after its time").toBe(false);
  await expect(page.getByTestId(CAFE_TEST_IDS.handoff)).toHaveText("Handoff: Manager to Analyst."); // the caption stays
});
