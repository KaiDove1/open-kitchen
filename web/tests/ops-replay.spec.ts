import { test, expect, type Page } from "@playwright/test";
import { REPLAY_DEFAULT_SPEED, REPLAY_LIMITS, REPLAY_TEXT, replayApiPath, replayPagePath, type ReplayBundle } from "../lib/contracts/replay";
import {
  closeDb, closeStrayTestMissions, replayCosts, RP_BIG_EVENTS, RP_LEADS, RP_REPLAY_MS, RP_SECRET, RP_TITLE, seedReplay, seedReplayBig,
  type RpSeed,
} from "./helpers/seed";

// Step 11 (D-040): replay and map on /ops/[id]/replay. Demo data only. Needs the dev server and the database.
// The page clock is faked (install + pauseAt before goto), so the animation only moves when the test runs it.
test.setTimeout(60_000);

let rp: RpSeed;
let big: Awaited<ReturnType<typeof seedReplayBig>>;
test.beforeAll(async () => {
  await closeStrayTestMissions();
  rp = await seedReplay();
  big = await seedReplayBig();
});
test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

const START = new Date("2026-06-01T00:00:00Z");

async function openReplay(page: Page, id: string) {
  await page.clock.install({ time: START });
  await page.clock.pauseAt(new Date(START.getTime() + 1000));
  await page.goto(replayPagePath(id));
  await expect(page.getByTestId("replay-title")).toBeVisible();
}
const shownText = (page: Page) => page.getByTestId("replay-position").textContent();
const pinState = (page: Page, findingId: string) => page.locator(`[data-testid="replay-pin"][data-finding-id="${findingId}"]`);
async function seek(page: Page, ms: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, v) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, ms);
}

test("page loads with no console errors; title, no-model text and controls", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/React DevTools/.test(m.text())) problems.push(m.text());
  });
  await openReplay(page, rp.id);
  await expect(page.getByTestId("replay-title")).toHaveText(`${REPLAY_TEXT.title}: ${RP_TITLE}`);
  await expect(page.getByTestId("replay-no-model")).toHaveText(REPLAY_TEXT.noModelCalls);
  await expect(page.getByTestId("replay-not-finished")).toHaveCount(0);
  await expect(page.getByTestId(`replay-speed-${REPLAY_DEFAULT_SPEED}`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("replay-speed-5")).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(REPLAY_TEXT.pinsCityLevel)).toBeVisible();
  await expect(page.getByText(REPLAY_TEXT.approximateLegend)).toBeVisible();
  await expect(page.getByText(REPLAY_TEXT.mergedLegend)).toBeVisible();
  expect(problems).toEqual([]);
});

test("skipped waiting and real mission length are shown", async ({ page }) => {
  await openReplay(page, rp.id);
  // real 101 s, compressed 20 s, skipped 81 s
  await expect(page.getByTestId("replay-skipped")).toHaveText(
    "Skipped 1 min 21 s of waiting (each quiet stretch over 10 s is shortened to 10 s).",
  );
  await expect(page.getByTestId("replay-real-length")).toHaveText("Real mission length: 1 min 41 s.");
});

