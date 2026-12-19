import { test, expect, type Page } from "@playwright/test";
import { CAFE_CLOCK } from "../lib/contracts/cafe";
import { watchPage } from "./helpers/cafeScene";

test.setTimeout(90_000);
test.use({ viewport: { width: 1280, height: 900 } });

const SUMMER_START = Date.UTC(2026, 5, 15, 14, 10, 0);
const WINTER_START = Date.UTC(2026, 0, 15, 15, 10, 0);
const wrapper = (page: Page) => page.locator(`[${CAFE_CLOCK.testAttr}]`);

const urls = ["/cafe?art=line", "/cafe?art=pixel", "/demo?view=cafe&art=line", "/demo?view=cafe&art=pixel"];

async function openAt(page: Page, url: string, start: number) {
  const watched = watchPage(page);
  await page.clock.install({ time: new Date(start - 5_000) });
  await page.goto(url);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.clock.pauseAt(new Date(start));
  return watched;
}

async function expectClock(page: Page, time: string, zone: string) {
  await expect(wrapper(page)).toHaveAttribute(CAFE_CLOCK.testAttr, time, { timeout: 20_000 });
  await expect(wrapper(page)).toHaveAttribute(CAFE_CLOCK.zoneAttr, zone, { timeout: 20_000 });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`wall clock, motion ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    for (const url of urls) {
      test(`${url}: shows 10:10 EDT, then 10:11 a minute later, with no /api call`, async ({ page }) => {
        const { problems, api } = await openAt(page, url, SUMMER_START);
        await expectClock(page, "10:10", "EDT");
        await page.clock.fastForward(60_000);
        await expectClock(page, "10:11", "EDT");
        expect(api).toEqual([]);
        expect(problems).toEqual([]);
      });
    }
  });
}

test.describe("wall clock, browser set to Tokyo", () => {
  test.use({ timezoneId: "Asia/Tokyo" });

  for (const url of ["/cafe?art=line", "/demo?view=cafe&art=pixel"]) {
    test(`${url}: still shows Eastern time, not Tokyo time`, async ({ page }) => {
      const { problems } = await openAt(page, url, SUMMER_START);
      expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe("Asia/Tokyo");
      expect(await page.evaluate(() => new Date().getHours())).toBe(23);
      await expectClock(page, "10:10", "EDT");
      expect(problems).toEqual([]);
    });
  }
});

test.describe("wall clock, winter", () => {
  for (const url of ["/cafe?art=line", "/cafe?art=pixel", "/demo?view=cafe&art=line"]) {
    test(`${url}: a January instant shows 10:10 EST`, async ({ page }) => {
      const { problems } = await openAt(page, url, WINTER_START);
      await expectClock(page, "10:10", "EST");
      expect(problems).toEqual([]);
    });
  }
});
