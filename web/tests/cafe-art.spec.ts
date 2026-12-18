import { test, expect, type Page } from "@playwright/test";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { buildTimeline } from "../lib/replay/timeline";
import { buildCafeTimeline, cafeFrameAt } from "../lib/cafe/cafeTimeline";
import {
  BUILDING_SIGNS,
  CAFE_BUILDING_IDS,
  CAFE_ROLES,
  CAFE_ROLE_LABELS,
  CAFE_TEST_IDS,
  cafeStaffLine,
  type CafeBuildingId,
} from "../lib/contracts/cafe";
import { CAFE_ART, CAFE_ART_TEST_IDS, CAFE_LIGHTING, CAFE_LIGHTING_TEST_IDS, type CafeArtMode } from "../lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "../lib/contracts/cafeMenu";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const LINE_BUDGET = 80;
const PIXEL_BUDGET = 150;

const canvas = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const artButton = (p: Page) => p.getByTestId(CAFE_ART_TEST_IDS.button);
const lightButton = (p: Page) => p.getByTestId(CAFE_LIGHTING_TEST_IDS.button);
const sign = (p: Page, id: CafeBuildingId) => p.getByTestId(`cafe-sign-${id}`);
const staff = (p: Page, role: string) => p.getByTestId(`cafe-staff-${role}`);
const dataArt = (p: Page) => canvas(p).getAttribute(CAFE_ART.testAttr);
const savedArt = (p: Page) => p.evaluate((key) => window.localStorage.getItem(key), CAFE_ART.storageKey);
const drawCalls = async (p: Page) =>
  Number(/draw calls (\d+)/.exec((await p.getByTestId(CAFE_TEST_IDS.stats).textContent()) ?? "")?.[1]);

function watch(page: Page) {
  const problems: string[] = [];
  const api: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api")) api.push(u.pathname);
  });
  return { problems, api };
}

async function scrub(page: Page, value: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, v) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

async function pause(page: Page) {
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
}

async function openDemo(page: Page, query = "?view=cafe", mode: CafeArtMode | null = null) {
  const joined = mode ? `${query}${query.includes("?") ? "&" : "?"}art=${mode}` : query;
  await page.goto(`/demo${joined}`);
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await pause(page);
}

async function setArt(page: Page, mode: CafeArtMode) {
  if ((await dataArt(page)) === mode) return;
  await artButton(page).click();
  await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, mode, { timeout: 40_000 });
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
}

const tl = buildTimeline(DEMO_BUNDLE.events);
const cafe = buildCafeTimeline(DEMO_BUNDLE, tl, 1);

function momentAt(roles: readonly string[], buildings: readonly CafeBuildingId[]) {
  for (let i = 0; i < tl.replayMs.length; i++) {
    const frame = cafeFrameAt(cafe, tl.replayMs[i]);
    const hit = frame.characters.find(
      (c) => roles.some((r) => c.role.startsWith(r)) && c.state === "away" && c.destination && buildings.includes(c.destination),
    );
    if (hit) return { ms: tl.replayMs[i], role: hit.role, destination: hit.destination!, frame };
  }
  return null;
}

async function scanForAgents(page: Page) {
  return page.evaluate(
    ({ testId, labelId }) => {
      const wrapper = document.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
      const label = document.querySelector(`[data-testid="${labelId}"]`) as HTMLElement;
      const target = wrapper.querySelector("canvas") as HTMLCanvasElement;
      const box = target.getBoundingClientRect();
      const hits: Record<string, { x: number; y: number }[]> = {};
      const fire = (type: string, x: number, y: number) =>
        target.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }),
        );
      const bottom = Math.min(box.bottom, window.innerHeight - 4);
      const right = Math.min(box.right, window.innerWidth - 4);
      for (let y = Math.max(box.top, 0) + 4; y < bottom; y += 6) {
        for (let x = Math.max(box.left, 0) + 4; x < right; x += 6) {
          fire("pointermove", x, y);
          if (label.style.display === "block" && label.textContent) (hits[label.textContent] ??= []).push({ x, y });
        }
      }
      fire("pointermove", box.left + 2, box.top + 2);
      const mid = (list: { x: number; y: number }[]) => {
        const cx = list.reduce((a, q) => a + q.x, 0) / list.length;
        const cy = list.reduce((a, q) => a + q.y, 0) / list.length;
        return list.reduce((best, q) => (Math.hypot(q.x - cx, q.y - cy) < Math.hypot(best.x - cx, best.y - cy) ? q : best));
      };
      return Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, mid(v)]));
    },
    { testId: CAFE_TEST_IDS.canvas, labelId: CAFE_MENU_TEST_IDS.hoverLabel },
  );
}