test("at 20x the feed and pins reach the end at the expected virtual time, then stop", async ({ page }) => {
  const apiCalls: string[] = [];
  const apiFinished: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/")) apiCalls.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  page.on("requestfinished", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/")) apiFinished.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  const costsBefore = await replayCosts(rp.id);
  await openReplay(page, rp.id);

  // t = 0: only the first event; pins hidden; the play button offers Pause (it is playing).
  await expect(page.getByTestId("replay-event")).toHaveCount(1);
  expect(await shownText(page)).toBe("1 of 9 events shown");
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.pause);
  for (const id of Object.values(rp.leads)) {
    const pin = pinState(page, id);
    if (await pin.count()) await expect(pin).toHaveAttribute("data-state", "hidden");
  }

  // ~0.55 s wall time at 20x is ~11 s replay time: events at 0,5,5,6,7,8,9 s are shown (7), the 19 s one is not.
  await page.clock.runFor(550);
  await expect(page.getByTestId("replay-event")).toHaveCount(7);
  expect(await shownText(page)).toBe("7 of 9 events shown");
  await expect(pinState(page, rp.leads.known)).toHaveAttribute("data-state", "shown");
  await expect(pinState(page, rp.leads.approx)).toHaveAttribute("data-state", "shown");
  await expect(pinState(page, rp.leads.dup)).toHaveAttribute("data-state", "shown"); // merge event (19 s) not shown yet
  await expect(pinState(page, rp.leads.taskRegion)).toHaveAttribute("data-state", "shown");

  // ~17 s replay time: still before the 19 s merge event
  await page.clock.runFor(300);
  await expect(page.getByTestId("replay-event")).toHaveCount(7);

  // past 20 s: everything shown, the duplicate faded, playback stopped
  await page.clock.runFor(500);
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await expect(pinState(page, rp.leads.dup)).toHaveAttribute("data-state", "faded");
  await expect(pinState(page, rp.leads.known)).toHaveAttribute("data-state", "shown");
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
  expect(await shownText(page)).toBe("9 of 9 events shown");
  // the feed is in id order
  const ids = await page.getByTestId("replay-event").evaluateAll((els) => els.map((e) => e.getAttribute("data-event-id")));
  expect(ids).toEqual(rp.eventIds);

  // no model calls: the only /api/ request is the one replay GET, and no spend changed
  await page.clock.runFor(2000);
  // Next's dev server runs effects twice (React strict mode), so the same GET may appear twice; nothing else may.
  expect(new Set(apiCalls)).toEqual(new Set([`GET ${replayApiPath(rp.id)}`]));
  expect(apiCalls.length).toBeLessThanOrEqual(2);
  // the strict-mode duplicate is aborted by the page, so exactly one replay GET completes
  expect(apiFinished).toEqual([`GET ${replayApiPath(rp.id)}`]);
  expect(await replayCosts(rp.id)).toEqual(costsBefore);
});

test("pins: solid city pin, hollow approximate pins, faded duplicate, off-map list", async ({ page }) => {
  await openReplay(page, rp.id);
  await page.clock.runFor(1500);
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  const known = pinState(page, rp.leads.known);
  await expect(known).toHaveAttribute("data-placement", "city");
  await expect(known).toHaveAttribute("data-state", "shown");
  await expect(known).not.toHaveAttribute("fill", "none");
  const approx = pinState(page, rp.leads.approx);
  await expect(approx).toHaveAttribute("data-placement", "approximate");
  await expect(approx).toHaveAttribute("fill", "none");
  const viaTask = pinState(page, rp.leads.taskRegion); // region only on the scout task: SQL fallback
  await expect(viaTask).toHaveAttribute("data-placement", "approximate");
  const dup = pinState(page, rp.leads.dup);
  await expect(dup).toHaveAttribute("data-placement", "city"); // Charlottesville is in the table
  await expect(dup).toHaveAttribute("data-state", "faded");
  // a lead with no region and an unknown city has no pin: it is listed
  await expect(pinState(page, rp.leads.nowhere)).toHaveCount(0);
  const off = page.getByTestId("replay-not-on-map");
  await expect(off.getByRole("heading", { name: REPLAY_TEXT.notOnMapHeading })).toBeVisible();
  await expect(off.getByTestId("replay-off-map-pin")).toHaveText([RP_LEADS.nowhere]);
  // hollow pin sits at the region centre (dc_nova), solid pin at Richmond: Richmond is south and west of it
  const pos = async (loc: ReturnType<typeof pinState>) => ({ x: Number(await loc.getAttribute("cx")), y: Number(await loc.getAttribute("cy")) });
  const [k, a] = [await pos(known), await pos(approx)];
  expect(a.y).toBeLessThan(k.y);
});

test("pins appear one by one at their events, not before (off-map list too)", async ({ page }) => {
  await openReplay(page, rp.id);
  await expect(page.getByTestId("replay-not-on-map")).toHaveCount(0);
  await seek(page, 5000); // events 1..3 shown, no lead yet
  await expect(page.getByTestId("replay-event")).toHaveCount(3);
  await expect(pinState(page, rp.leads.known)).toHaveAttribute("data-state", "hidden");
  await seek(page, 6000); // event 4: the known lead
  await expect(pinState(page, rp.leads.known)).toHaveAttribute("data-state", "shown");
  await expect(pinState(page, rp.leads.approx)).toHaveAttribute("data-state", "hidden");
  await seek(page, 8000); // event 6: the lead with nowhere to go appears in the list
  await expect(page.getByTestId("replay-off-map-pin")).toHaveCount(1);
});

