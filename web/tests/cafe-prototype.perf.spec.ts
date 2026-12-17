import { test, expect } from "@playwright/test";

// Manual, headed check on a real GPU: npx playwright test --project=perf
// Headless browsers render in software, so their fps means nothing.
test("prototype frame rate is near 60 fps", async ({ page }) => {
  await page.goto("/cafe/prototype");
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let n = 0;
        const t = performance.now();
        const tick = () => (performance.now() - t > 3000 ? resolve(n / 3) : (n++, requestAnimationFrame(tick)));
        requestAnimationFrame(tick);
      }),
  );
  expect(fps).toBeGreaterThan(50);
});

test("cafe frame rate is near 60 fps", async ({ page }) => {
  await page.goto("/cafe");
  await page.waitForTimeout(3000);
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let n = 0;
        const t = performance.now();
        const tick = () => (performance.now() - t > 3000 ? resolve(n / 3) : (n++, requestAnimationFrame(tick)));
        requestAnimationFrame(tick);
      }),
  );
  expect(fps).toBeGreaterThan(50);
});
