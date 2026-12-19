import { test, expect, type Page } from "@playwright/test";
import { CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { CAFE_ART, CAFE_ART_TEST_IDS, CAFE_LIGHTING, CAFE_LIGHTING_TEST_IDS, CAFE_LINE_TINT, CAFE_LINE_TINT_TEST_IDS } from "../lib/contracts/cafeLook";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { buildTimeline } from "../lib/replay/timeline";
import { buildCafeTimeline } from "../lib/cafe/cafeTimeline";
import { watchPage, waitFrames } from "./helpers/cafeScene";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

const artButton = (p: Page) => p.getByTestId(CAFE_ART_TEST_IDS.button);
const tintButton = (p: Page) => p.getByTestId(CAFE_LINE_TINT_TEST_IDS.button);
const lightButton = (p: Page) => p.getByTestId(CAFE_LIGHTING_TEST_IDS.button);
const toolbar = (p: Page) => p.getByTestId("cafe-toolbar");
const wrapper = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const attr = (p: Page, name: string) => wrapper(p).getAttribute(name);
const savedTint = (p: Page) => p.evaluate((key) => window.localStorage.getItem(key), CAFE_LINE_TINT.storageKey);
const drawCalls = async (p: Page) => Number(/draw calls (\d+)/.exec((await p.locator(`#cafe-stats, [data-testid="${CAFE_TEST_IDS.stats}"]`).first().textContent()) ?? "")?.[1]);

async function useArt(page: Page, art: "line" | "pixel") {
  await page.addInitScript(([key, value]) => {
    if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value);
  }, [CAFE_ART.storageKey, art]);
}

const pages = [
  { name: "/cafe", url: "/cafe" },
  { name: "/demo cafe view", url: "/demo?view=cafe" },
] as const;

for (const { name, url } of pages) {
  test.describe(`${name}: the black header and the Colour switch`, () => {
    test("the toolbar is there; Line/Pixel, Grey/Colour and Day/Night flip aria-pressed and the canvas attributes", async ({ page }) => {
      const { problems, api } = watchPage(page);
      await useArt(page, "line");
      await page.goto(url);
      await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
      await expect(toolbar(page)).toBeVisible();
      await expect(toolbar(page)).toHaveAttribute("role", "toolbar");
      await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "line");
      await expect(tintButton(page)).toHaveAttribute("aria-pressed", "false");
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "grey");
      await tintButton(page).click();
      await expect(tintButton(page)).toHaveAttribute("aria-pressed", "true");
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
      await lightButton(page).click();
      await expect(lightButton(page)).toHaveAttribute("aria-pressed", "true");
      await expect(wrapper(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "night");
      await page.waitForTimeout(800);
      await lightButton(page).click();
      await expect(wrapper(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "day");
      await artButton(page).click();
      await expect(artButton(page)).toHaveAttribute("aria-pressed", "true");
      await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
      await expect(tintButton(page)).toHaveCount(0);
      expect(await attr(page, CAFE_LINE_TINT.testAttr)).toBeNull();
      await artButton(page).click();
      await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "line", { timeout: 40_000 });
      await expect(tintButton(page)).toHaveAttribute("aria-pressed", "true");
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
      expect(api).toEqual([]);
      expect(problems).toEqual([]);
    });

    test("the colour choice is saved across a reload and a fresh browser context starts grey", async ({ page, browser }) => {
      await useArt(page, "line");
      await page.goto(url);
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "grey", { timeout: 40_000 });
      await tintButton(page).click();
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
      expect(await savedTint(page)).toBe("colour");
      await page.reload();
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour", { timeout: 40_000 });
      await expect(tintButton(page)).toHaveAttribute("aria-pressed", "true");
      const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const other = await fresh.newPage();
      await other.goto(url);
      await expect(other.getByTestId(CAFE_TEST_IDS.canvas)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "grey", { timeout: 40_000 });
      await fresh.close();
    });

    test("pixel art has no Colour switch and no data-tint; night with colour raises no error", async ({ page }) => {
      const { problems } = watchPage(page);
      await useArt(page, "pixel");
      await page.goto(url);
      await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
      await expect(tintButton(page)).toHaveCount(0);
      expect(await attr(page, CAFE_LINE_TINT.testAttr)).toBeNull();
      await artButton(page).click();
      await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "line", { timeout: 40_000 });
      await tintButton(page).click();
      await lightButton(page).click();
      await expect(wrapper(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "night");
      await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
      await page.waitForTimeout(1500);
      expect(problems).toEqual([]);
    });
  });
}