test("scrubbing back hides later events and pins again; replay times match the clock", async ({ page }) => {
  await openReplay(page, rp.id);
  await page.clock.runFor(1500);
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await expect(page.getByTestId("replay-scrubber")).toHaveAttribute("max", String(RP_REPLAY_MS[8]));

  await seek(page, 9000);
  await expect(page.getByTestId("replay-event")).toHaveCount(7);
  await expect(pinState(page, rp.leads.dup)).toHaveAttribute("data-state", "shown"); // merge event hidden again
  await expect(page.getByTestId("replay-not-on-map")).toBeVisible();

  await seek(page, 5000);
  await expect(page.getByTestId("replay-event")).toHaveCount(3);
  for (const id of Object.values(rp.leads)) {
    const pin = pinState(page, id);
    if (await pin.count()) await expect(pin).toHaveAttribute("data-state", "hidden");
  }
  await expect(page.getByTestId("replay-not-on-map")).toHaveCount(0);

  await seek(page, 0);
  await expect(page.getByTestId("replay-event")).toHaveCount(1);

  // forward again gives the same picture as before
  await seek(page, 20000);
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await expect(pinState(page, rp.leads.dup)).toHaveAttribute("data-state", "faded");
});

test("restart and play at the end start again; speed buttons change speed", async ({ page }) => {
  await openReplay(page, rp.id);
  await page.getByTestId("replay-speed-1").click();
  await expect(page.getByTestId("replay-speed-1")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId(`replay-speed-${REPLAY_DEFAULT_SPEED}`)).toHaveAttribute("aria-pressed", "false");
  await page.clock.runFor(1500); // 1x: ~1.5 s replay time: still only event 1
  await expect(page.getByTestId("replay-event")).toHaveCount(1);
  await page.getByTestId("replay-speed-60").click();
  await page.clock.runFor(500); // 60x: ~30 s: finished
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
  await page.getByTestId("replay-restart").click();
  await expect(page.getByTestId("replay-event")).toHaveCount(1);
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.pause);
  await page.getByTestId("replay-play").click(); // pause
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
  await page.clock.runFor(2000);
  await expect(page.getByTestId("replay-event")).toHaveCount(1); // paused: nothing moves
  await seek(page, 20000);
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await page.getByTestId("replay-play").click(); // play at the end restarts
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.pause);
  await expect(page.getByTestId("replay-event")).toHaveCount(1);
});

test("the API bundle: real SQL, no payloads, pin fields, ids", async ({ request }) => {
  const res = await request.get(replayApiPath(rp.id));
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const text = await res.text();
  expect(text).not.toContain(RP_SECRET);
  expect(text).not.toContain("payload");
  expect(text).not.toContain("test-model");
  const b = JSON.parse(text) as ReplayBundle;
  expect(b.truncated).toBe(false);
  expect(b.totalEvents).toBe(9);
  expect(b.mission.id).toBe(rp.id);
  expect(b.mission.title).toBe(RP_TITLE);
  expect(b.mission.isDemo).toBe(true);
  expect(b.mission.status).toBe("done");
  expect(b.mission.costUsd).toBeCloseTo(0.01234, 5);
  expect(Object.keys(b.mission).sort()).toEqual(["costUsd", "createdAt", "finishedAt", "id", "isDemo", "startedAt", "status", "title"]);
  expect(b.events.map((e) => e.id)).toEqual(rp.eventIds);
  // step 12 (D-041): handoffFrom / handoffTo are always present; only the merge handoff (event 8) has names
  for (const e of b.events) expect(Object.keys(e).sort()).toEqual(["agent", "createdAt", "handoffFrom", "handoffTo", "id", "summary", "taskId", "tool", "type"]);
  for (const e of b.events) expect(e.tool).toBeNull();
  b.events.forEach((e, i) => expect([e.handoffFrom, e.handoffTo], `event ${i}`).toEqual(i === 7 ? ["scout", "manager"] : [null, null]));
  // stored times, as stored: event 3 is BEFORE event 2 (the server does not apply the running maximum)
  expect(Date.parse(b.events[2].createdAt)).toBeLessThan(Date.parse(b.events[1].createdAt));

  const pin = (title: string) => b.pins.find((p) => p.title === title)!;
  expect(b.pins).toHaveLength(5);
  // order is created_at then id; the last two share a created_at (ids are random uuids), so compare the first three in order
  expect(b.pins.slice(0, 3).map((p) => p.title)).toEqual([RP_LEADS.known, RP_LEADS.approx, RP_LEADS.nowhere]);
  expect(b.pins.slice(3).map((p) => p.title).sort()).toEqual([RP_LEADS.dup, RP_LEADS.taskRegion].sort());
  expect(pin(RP_LEADS.known)).toEqual({
    findingId: rp.leads.known, title: RP_LEADS.known, city: "Richmond, VA", region: "richmond", atEventId: rp.eventIds[3], mergedAwayAtEventId: null,
  });
  expect(pin(RP_LEADS.approx)).toMatchObject({ city: "Testville", region: "dc_nova", atEventId: rp.eventIds[4], mergedAwayAtEventId: null });
  expect(pin(RP_LEADS.nowhere)).toMatchObject({ city: "Testville", region: null, atEventId: rp.eventIds[5] });
  expect(pin(RP_LEADS.dup)).toMatchObject({ city: "Charlottesville", region: "cville", atEventId: rp.eventIds[6], mergedAwayAtEventId: rp.eventIds[7] });
  expect(pin(RP_LEADS.taskRegion)).toMatchObject({ city: null, region: "richmond", atEventId: rp.eventIds[6], mergedAwayAtEventId: null });
});

