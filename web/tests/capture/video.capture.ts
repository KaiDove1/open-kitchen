import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { CAFE_ART, CAFE_ART_TEST_IDS, CAFE_LIGHTING, CAFE_LIGHTING_TEST_IDS, CAFE_LINE_TINT } from "../../lib/contracts/cafeLook";
import { DEMO_TEST_IDS } from "../../lib/contracts/demo";
import { REPLAY_LIMITS, type ReplayEvent } from "../../lib/contracts/replay";
import { DEMO_BUNDLE } from "../../lib/demo/demoBundle";
import { buildTimeline } from "../../lib/replay/timeline";

const MARKER_DIR = join(process.cwd(), "demo-capture", ".raw", "video-shots");
const LOOK_KEYS = { art: CAFE_ART.storageKey, lighting: CAFE_LIGHTING.storageKey, tint: CAFE_LINE_TINT.storageKey };

type Look = { art: "line" | "pixel"; lighting: "day" | "night"; tint?: "grey" | "colour" };
type Crop = { x: number; y: number; w: number; h: number } | null;

const TIMELINE = buildTimeline(DEMO_BUNDLE.events);

function replayTimeOf(what: string, match: (e: ReplayEvent) => boolean): number {
  const index = DEMO_BUNDLE.events.findIndex(match);
  if (index < 0) throw new Error(`the demo bundle has no event for: ${what}`);
  return TIMELINE.replayMs[index];
}

const FIRST_SEARCH_MS = replayTimeOf("first web search", (e) => e.type === "tool_call" && e.tool === "web_search");
const SECOND_SCOUT_STEP_MS = replayTimeOf("scout step 2", (e) => e.agent === "scout" && e.type === "thought" && e.summary.includes("step 2"));
const ANALYST_TOOL_MS = replayTimeOf("first analyst tool call", (e) => e.agent === "analyst" && e.type === "tool_call");
const MENU_LEAVES_MS = replayTimeOf("menu agent leaves", (e) => e.agent === "menu" && e.type === "task_started");
const DRAFT_STARTS_MS = replayTimeOf("drafter starts", (e) => e.agent === "drafter" && e.type === "task_started");
const FIRST_CHECK_MS = replayTimeOf("first check result", (e) => e.agent === "checker" && e.type === "finding");
const PHONE_CALL_MS = replayTimeOf("phone call", (e) => e.type === "tool_call" && e.tool === "telegram");
const PHONE_RESULT_MS = replayTimeOf("phone call result", (e) => e.type === "tool_result" && e.tool === "telegram");

let pageOpenedAt = 0;
let blocked: string[] = [];

async function openDemo(page: Page, view: "ops" | "cafe", look?: Look) {
  pageOpenedAt = Date.now();
  blocked = [];
  await page.route(/\/(api|ops)(\/|$|\?)/, (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });
  if (look) {
    await page.addInitScript(
      ({ keys, chosen }) => {
        localStorage.setItem(keys.art, chosen.art);
        localStorage.setItem(keys.lighting, chosen.lighting);
        localStorage.setItem(keys.tint, chosen.tint ?? "grey");
      },
      { keys: LOOK_KEYS, chosen: look },
    );
  }
  await page.goto(view === "cafe" ? "/demo?view=cafe" : "/demo");
  await expect(page.getByTestId(DEMO_TEST_IDS.banner)).toBeVisible();
  if (view === "cafe") await expect(page.locator("canvas")).toHaveCount(1, { timeout: 60_000 });
  await page.getByTestId("replay-speed-1").click();
  await pause(page);
  await page.getByTestId("replay-scrubber").fill("0");
  await page.waitForTimeout(view === "cafe" ? 2500 : 800);
}

async function pause(page: Page) {
  const play = page.getByTestId("replay-play");
  if ((await play.textContent())?.trim() === "Pause") await play.click();
}

async function play(page: Page) {
  const button = page.getByTestId("replay-play");
  if ((await button.textContent())?.trim() === "Play") await button.click();
}

async function seek(page: Page, ms: number) {
  await page.getByTestId("replay-scrubber").fill(String(ms));
}

async function scrollToTestId(page: Page, testId: string, offset: number) {
  await page.evaluate(
    ({ id, gap }) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (el) window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - gap);
    },
    { id: testId, gap: offset },
  );
  await page.waitForTimeout(300);
}

const CAPTION_TOP = 624;

async function liftFeedAboveCaption(page: Page) {
  await page.addStyleTag({ content: "body { padding-bottom: 240px }" });
  await page.getByTestId("replay-feed").evaluate((feed, limit) => {
    window.scrollBy({ top: feed.getBoundingClientRect().bottom - limit, behavior: "smooth" });
  }, CAPTION_TOP);
}

async function expectNewestAboveCaption(page: Page, text: string) {
  const newest = page.getByTestId("replay-feed").locator("li").last();
  await expect(newest).toContainText(text);
  const box = await newest.boundingBox();
  if (!box) throw new Error("the newest feed line has no box");
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(CAPTION_TOP + 2);
}

