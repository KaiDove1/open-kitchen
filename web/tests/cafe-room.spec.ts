import { test, expect, type Page } from "@playwright/test";
import { DESKS } from "../lib/cafe/layout";
import { activeSeat } from "../app/cafe/Staff";
import { pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

// /cafe: the furnished room. Demo text only. Needs WebGL (software rendering is fine, but slow to load).
const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const BUBBLE = "Reading this week's supplier prices";

test.setTimeout(60_000);

async function open(page: Page, query = "") {
  await page.goto(`/cafe${query}`);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.waitForTimeout(3000); // let the character change and the bubble settle
}

const bubble = (page: Page) => page.getByText(BUBBLE, { exact: true });
const opacity = async (page: Page) => Number(await bubble(page).evaluate((e) => (e as HTMLElement).style.opacity));

test("loads with no console errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  await open(page);
  expect(problems).toEqual([]);
});

test("canvas is pixelated; bubble text is HTML, not canvas", async ({ page }) => {
  await open(page);
  await expect(page.locator("canvas")).toHaveCSS("image-rendering", "pixelated");
  await expect(bubble(page)).toBeVisible(); // real DOM text, so it is sharp
});

test("scout_1 works by default: bubble shown", async ({ page }) => {
  await open(page);
  expect(await opacity(page)).toBe(1);
});

test("?state=idle hides the bubble", async ({ page }) => {
  await open(page, "?state=idle");
  expect(await opacity(page)).toBe(0);
});

test("?agent=analyst moves the bubble to the analyst desk", async ({ page }) => {
  await open(page);
  const scout = await bubble(page).evaluate((e) => (e as HTMLElement).style.transform);
  const p2 = await page.context().newPage();
  await open(p2, "?agent=analyst");
  const analyst = await bubble(p2).evaluate((e) => (e as HTMLElement).style.transform);
  expect(analyst).not.toEqual(scout);
  expect(await opacity(p2)).toBe(1);
});

test("an invalid ?agent value does not crash and shows no bubble", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "?agent=nope");
  expect(errors).toEqual([]);
  expect(await opacity(page)).toBe(0);
});

test("only the character turns blueprint: the room away from the agent is identical working vs idle", async ({ page }) => {
  // The blueprint area circle is gone. Desk and floor stay pixel, so a region far from the scout must not change.
  const shot = async (query: string) => {
    await open(page, query);
    const size = page.viewportSize()!;
    return page.screenshot({ clip: { x: size.width * 0.6, y: size.height * 0.75, width: size.width * 0.35, height: size.height * 0.2 } });
  };
  const idle = await shot("?state=idle");
  const working = await shot("?state=working");
  expect(working.equals(idle)).toBe(true);
});

const drawCalls = async (p: Page) =>
  Number(/draw calls (\d+)/.exec((await p.locator("#cafe-stats").textContent()) ?? "")?.[1]);

test("?floor=boxes still renders without console errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  await open(page, "?floor=boxes");
  expect(problems).toEqual([]);
});

test("dev page /cafe/room/concepts shows 4 pixelated canvases", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/cafe/room/concepts");
  await expect(page.locator("canvas")).toHaveCount(4, { timeout: 40_000 });
  for (const c of await page.locator("canvas").all()) await expect(c).toHaveCSS("image-rendering", "pixelated");
  expect(errors).toEqual([]);
});

// Budget gate: docs/CAFE_VIEW.md section 6 (under 150). Do not loosen.
test("draw calls are under the budget of 150", async ({ page }) => {
  await open(page, "?stats");
  await expect.poll(() => drawCalls(page), { timeout: 10_000 }).toBeGreaterThan(0);
  const calls = await drawCalls(page);
  test.info().annotations.push({ type: "draw calls", description: String(calls) });
  console.log(`MEASURED draw calls on /cafe: ${calls}`);
  expect(calls).toBeLessThan(150);
});

test("layout: each role appears once, 9 desks", () => {
  const roles = DESKS.map((d) => d.role);
  expect(new Set(roles).size).toBe(9);
  expect(roles.sort()).toEqual(
    ["analyst", "checker", "drafter", "forecaster", "menu", "pricer", "scout_1", "scout_2", "scout_3"],
  );
});

test("activeSeat returns the first working or away seat, else null", () => {
  expect(activeSeat({})).toBeNull();
  expect(activeSeat({ scout_1: "idle", analyst: "back_with_results" })).toBeNull();
  expect(activeSeat({ analyst: "working" })).toEqual(DESKS.find((d) => d.role === "analyst")!.seat);
  expect(activeSeat({ analyst: "away", scout_1: "working" })).toEqual(DESKS.find((d) => d.role === "scout_1")!.seat);
});