test.describe("art toggle on /demo", () => {
  test("a fresh visit opens in line art with the button unpressed, and no console errors", async ({ page }) => {
    const { problems } = watch(page);
    await openDemo(page);
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line");
    await expect(artButton(page)).toBeVisible();
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "false");
    await expect(artButton(page)).toHaveAccessibleName(/pixel art/i);
    expect(problems).toEqual([]);
  });

  test("the button swaps to pixel and back, one WebGL canvas each time, no /api call", async ({ page }) => {
    const { problems, api } = watch(page);
    await openDemo(page);
    await artButton(page).click();
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    await artButton(page).click();
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line", { timeout: 40_000 });
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    expect(api).toEqual([]);
    expect(problems).toEqual([]);
  });

  test("?art=pixel and ?art=line pick the mode, and the param beats the saved choice", async ({ page }) => {
    await openDemo(page, "?view=cafe", "pixel");
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel");
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(([key]) => window.localStorage.setItem(key, "pixel"), [CAFE_ART.storageKey]);
    await openDemo(page, "?view=cafe", "line");
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line");
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("the choice persists after a reload, and a wrong ?art= falls back to the default", async ({ page }) => {
    await openDemo(page);
    await setArt(page, "pixel");
    expect(await savedArt(page)).toBe("pixel");
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel");
    await expect(page.locator("canvas")).toHaveCount(1);
    await setArt(page, "line");
    await page.reload();
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line");
    await page.evaluate(([key]) => window.localStorage.setItem(key, "sepia"), [CAFE_ART.storageKey]);
    await openDemo(page, "?view=cafe", "pixel");
    await page.goto("/demo?view=cafe&art=sepia");
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line", { timeout: 40_000 });
  });

  for (const mode of ["line", "pixel"] as const) {
    test(`all four sign chips show in ${mode} mode, day and night`, async ({ page }) => {
      await openDemo(page, "?view=cafe", mode);
      for (const light of ["day", "night"] as const) {
        if (light === "night") {
          await lightButton(page).click();
          await expect(canvas(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "night");
        }
        for (const id of CAFE_BUILDING_IDS) {
          await expect(sign(page, id)).toBeVisible();
          await expect(sign(page, id)).toHaveText(new RegExp(`^${BUILDING_SIGNS[id]}$`, "i"));
        }
        const box = (await canvas(page).boundingBox())!;
        for (const id of CAFE_BUILDING_IDS) {
          const b = (await sign(page, id).boundingBox())!;
          expect(b.x, `${id} chip left edge`).toBeGreaterThanOrEqual(box.x - 1);
          expect(b.x + b.width, `${id} chip right edge`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(b.y, `${id} chip top`).toBeGreaterThanOrEqual(box.y - 1);
          expect(b.y + b.height, `${id} chip bottom`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
      }
    });
  }

  test("the night switch works in both art modes", async ({ page }) => {
    await openDemo(page, "?view=cafe", "line");
    for (const mode of ["line", "pixel"] as const) {
      await setArt(page, mode);
      await expect(canvas(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, /^(day|night)$/);
      const before = await canvas(page).getAttribute(CAFE_LIGHTING.testAttr);
      await lightButton(page).click();
      await expect(canvas(page)).not.toHaveAttribute(CAFE_LIGHTING.testAttr, before!);
      await lightButton(page).click();
      await expect(canvas(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, before!);
    }
  });

  test("in the demo a scout is at the Web building and the analyst at Square or Calendar", async ({ page }) => {
    const scout = momentAt(["scout"], ["web"]);
    const analyst = momentAt(["analyst"], ["square", "calendar"]);
    expect(scout, "no demo moment has a scout at the Web building").not.toBeNull();
    expect(analyst, "no demo moment has the analyst at Square or Calendar").not.toBeNull();
    await openDemo(page);
    await scrub(page, scout!.ms);
    await expect(staff(page, scout!.role)).toHaveText(cafeStaffLine(scout!.frame.characters.find((c) => c.role === scout!.role)!));
    await expect(staff(page, scout!.role)).toContainText("(at the Web building)");
    await scrub(page, analyst!.ms);
    const line = cafeStaffLine(analyst!.frame.characters.find((c) => c.role === analyst!.role)!);
    await expect(staff(page, analyst!.role)).toHaveText(line);
    await expect(staff(page, analyst!.role)).toContainText(`(at the ${BUILDING_SIGNS[analyst!.destination]} building)`);
  });

  test("line mode: clicking an agent opens the character menu and Details opens the panel; right-click opens the menu too", async ({ page }) => {
    const { problems } = watch(page);
    await openDemo(page, "?view=cafe", "line");
    await scrub(page, tl.replayMs[Math.floor(tl.replayMs.length / 2)]);
    await canvas(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    const found = await scanForAgents(page);
    const agents = Object.entries(found).filter(([label]) => Object.values(CAFE_ROLE_LABELS).includes(label));
    expect(agents.length, `no agent found by hovering the line canvas: ${Object.keys(found)}`).toBeGreaterThan(0);
    const [name, at] = agents[0];
    const role = CAFE_ROLES.find((r) => CAFE_ROLE_LABELS[r] === name)!;
    await page.mouse.click(at.x, at.y);
    const menu = page.getByTestId(CAFE_MENU_TEST_IDS.menu);
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAccessibleName(`Actions for ${name}`);
    await expect(staff(page, role)).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("cafe-menu-details").click();
    await expect(menu).toHaveCount(0);
    const panel = page.getByTestId(CAFE_TEST_IDS.panel);
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { level: 2, name })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAccessibleName(`Actions for ${name}`);
    expect(problems).toEqual([]);
  });

  test("no /api call over load, playback and toggling in either art mode", async ({ page }) => {
    const { api, problems } = watch(page);
    await page.goto("/demo?view=cafe");
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await page.waitForTimeout(2000);
    await setArt(page, "pixel");
    await page.waitForTimeout(2000);
    await setArt(page, "line");
    expect(api).toEqual([]);
    expect(problems).toEqual([]);
  });
});

test.describe("draw calls", () => {
  async function peak(page: Page, positions: number) {
    const max = Number(await page.getByTestId("replay-scrubber").getAttribute("max"));
    const stops = new Set<number>([cafe.busiestMs]);
    for (let i = 0; i <= positions; i++) stops.add(Math.round((max * i) / positions));
    let top = 0;
    for (const stop of stops) {
      await scrub(page, stop);
      await page.waitForTimeout(1200);
      top = Math.max(top, await drawCalls(page));
    }
    return top;
  }

  for (const mode of ["line", "pixel"] as const) {
    for (const light of ["day", "night"] as const) {
      test(`${mode} ${light}: draw calls stay under the budget over the whole demo`, async ({ page }) => {
        await openDemo(page, "?view=cafe&stats", mode);
        await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
        if (light === "night") {
          await lightButton(page).click();
          await expect(canvas(page)).toHaveAttribute(CAFE_LIGHTING.testAttr, "night");
        }
        const top = await peak(page, 10);
        console.log(`MEASURED peak draw calls, /demo cafe, ${mode} ${light}: ${top}`);
        expect(top).toBeGreaterThan(0);
        expect(top).toBeLessThan(mode === "line" ? LINE_BUDGET : PIXEL_BUDGET);
      });
    }
  }
});

test.describe("/cafe", () => {
  test("has the toggle: line by default, pixel by button and by ?art=, saved across a reload", async ({ page }) => {
    const { problems } = watch(page);
    await page.goto("/cafe");
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line");
    await expect(artButton(page)).toHaveAttribute("aria-pressed", "false");
    await artButton(page).click();
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    await page.reload();
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "pixel", { timeout: 40_000 });
    await page.goto("/cafe?art=line");
    await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, "line", { timeout: 40_000 });
    expect(problems).toEqual([]);
  });

  for (const mode of ["line", "pixel"] as const) {
    test(`/cafe in ${mode}: the four signs show and draw calls are under the budget`, async ({ page }) => {
      await page.goto(`/cafe?stats&art=${mode}`);
      await expect(canvas(page)).toHaveAttribute(CAFE_ART.testAttr, mode, { timeout: 40_000 });
      for (const id of CAFE_BUILDING_IDS) await expect(sign(page, id)).toBeVisible({ timeout: 20_000 });
      const read = async () =>
        Number(/draw calls (\d+)/.exec((await page.locator(`#cafe-stats, [data-testid="${CAFE_TEST_IDS.stats}"]`).first().textContent()) ?? "")?.[1]);
      await expect.poll(read, { timeout: 20_000 }).toBeGreaterThan(0);
      console.log(`MEASURED draw calls, /cafe, ${mode}: ${await read()}`);
      expect(await read()).toBeLessThan(mode === "line" ? LINE_BUDGET : PIXEL_BUDGET);
    });
  }
});