test("truncation: more than 5000 events", async ({ request, page }) => {
  const res = await request.get(replayApiPath(big.id));
  expect(res.status()).toBe(200);
  const b = (await res.json()) as ReplayBundle;
  expect(b.totalEvents).toBe(RP_BIG_EVENTS);
  expect(b.events).toHaveLength(REPLAY_LIMITS.maxEvents);
  expect(b.truncated).toBe(true);
  const last = b.events[b.events.length - 1].id;
  const early = b.pins.find((p) => p.findingId === big.early)!;
  const late = b.pins.find((p) => p.findingId === big.late)!;
  expect(early.atEventId).toBe(b.events[2].id); // saved 30 ms in: the first event at or after that is the 3rd (10 ms apart)
  // saved at the 5001st event, past the cap: falls back to the last event in the bundle, and the merge (also past the cap) never fades it
  expect(late.atEventId).toBe(last);
  expect(late.mergedAwayAtEventId).toBeNull();
  // ids are strictly increasing
  for (let i = 1; i < b.events.length; i++) expect(BigInt(b.events[i].id)).toBeGreaterThan(BigInt(b.events[i - 1].id));

  await openReplay(page, big.id);
  await expect(page.getByTestId("replay-truncated")).toHaveText(`Showing the first ${REPLAY_LIMITS.maxEvents} of ${RP_BIG_EVENTS} events.`);
  await page.clock.runFor(3000); // 50 s of replay time at 20x is 2.5 s
  await expect(page.getByTestId("replay-event")).toHaveCount(REPLAY_LIMITS.maxEvents);
  await expect(pinState(page, big.late)).toHaveAttribute("data-state", "shown");
});

// The scrubber step is 1, so End reaches the exact end of a mission whose duration is not a multiple of 100 ms.
test("scrubbing to the very end shows every event", async ({ page }) => {
  await openReplay(page, big.id);
  const scrub = page.getByTestId("replay-scrubber");
  await scrub.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("replay-event")).toHaveCount(REPLAY_LIMITS.maxEvents, { timeout: 2000 });
});

test("errors: bad uuid and unknown mission answer 404; wrong host 403; the page says so", async ({ request, page }) => {
  const bad = await request.get("/api/ops/missions/not-a-uuid/replay");
  expect(bad.status()).toBe(404);
  const missing = await request.get(replayApiPath("00000000-0000-4000-8000-0000000000aa"));
  expect(missing.status()).toBe(404);
  const wrongHost = await request.get(replayApiPath(rp.id), { headers: { Host: "evil.example" } });
  expect(wrongHost.status()).toBe(403);
  const post = await request.post(replayApiPath(rp.id), { data: {} });
  expect(post.status()).toBe(405);

  await page.goto("/ops/00000000-0000-4000-8000-0000000000aa/replay");
  await expect(page.locator("p[role=alert]")).toHaveText("No such mission.");
  await expect(page.getByTestId("replay-title")).toHaveCount(0);
});

