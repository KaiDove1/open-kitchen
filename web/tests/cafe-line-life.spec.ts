import { test, expect, type Page } from "@playwright/test";
import { CAFE_ROLE_LABELS, CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { CAFE_ART } from "../lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "../lib/contracts/cafeMenu";
import { LINE_CAMERA } from "../lib/cafe/cameraFrame";
import { TOOL_BUILDING_SITES } from "../lib/cafe/layout";
import { cafeBuildingDock } from "../lib/contracts/cafe";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const LINE_BUDGET = 80;
const SCOUT_DOCKS = (["scout_1", "scout_2", "scout_3"] as const).map((role) => cafeBuildingDock(TOOL_BUILDING_SITES.web, role));
const FIRST_BUBBLE = "Starting the morning round";
const LATE_BUBBLES = ["Round finished", "Costs compared", "Note drafted"];
const EPSILON = 1e-3;

type Vec = { x: number; y: number; z: number; project(camera: unknown): Vec; constructor: new () => Vec };
type SceneNode = {
  scale: { x: number; y: number; z: number };
  position: { constructor: new () => Vec };
  geometry?: { boundingBox: { getCenter(target: Vec): Vec }; computeBoundingBox(): void };
  __r3f?: { root?: { getState(): { camera: { position: Vec }; size: { width: number; height: number } } }; handlers?: { onPointerOver?: unknown } };
  localToWorld(v: Vec): Vec;
  updateMatrixWorld(force: boolean): void;
  traverse(visit: (o: SceneNode) => void): void;
};
type SceneWindow = { __scenes: SceneNode[] };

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

async function hookScenes(page: Page) {
  await page.addInitScript(() => {
    const target = new EventTarget();
    const w = window as unknown as { __scenes: unknown[]; __THREE_DEVTOOLS__: EventTarget };
    w.__scenes = [];
    target.addEventListener("observe", (e) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.isScene) w.__scenes.push(detail);
    });
    w.__THREE_DEVTOOLS__ = target;
  });
}

async function openPage(page: Page, url: string) {
  await hookScenes(page);
  await page.goto(url);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.waitForFunction(() => (window as unknown as SceneWindow).__scenes.length > 0, undefined, { timeout: 40_000 });
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
}

const canvasBox = async (page: Page) => (await page.locator("canvas").boundingBox())!;

type Target = readonly [number, number, number];
const PROTOTYPE_TARGET: Target = [-0.3, 0.9, -0.3];

async function camera(page: Page, target: Target = LINE_CAMERA.target) {
  const pos = await page.evaluate(() => {
    const scenes = (window as unknown as SceneWindow).__scenes;
    const p = scenes[scenes.length - 1].__r3f!.root!.getState().camera.position;
    return { x: p.x, y: p.y, z: p.z };
  });
  const [tx, ty, tz] = target;
  const dx = pos.x - tx;
  const dy = pos.y - ty;
  const dz = pos.z - tz;
  return { azimuth: Math.atan2(dx, dz), polar: Math.acos(dy / Math.hypot(dx, dy, dz)) };
}

async function agentPoints(page: Page) {
  return page.evaluate(() => {
    const scenes = (window as unknown as SceneWindow).__scenes;
    const scene = scenes[scenes.length - 1];
    const state = scene.__r3f!.root!.getState();
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    scene.updateMatrixWorld(true);
    const out: { x: number; z: number; sx: number; sy: number }[] = [];
    scene.traverse((o) => {
      if (!o.__r3f?.handlers?.onPointerOver || !o.geometry) return;
      if (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1) return;
      o.geometry.computeBoundingBox();
      const c = o.geometry.boundingBox.getCenter(new o.position.constructor());
      o.localToWorld(c);
      const world = { x: c.x, z: c.z };
      c.project(state.camera);
      out.push({ ...world, sx: box.left + ((c.x + 1) / 2) * box.width, sy: box.top + ((1 - c.y) / 2) * box.height });
    });
    return out;
  });
}

async function bubbleText(page: Page) {
  const found = await page.evaluate(() =>
    Array.from(document.querySelectorAll("div"))
      .filter((d) => d.children.length === 0 && d.textContent && getComputedStyle(d).position === "absolute" && d.style.opacity !== "0")
      .map((d) => d.textContent as string),
  );
  return found;
}

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
  await page.mouse.up();
  await page.waitForTimeout(500);
}

async function emptySpot(page: Page) {
  const box = await canvasBox(page);
  const label = page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel);
  const candidates = [
    { x: box.x + box.width - 30, y: box.y + box.height - 60 },
    { x: box.x + box.width - 30, y: box.y + 140 },
    { x: box.x + 30, y: box.y + 140 },
    { x: box.x + box.width / 2, y: box.y + box.height - 30 },
  ];
  for (const spot of candidates) {
    const onCanvas = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === "CANVAS", [spot.x, spot.y]);
    if (!onCanvas) continue;
    await page.mouse.move(spot.x, spot.y);
    await page.waitForTimeout(150);
    if ((await label.count()) === 0) return spot;
    if ((await label.evaluate((el) => (el as HTMLElement).style.display)) !== "block") return spot;
  }
  throw new Error("no empty canvas spot found");
}