test("the toolbar buttons have names, and ?art=pixel shows no Colour switch", async ({ page }) => {
  await page.goto("/cafe?art=pixel");
  await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
  await expect(tintButton(page)).toHaveCount(0);
  for (const button of await toolbar(page).getByRole("button").all()) {
    expect(((await button.getAttribute("aria-label")) ?? (await button.textContent()) ?? "").trim().length).toBeGreaterThan(0);
  }
});

test.describe("draw calls", () => {
  const cafe = buildCafeTimeline(DEMO_BUNDLE, buildTimeline(DEMO_BUNDLE.events), 1);

  async function scrubTo(page: Page, ms: number) {
    await page.getByTestId("replay-speed-1").click();
    const play = page.getByTestId("replay-play");
    if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
    await page.getByTestId("replay-scrubber").evaluate((el, v) => {
      const input = el as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, ms);
    await waitFrames(page, 30);
  }

  async function steady(page: Page) {
    let top = 0;
    for (let i = 0; i < 12 && top === 0; i++) {
      for (let k = 0; k < 3; k++) {
        const n = await drawCalls(page);
        if (Number.isFinite(n)) top = Math.max(top, n);
        await page.waitForTimeout(400);
      }
    }
    return top;
  }

  async function sweep(page: Page) {
    let top = 0;
    for (let i = 0; i < 12; i++) {
      const n = await drawCalls(page);
      if (Number.isFinite(n)) top = Math.max(top, n);
      await page.waitForTimeout(1500);
    }
    return top;
  }

  test("/demo at busiestMs: line grey equals line colour, line night and pixel stay under their ceilings", async ({ page }) => {
    await useArt(page, "line");
    await page.goto("/demo?view=cafe&stats");
    await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
    await scrubTo(page, cafe.busiestMs);
    const grey = await steady(page);
    await tintButton(page).click();
    await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
    await page.waitForTimeout(1200);
    const colour = await steady(page);
    await lightButton(page).click();
    await expect(wrapper(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "night");
    await page.waitForTimeout(1200);
    const night = await steady(page);
    await lightButton(page).click();
    await artButton(page).click();
    await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
    await scrubTo(page, cafe.busiestMs);
    const pixel = await steady(page);
    console.log(`MEASURED /demo at busiestMs: line grey ${grey}, colour ${colour}, night ${night}, pixel ${pixel}`);
    expect(grey).toBeGreaterThan(0);
    expect(grey).toBeLessThanOrEqual(48);
    expect(colour).toBe(grey);
    expect(night).toBeLessThanOrEqual(22);
    expect(night).toBeLessThanOrEqual(grey);
    expect(pixel).toBeLessThanOrEqual(64);
  });

  test("/cafe over the idle day: line grey and colour, night and pixel stay under their ceilings", async ({ page }) => {
    await useArt(page, "line");
    await page.goto("/cafe?stats");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    const grey = await sweep(page);
    await tintButton(page).click();
    await expect(wrapper(page)).toHaveAttribute(CAFE_LINE_TINT.testAttr, "colour");
    await page.waitForTimeout(1200);
    const colour = await sweep(page);
    await lightButton(page).click();
    await page.waitForTimeout(1200);
    const night = await sweep(page);
    await lightButton(page).click();
    await artButton(page).click();
    await expect(wrapper(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
    await page.waitForTimeout(1500);
    const pixel = await sweep(page);
    console.log(`MEASURED /cafe sweep: line grey ${grey}, colour ${colour}, night ${night}, pixel ${pixel}`);
    expect(grey).toBeGreaterThan(0);
    expect(grey).toBeLessThanOrEqual(56);
    expect(colour).toBeLessThanOrEqual(56);
    expect(night).toBeLessThanOrEqual(28);
    expect(pixel).toBeLessThanOrEqual(62);
  });
});
