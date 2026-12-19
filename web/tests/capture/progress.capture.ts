import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { CAFE_TEST_IDS } from "../../lib/contracts/cafe";
import { CAFE_ART_TEST_IDS, CAFE_LIGHTING_TEST_IDS } from "../../lib/contracts/cafeLook";
import { DEMO_TEST_IDS } from "../../lib/contracts/demo";

const ALLOWED_PATHS = ["/demo", "/demo?view=cafe"];
const TARGET = "/demo?view=cafe";
const MAX_CLIP_SECONDS = 25;
const CAFE_TOOLBAR_TEST_ID = "cafe-toolbar";
const MARKER_DIR = join(process.cwd(), "demo-capture", ".raw");

test("record the demo cafe view for the daily post", async ({ page }) => {
  expect(ALLOWED_PATHS).toContain(TARGET);
  const pageOpenedAt = Date.now();
  const blocked: string[] = [];
  await page.route(/\/(api|ops)(\/|$|\?)/, (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });
  await page.goto(TARGET);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 60_000 });
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible();
  await expect(page.getByTestId(DEMO_TEST_IDS.banner)).toBeVisible();
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  await page.waitForTimeout(1500);

  mkdirSync(MARKER_DIR, { recursive: true });
  const motionStartedAt = Date.now();

  await page.waitForTimeout(1000);
  await page.evaluate(
    (testId) =>
      new Promise<void>((done) => {
        const room = document.querySelector(`[data-testid="${testId}"]`)?.parentElement;
        if (!room) return done();
        const from = window.scrollY;
        const to = from + room.getBoundingClientRect().top - 12;
        const started = performance.now();
        const step = (now: number) => {
          const t = Math.min((now - started) / 1500, 1);
          window.scrollTo(0, from + (to - from) * (t * t * (3 - 2 * t)));
          if (t < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      }),
    CAFE_TOOLBAR_TEST_ID,
  );
  await page.waitForTimeout(500);

  const box = await page.getByTestId(CAFE_TEST_IDS.canvas).boundingBox();
  if (!box) throw new Error("canvas has no box");
  const room = await page.getByTestId(CAFE_TOOLBAR_TEST_ID).locator("xpath=..").boundingBox();
  if (!room) throw new Error("cafe wrapper has no box");
  const view = page.viewportSize();
  let crop: { x: number; y: number; w: number; h: number } | null = null;
  if (view) {
    const clampStart = (value: number, size: number) => Math.min(Math.max(Math.floor(value / 2) * 2, 0), size - 2);
    const x0 = clampStart(room.x, view.width);
    const y0 = clampStart(room.y, view.height);
    const w0 = Math.min(Math.ceil((room.x + room.width) / 2) * 2, view.width) - x0;
    const h0 = Math.min(Math.ceil((room.y + room.height) / 2) * 2, view.height) - y0;
    if (w0 >= 2 && h0 >= 2) crop = { x: x0, y: y0, w: w0, h: h0 };
  }
  const x = box.x + box.width * 0.5;
  const y = Math.min(box.y + box.height * 0.8, 680);

  await page.getByTestId(CAFE_LIGHTING_TEST_IDS.button).click();
  await page.waitForTimeout(2500);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 140, y - 30, { steps: 50 });
  await page.waitForTimeout(500);
  await page.mouse.move(x - 60, y, { steps: 50 });
  await page.mouse.up();
  await page.waitForTimeout(1500);

  await page.getByTestId(CAFE_ART_TEST_IDS.button).click();
  await page.waitForTimeout(3500);

  await page.getByTestId(CAFE_LIGHTING_TEST_IDS.button).click();
  await page.waitForTimeout(2500);

  await page.getByTestId(CAFE_ART_TEST_IDS.button).click();
  await page.waitForTimeout(1500);

  const motionSeconds = (Date.now() - motionStartedAt) / 1000;
  const clipSeconds = Math.min(MAX_CLIP_SECONDS, Math.ceil((motionSeconds + 0.5) * 10) / 10);
  writeFileSync(join(MARKER_DIR, "start.json"), JSON.stringify({ startMs: motionStartedAt - pageOpenedAt, clipSeconds, crop }));
  expect(blocked).toEqual([]);
});