const inLimits = (c: { azimuth: number; polar: number }) => {
  expect(c.azimuth).toBeGreaterThanOrEqual(LINE_CAMERA.minAzimuthAngle - EPSILON);
  expect(c.azimuth).toBeLessThanOrEqual(LINE_CAMERA.maxAzimuthAngle + EPSILON);
  expect(c.polar).toBeGreaterThanOrEqual(LINE_CAMERA.minPolarAngle - EPSILON);
  expect(c.polar).toBeLessThanOrEqual(LINE_CAMERA.maxPolarAngle + EPSILON);
};

async function settled(page: Page, target: Target) {
  let last = await camera(page, target);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(250);
    const now = await camera(page, target);
    if (Math.abs(now.azimuth - last.azimuth) < 1e-4 && Math.abs(now.polar - last.polar) < 1e-4) return now;
    last = now;
  }
  return last;
}

async function dragChecks(page: Page, target: Target = LINE_CAMERA.target) {
  const spot = await emptySpot(page);
  const start = await camera(page, target);
  inLimits(start);
  await drag(page, spot, -200, 60);
  const first = await settled(page, target);
  expect(Math.abs(first.azimuth - start.azimuth), "a drag turns the camera").toBeGreaterThan(0.05);
  inLimits(first);
  await drag(page, spot, 1500, 900);
  const extremeRight = await settled(page, target);
  inLimits(extremeRight);
  await drag(page, spot, -1500, -900);
  const extremeLeft = await settled(page, target);
  inLimits(extremeLeft);
  expect(Math.abs(extremeRight.azimuth - extremeLeft.azimuth), "extreme drags reach different ends").toBeGreaterThan(0.3);
  await drag(page, spot, 120, 0);
  const second = await settled(page, target);
  expect(Math.abs(second.azimuth - extremeLeft.azimuth), "a second drag still turns the camera").toBeGreaterThan(0.02);
  inLimits(second);
  await page.waitForTimeout(1200);
  const after = await camera(page, target);
  expect(after.azimuth).toBeCloseTo(second.azimuth, 2);
  expect(after.polar).toBeCloseTo(second.polar, 2);
}

async function clickChecks(page: Page, opensMenu: boolean) {
  const menu = page.getByTestId(CAFE_MENU_TEST_IDS.menu);
  const label = page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel);
  const roleNames = Object.values(CAFE_ROLE_LABELS) as string[];

  async function hoveredAgent() {
    const points = await agentPoints(page);
    expect(points.length).toBeGreaterThan(0);
    for (const p of points) {
      await page.mouse.move(p.sx, p.sy);
      await page.waitForTimeout(120);
      const shown = await label.evaluate((el) => ({ display: (el as HTMLElement).style.display, text: el.textContent ?? "" }));
      if (shown.display === "block" && roleNames.includes(shown.text)) return { name: shown.text, at: { x: p.sx, y: p.sy } };
    }
    throw new Error("no agent could be hovered");
  }

  async function closeMenu() {
    await page.keyboard.press("Escape");
    await page.mouse.click(5, 5);
    await expect(menu).toHaveCount(0);
  }

  const found = await hoveredAgent();
  await page.mouse.click(found.at.x, found.at.y);
  if (opensMenu) {
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAccessibleName(`Actions for ${found.name}`);
    await closeMenu();
  } else {
    await page.waitForTimeout(400);
    await expect(menu).toHaveCount(0);
  }

  const again = await hoveredAgent();
  await page.mouse.click(again.at.x, again.at.y, { button: "right" });
  if (opensMenu) {
    await expect(menu).toBeVisible();
    await closeMenu();
  } else {
    await page.waitForTimeout(400);
    await expect(menu).toHaveCount(0);
  }

  const spot = await emptySpot(page);
  await page.mouse.click(spot.x, spot.y, { button: "right" });
  await page.waitForTimeout(300);
  await expect(menu).toHaveCount(0);
  const prevented = await page.locator("canvas").evaluate((el) => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented, "the browser menu is blocked over the canvas").toBe(true);

  await drag(page, spot, -150, 30);
  const afterDrag = await hoveredAgent();
  await page.mouse.click(afterDrag.at.x, afterDrag.at.y);
  if (opensMenu) await expect(menu, "a click after a drag still opens the menu").toBeVisible();
  else await page.waitForTimeout(400);
}

