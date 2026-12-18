import { test, expect, type Page } from "@playwright/test";
import { CAFE_DOOR, CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { forcePixelArt, pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

// Step 12 follow-up: the front door opens and shuts as walkers pass. Demo data only (/demo needs no database).
test.setTimeout(120_000);
const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const TOTAL = DEMO_BUNDLE.events.length;

const canvas = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const door = (p: Page) => canvas(p).getAttribute(CAFE_DOOR.testAttr);
const drawCalls = async (p: Page) => Number(/draw calls (\d+)/.exec((await p.getByTestId(CAFE_TEST_IDS.stats).textContent()) ?? "")?.[1]);
function problems(page: Page) {
  const out: string[] = [];
  page.on("pageerror", (e) => out.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) out.push(m.text());
  });
  return out;
}
// Record every change of data-door from the page itself, so no flip is missed between polls.
async function recordDoor(page: Page) {
  await page.evaluate(
    ({ id, attr }) => {
      const el = document.querySelector(`[data-testid="${id}"]`)!;
      const w = window as unknown as { __door: string[] };
      w.__door = [el.getAttribute(attr) ?? "none"];
      new MutationObserver(() => w.__door.push(el.getAttribute(attr) ?? "none")).observe(el, { attributes: true, attributeFilter: [attr] });
    },
    { id: CAFE_TEST_IDS.canvas, attr: CAFE_DOOR.testAttr },
  );
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { __door: string[] }).__door);

async function scrub(page: Page, v: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, val) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(val));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
}
async function pause(page: Page) {
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
}

async function flips(page: Page) {
  await page.goto("/demo?view=cafe");
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await pause(page);
  await scrub(page, 0);
  await expect.poll(() => door(page)).toBe(CAFE_DOOR.testClosed);
  await recordDoor(page);
  await page.getByTestId("replay-speed-5").click();
  await page.getByTestId("replay-play").click();
  await expect.poll(async () => (await seen(page)).includes(CAFE_DOOR.testOpen), { timeout: 90_000 }).toBe(true);
  await expect.poll(async () => (await seen(page)).join(",").includes(`${CAFE_DOOR.testOpen},${CAFE_DOOR.testClosed}`), { timeout: 90_000 }).toBe(true);
}

test("at 5x the door becomes open and then closed", async ({ page }) => {
  const p = problems(page);
  await flips(page);
  expect(p).toEqual([]);
});

test("with reduced motion the door still flips open then closed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const p = problems(page);
  await flips(page);
  expect(p).toEqual([]);
});

test("the door is closed after scrubbing to the start and to the end", async ({ page }) => {
  await page.goto("/demo?view=cafe");
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await pause(page);
  const max = Number(await page.getByTestId("replay-scrubber").getAttribute("max"));
  expect(max).toBeGreaterThan(0);
  await scrub(page, 0);
  await expect.poll(() => door(page)).toBe(CAFE_DOOR.testClosed);
  await scrub(page, max);
  await expect(page.getByTestId("replay-position")).toHaveText(`${TOTAL} of ${TOTAL} events shown`);
  await expect.poll(() => door(page)).toBe(CAFE_DOOR.testClosed);
  await scrub(page, 0);
  await expect.poll(() => door(page)).toBe(CAFE_DOOR.testClosed);
});

test("draw calls stay under 150 over a whole /demo replay and on /cafe", async ({ page }) => {
  await page.goto("/demo?view=cafe&stats");
  await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
  await page.getByTestId("replay-restart").click();
  await page.getByTestId("replay-speed-5").click();
  let peak = 0;
  const end = Date.now() + 60_000;
  while (Date.now() < end) {
    const n = await drawCalls(page);
    if (n > peak) peak = n;
    if ((await page.getByTestId("replay-position").textContent())?.startsWith(`${TOTAL} of`)) break;
    await page.waitForTimeout(100);
  }
  console.log(`MEASURED peak draw calls on /demo cafe at 5x: ${peak}`);
  expect(peak).toBeGreaterThan(0);
  expect(peak).toBeLessThan(150);
  await page.goto("/cafe?stats");
  const roomCalls = async () => Number(/draw calls (\d+)/.exec((await page.locator("#cafe-stats").textContent()) ?? "")?.[1]);
  await expect.poll(roomCalls, { timeout: 20_000 }).toBeGreaterThan(0);
  const calls = await roomCalls();
  console.log(`MEASURED draw calls on /cafe: ${calls}`);
  expect(calls).toBeLessThan(150);
});

test("/cafe/room/concepts still renders, and /cafe has no door driver", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/cafe/room/concepts");
  await expect(page.locator("canvas")).toHaveCount(4, { timeout: 40_000 });
  expect(errors).toEqual([]);
  await page.goto("/cafe");
  await expect(page.locator("canvas").first()).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(1500);
  // /cafe passes no doorOpen to CafeRoom, so nothing drives the door: it stays shut and no data-door is written.
  await expect(page.locator(`[${CAFE_DOOR.testAttr}]`)).toHaveCount(0);
});

test("visual: close-ups of the doorway, open and closed", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await forcePixelArt(ctx);
  const page = await ctx.newPage();
  await page.goto("/demo?view=cafe");
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await pause(page);
  await scrub(page, 0);
  await expect.poll(() => door(page)).toBe(CAFE_DOOR.testClosed);
  await page.waitForTimeout(500);
  await canvas(page).screenshot({ path: "demo-capture/door-closed.png" });
  // find a time when the door is fully open by scanning the scrubber
  const max = Number(await page.getByTestId("replay-scrubber").getAttribute("max"));
  let found = false;
  for (let v = 0; v <= max && !found; v += Math.max(1, Math.round(max / 400))) {
    await scrub(page, v);
    await page.waitForTimeout(60);
    if ((await door(page)) === CAFE_DOOR.testOpen) {
      await page.waitForTimeout(300);
      found = (await door(page)) === CAFE_DOOR.testOpen;
    }
  }
  expect(found).toBe(true);
  await canvas(page).screenshot({ path: "demo-capture/door-open.png" });
  await ctx.close();
});
