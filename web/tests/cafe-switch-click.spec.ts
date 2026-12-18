import { test, expect, type Page } from "@playwright/test";
import { CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { CAFE_LIGHTING } from "../lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "../lib/contracts/cafeMenu";
import { pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 1200 } });

const canvas = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const lighting = (p: Page) => canvas(p).getAttribute(CAFE_LIGHTING.testAttr);

async function findSwitch(page: Page) {
  return page.evaluate(
    ({ testId, labelId }) => {
      const wrapper = document.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
      const label = document.querySelector(`[data-testid="${labelId}"]`) as HTMLElement;
      const target = wrapper.querySelector("canvas") as HTMLCanvasElement;
      const box = target.getBoundingClientRect();
      const hits: { x: number; y: number }[] = [];
      for (let y = box.top + 2; y < box.bottom; y += 4) {
        for (let x = box.left + 2; x < box.right; x += 4) {
          target.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }));
          if (label.style.display === "block" && /light switch/i.test(label.textContent ?? "")) hits.push({ x, y });
        }
      }
      target.dispatchEvent(new PointerEvent("pointermove", { clientX: box.left + 1, clientY: box.top + 1, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }));
      const xs = hits.map((h) => h.x);
      const ys = hits.map((h) => h.y);
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
      const center = hits.length ? hits.reduce((b, q) => (Math.hypot(q.x - cx, q.y - cy) < Math.hypot(b.x - cx, b.y - cy) ? q : b)) : null;
      return { count: hits.length, center, w: hits.length ? Math.max(...xs) - Math.min(...xs) + 4 : 0, h: hits.length ? Math.max(...ys) - Math.min(...ys) + 4 : 0 };
    },
    { testId: CAFE_TEST_IDS.canvas, labelId: CAFE_MENU_TEST_IDS.hoverLabel },
  );
}

for (const path of ["/cafe", "/demo?view=cafe"]) {
  test(`a real mouse click on the wall switch flips day and night on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(1500);
    const found = await findSwitch(page);
    console.log(path, JSON.stringify(found));
    expect(found.center, "switch not reachable").not.toBeNull();
    const { x, y } = found.center!;
    const start = await lighting(page);
    await page.mouse.move(x, y);
    await expect(page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel)).toHaveText(/light switch/i);
    await page.mouse.click(x, y);
    await expect.poll(() => lighting(page)).not.toBe(start);
    await page.mouse.click(x, y);
    await expect.poll(() => lighting(page)).toBe(start);
  });
}