test.describe("/cafe line mode is a live loop", () => {
  test("the scene changes over time: bubble text and agent positions", async ({ page }) => {
    const { problems } = watch(page);
    await openPage(page, "/cafe?art=line");
    await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toHaveAttribute(CAFE_ART.testAttr, "line");
    const texts = new Set<string>();
    const positions = new Set<string>();
    for (let i = 0; i < 14; i++) {
      for (const t of await bubbleText(page)) texts.add(t);
      positions.add(JSON.stringify((await agentPoints(page)).map((p) => [Math.round(p.x * 2), Math.round(p.z * 2)])));
      await page.waitForTimeout(1000);
    }
    expect(texts.size, `bubble texts seen: ${[...texts]}`).toBeGreaterThanOrEqual(4);
    expect(positions.size).toBeGreaterThanOrEqual(5);
    expect(problems).toEqual([]);
  });

  test("scouts reach the Web building and the loop wraps around", async ({ page }) => {
    test.setTimeout(150_000);
    await openPage(page, "/cafe?art=line");
    const reached = new Set<number>();
    const seen: string[] = [];
    let sawLate = false;
    let wrapped = false;
    const deadline = Date.now() + 75_000;
    while (Date.now() < deadline && !wrapped) {
      const points = await agentPoints(page);
      points.forEach((p, i) => {
        const dock = SCOUT_DOCKS[i - 1];
        if (dock && Math.hypot(p.x - dock[0], p.z - dock[2]) < 0.4) reached.add(i);
      });
      for (const t of await bubbleText(page)) {
        if (seen[seen.length - 1] !== t) seen.push(t);
        if (LATE_BUBBLES.includes(t)) sawLate = true;
        if (sawLate && t === FIRST_BUBBLE) wrapped = true;
      }
      await page.waitForTimeout(400);
    }
    expect([...reached].filter((i) => i >= 1 && i <= 3).sort(), "all three scouts reach their own Web dock").toEqual([1, 2, 3]);
    expect(wrapped, `the loop returned to the start; bubbles seen: ${seen.join(" > ")}`).toBe(true);
  });

  test("the draw calls stay under 80 over a whole loop", async ({ page }) => {
    await page.goto("/cafe?stats&art=line");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    const stats = page.locator(`#cafe-stats, [data-testid="${CAFE_TEST_IDS.stats}"]`).first();
    await expect(stats).toBeVisible({ timeout: 20_000 });
    await expect(stats).toContainText(/draw calls \d+/, { timeout: 20_000 });
    let top = 0;
    for (let i = 0; i < 14; i++) {
      top = Math.max(top, Number(/draw calls (\d+)/.exec((await stats.textContent()) ?? "")?.[1] ?? 0));
      await page.waitForTimeout(2500);
    }
    console.log(`MEASURED peak draw calls, /cafe line loop: ${top}`);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(LINE_BUDGET);
  });

  test("no /api call and no console errors over load and the loop", async ({ page }) => {
    const { problems, api } = watch(page);
    await page.goto("/cafe");
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
    await page.waitForTimeout(6000);
    expect(api).toEqual([]);
    expect(problems).toEqual([]);
  });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("/cafe?art=line does not loop and shows no errors", async ({ page }) => {
    const { problems } = watch(page);
    await openPage(page, "/cafe?art=line");
    const firstPositions = JSON.stringify((await agentPoints(page)).map((p) => [p.x.toFixed(1), p.z.toFixed(1)]));
    const firstBubble = await bubbleText(page);
    await page.waitForTimeout(5000);
    expect(JSON.stringify((await agentPoints(page)).map((p) => [p.x.toFixed(1), p.z.toFixed(1)]))).toBe(firstPositions);
    expect(await bubbleText(page)).toEqual(firstBubble);
    expect(problems).toEqual([]);
  });
});

test.describe("drag to turn", () => {
  test("/cafe?art=line: a drag turns the camera inside the limits, and nothing snaps it back", async ({ page }) => {
    await openPage(page, "/cafe?art=line");
    await dragChecks(page);
  });

  test("/demo in line mode: a drag turns the camera inside the limits, and nothing snaps it back", async ({ page }) => {
    await openPage(page, "/demo?view=cafe&art=line");
    await dragChecks(page);
  });

  test("/cafe/line prototype: a drag turns the camera inside the limits", async ({ page }) => {
    await openPage(page, "/cafe/line?speed=0.001");
    await dragChecks(page, PROTOTYPE_TARGET);
  });
});

test.describe("click and right-click in line mode", () => {
  test("/demo: left click opens the menu, right-click opens it, empty right-click does not, click after a drag works", async ({ page }) => {
    const { problems } = watch(page);
    await openPage(page, "/demo?view=cafe&art=line");
    await page.getByTestId("replay-speed-1").click();
    if ((await page.getByTestId("replay-play").textContent())?.toLowerCase().includes("pause")) await page.getByTestId("replay-play").click();
    await page.waitForTimeout(500);
    await clickChecks(page, true);
    expect(problems).toEqual([]);
  });

  test("/cafe: clicks and right-clicks open the character menu, a click after a drag causes no error, the browser menu is blocked", async ({ page }) => {
    const { problems } = watch(page);
    await openPage(page, "/cafe?art=line");
    await clickChecks(page, true);
    expect(problems).toEqual([]);
  });
});
