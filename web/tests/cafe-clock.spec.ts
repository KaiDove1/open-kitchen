import { test, expect } from "@playwright/test";
import { CAFE_CLOCK } from "../lib/contracts/cafe";
import { watchPage } from "./helpers/cafeScene";

test.setTimeout(90_000);
test.use({ viewport: { width: 1280, height: 900 } });

const START = new Date(2026, 5, 15, 10, 10, 0);
const wrapper = (page: import("@playwright/test").Page) => page.locator(`[${CAFE_CLOCK.testAttr}]`);

const urls = ["/cafe?art=line", "/cafe?art=pixel", "/demo?view=cafe&art=line", "/demo?view=cafe&art=pixel"];

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`wall clock, motion ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    for (const url of urls) {
      test(`${url}: shows 10:10, then 10:11 a minute later, with no /api call`, async ({ page }) => {
        const { problems, api } = watchPage(page);
        await page.clock.install({ time: new Date(START.getTime() - 5_000) });
        await page.goto(url);
        await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
        await page.clock.pauseAt(START);
        await expect(wrapper(page)).toHaveAttribute(CAFE_CLOCK.testAttr, "10:10", { timeout: 20_000 });
        await page.clock.fastForward(60_000);
        await expect(wrapper(page)).toHaveAttribute(CAFE_CLOCK.testAttr, "10:11", { timeout: 20_000 });
        expect(api).toEqual([]);
        expect(problems).toEqual([]);
      });
    }
  });
}