test("the Replay link on /ops/[id] goes to the replay page", async ({ page }) => {
  await page.goto(`/ops/${rp.id}`);
  const link = page.getByTestId("replay-link");
  await expect(link).toHaveText("Replay");
  await expect(link).toHaveAttribute("href", replayPagePath(rp.id));
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/ops/${rp.id}/replay$`));
  await expect(page.getByTestId("replay-title")).toBeVisible();
  await page.getByRole("link", { name: "Back to mission" }).click();
  await expect(page).toHaveURL(new RegExp(`/ops/${rp.id}$`));
});

test("replay page of an unfinished mission says so", async ({ page }) => {
  // a running demo mission with one event; finished again in afterAll by closeStrayTestMissions
  const { seedStalled } = await import("./helpers/seed");
  const id = await seedStalled();
  await openReplay(page, id);
  await expect(page.getByTestId("replay-not-finished")).toHaveText(REPLAY_TEXT.notFinished);
  await closeStrayTestMissions();
});

test("accessibility: controls work from the keyboard, have names and a visible focus", async ({ page }) => {
  await openReplay(page, rp.id);
  const play = page.getByRole("button", { name: REPLAY_TEXT.pause });
  await play.focus();
  const outline = await play.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow };
  });
  expect(outline.style !== "none" && outline.width > 0 || outline.shadow !== "none").toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: REPLAY_TEXT.play })).toBeVisible();
  await page.keyboard.press("Tab"); // restart
  await expect(page.getByRole("button", { name: REPLAY_TEXT.restart })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab"); // speed 5
  await expect(page.getByRole("button", { name: "5x" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "5x" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: REPLAY_TEXT.speedLabel })).toBeVisible();
  const slider = page.getByRole("slider", { name: REPLAY_TEXT.scrubberLabel });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("replay-event")).toHaveCount(9);
  await page.keyboard.press("Home");
  await expect(page.getByTestId("replay-event")).toHaveCount(1);
  await expect(page.getByRole("list", { name: "Events so far" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Outline map of Virginia/ })).toBeVisible();
});

// Arrow keys move the scrubber by max(1 s, 1% of the duration); step stays 1 so End reaches the exact end.
test("accessibility: a few arrow presses on the scrubber move visibly", async ({ page }) => {
  await openReplay(page, big.id);
  const scrub = page.getByTestId("replay-scrubber");
  await page.getByTestId("replay-play").click(); // pause
  await scrub.focus();
  await page.keyboard.press("Home");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  const value = Number(await scrub.inputValue());
  expect(value).toBeGreaterThanOrEqual(1000); // five presses should move at least a second
});

test("accessibility: heading levels do not skip", async ({ page }) => {
  await openReplay(page, rp.id);
  await page.clock.runFor(1500);
  await expect(page.getByTestId("replay-not-on-map")).toBeVisible();
  const levels = await page.locator("main h1, main h2, main h3, main h4").evaluateAll((els) => els.map((e) => Number(e.tagName.slice(1))));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
});

// Reviewer fixes: map label, outline note, feed follows the newest event.
test("map: outline-approximate note is visible and the svg has its accessible name", async ({ page }) => {
  await openReplay(page, rp.id);
  await expect(page.getByTestId("replay-outline-approximate")).toBeVisible();
  await expect(page.getByTestId("replay-outline-approximate")).toHaveText(REPLAY_TEXT.outlineApproximate);
  const map = page.getByTestId("replay-map");
  await expect(map).toHaveAttribute("aria-label", REPLAY_TEXT.mapLabel);
  await expect(map.locator(":scope > title")).toHaveText(REPLAY_TEXT.mapLabel);
  await expect(page.getByRole("img", { name: REPLAY_TEXT.mapLabel })).toBeVisible();
});

test("feed auto-scrolls so the newest event is visible while playing a long mission", async ({ page }) => {
  await openReplay(page, big.id);
  await page.clock.runFor(1200); // ~24 s of replay time at 20x: hundreds of events, the list overflows
  const feed = page.getByTestId("replay-feed");
  await expect.poll(async () => feed.locator("[data-testid=replay-event]").count()).toBeGreaterThan(100);
  const gap = () => feed.evaluate((el) => ({ overflow: el.scrollHeight - el.clientHeight, gap: el.scrollHeight - el.clientHeight - el.scrollTop }));
  await expect.poll(async () => (await gap()).overflow).toBeGreaterThan(200);
  await expect.poll(async () => (await gap()).gap).toBeLessThan(40);
  // the newest li is inside the visible box of the feed
  const inView = await feed.evaluate((el) => {
    const last = el.lastElementChild as HTMLElement;
    const a = last.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return a.bottom <= b.bottom + 2 && a.top >= b.top - 2;
  });
  expect(inView).toBe(true);
});