async function roomCrop(page: Page): Promise<Crop> {
  const room = await page.getByTestId("cafe-toolbar").locator("xpath=..").boundingBox();
  const view = page.viewportSize();
  if (!room || !view) return null;
  const even = (n: number) => Math.max(Math.floor(n / 2) * 2, 0);
  const x = even(room.x);
  const y = even(room.y);
  const w = even(Math.min(room.x + room.width, view.width) - x);
  const h = even(Math.min(room.y + room.height, view.height) - y);
  return w >= 2 && h >= 2 ? { x, y, w, h } : null;
}

function startMark() {
  return Date.now() - pageOpenedAt;
}

async function saveShot(page: Page, name: string, startMs: number, crop: Crop) {
  const seconds = Math.round((Date.now() - pageOpenedAt - startMs) / 100) / 10;
  expect(blocked).toEqual([]);
  const video = page.video();
  await page.close();
  mkdirSync(MARKER_DIR, { recursive: true });
  const videoPath = join(MARKER_DIR, `${name}.webm`);
  if (!video) throw new Error("no video recorded");
  await video.saveAs(videoPath);
  writeFileSync(join(MARKER_DIR, `${name}.json`), JSON.stringify({ name, videoPath, startMs, seconds, crop }));
}

test("hook: pixel art at night, scouts out", async ({ page }) => {
  await openDemo(page, "cafe", { art: "pixel", lighting: "night" });
  await scrollToTestId(page, "cafe-toolbar", 80);
  const crop = await roomCrop(page);
  await seek(page, FIRST_SEARCH_MS - 200);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(6500);
  await saveShot(page, "hook", start, crop);
});

test("mission request in the ops view", async ({ page }) => {
  await openDemo(page, "ops");
  await scrollToTestId(page, "replay-title", 16);
  const start = startMark();
  await page.waitForTimeout(1200);
  await play(page);
  await page.waitForTimeout(8000);
  await saveShot(page, "request", start, null);
});

test("robots walk to the tool buildings, line art by day", async ({ page }) => {
  await openDemo(page, "cafe", { art: "line", lighting: "day" });
  await scrollToTestId(page, "cafe-toolbar", 80);
  const crop = await roomCrop(page);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(10500);
  await saveShot(page, "walk-line-day", start, crop);
});

test("robots plug in at the tool buildings, pixel art at night", async ({ page }) => {
  await openDemo(page, "cafe", { art: "pixel", lighting: "night" });
  await scrollToTestId(page, "cafe-toolbar", 80);
  const crop = await roomCrop(page);
  await seek(page, MENU_LEAVES_MS - 500);
  await page.waitForTimeout(1500);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(9500);
  await saveShot(page, "plug-pixel-night", start, crop);
});

test("the ops feed fills in", async ({ page }) => {
  await openDemo(page, "ops");
  await scrollToTestId(page, "replay-play", 12);
  await seek(page, FIRST_SEARCH_MS - 200);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(2000);
  await liftFeedAboveCaption(page);
  await page.waitForTimeout(8000);
  await saveShot(page, "feed", start, null);
});

test("the checker passes the draft and the owner decides", async ({ page }) => {
  await openDemo(page, "ops");
  await scrollToTestId(page, "replay-play", 12);
  await seek(page, DRAFT_STARTS_MS + 400);
  await page.waitForTimeout(600);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(1500);
  await liftFeedAboveCaption(page);
  await page.waitForTimeout(3000);
  await page.getByTestId("replay-speed-5").click();
  await page.waitForTimeout(6500);
  await expectNewestAboveCaption(page, "approved");
  await saveShot(page, "checker", start, null);
});

test("the manager walks to the phone booth to text the owner", async ({ page }) => {
  await openDemo(page, "cafe", { art: "pixel", lighting: "night" });
  await scrollToTestId(page, "cafe-toolbar", 80);
  const crop = await roomCrop(page);
  const from = PHONE_CALL_MS - 600;
  await seek(page, from);
  await page.waitForTimeout(1500);
  const start = startMark();
  await play(page);
  await page.waitForTimeout(PHONE_RESULT_MS + REPLAY_LIMITS.phoneWalkMs + 500 - from);
  await saveShot(page, "phone", start, crop);
});

test("the replay: scrub, switch art and lighting", async ({ page }) => {
  await openDemo(page, "cafe", { art: "pixel", lighting: "day" });
  await scrollToTestId(page, "replay-play", 12);
  const from = ANALYST_TOOL_MS + 500;
  await seek(page, from);
  await page.waitForTimeout(1200);
  const scrubber = await page.getByTestId("replay-scrubber").boundingBox();
  if (!scrubber) throw new Error("scrubber has no box");
  const y = scrubber.y + scrubber.height / 2;
  const at = (ms: number) => scrubber.x + (scrubber.width * ms) / TIMELINE.durationMs;
  const start = startMark();
  await page.mouse.move(at(from), y);
  await page.mouse.down();
  await page.mouse.move(at(FIRST_CHECK_MS), y, { steps: 60 });
  await page.waitForTimeout(400);
  await page.mouse.move(at(SECOND_SCOUT_STEP_MS - 400), y, { steps: 80 });
  await page.mouse.up();
  await play(page);
  await page.waitForTimeout(1500);
  await page.getByTestId(CAFE_LIGHTING_TEST_IDS.button).click();
  await page.waitForTimeout(2000);
  await page.getByTestId(CAFE_ART_TEST_IDS.button).click();
  await page.waitForTimeout(2500);
  await saveShot(page, "replay", start, null);
});
