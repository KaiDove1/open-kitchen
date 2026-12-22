import { test, expect, type Page } from "@playwright/test";
import { CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { CAFE_LIGHTING } from "../lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "../lib/contracts/cafeMenu";
import { forcePixelArt, pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

test.setTimeout(150_000);
test.use({ viewport: { width: 1280, height: 1200 } });

type Colour = { getHexString(): string };
type Material = { color?: Colour; emissive?: Colour; emissiveIntensity?: number; opacity?: number };
interface SceneNode {
  name: string;
  visible: boolean;
  material?: Material | Material[];
  children: SceneNode[];
  matrixWorld: { elements: number[] };
  traverse(visit: (o: SceneNode) => void): void;
}
type SceneWindow = { __scenes: SceneNode[] };

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const PROPS = ["cup", "radio", "cookie-jar", "plant", "bell", "lamp", "vacuum", "clock", "blinds"] as const;
type Prop = (typeof PROPS)[number];
const TOGGLES: Prop[] = ["radio", "lamp", "blinds"];
const RETURNS: Prop[] = ["cup", "cookie-jar", "plant", "bell", "vacuum", "clock"];
const HINTS: Record<string, { x: number; y: number }> = {
  switch: { x: 314, y: 176 },
  cup: { x: 413, y: 155 },
  radio: { x: 356, y: 167 },
  "cookie-jar": { x: 389, y: 185 },
  clock: { x: 344, y: 143 },
  bell: { x: 425, y: 230 },
  blinds: { x: 512, y: 167 },
  plant: { x: 623, y: 305 },
  vacuum: { x: 575, y: 311 },
};

const canvas = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const lighting = (p: Page) => canvas(p).getAttribute(CAFE_LIGHTING.testAttr);
const drawCalls = async (p: Page) => Number(/draw calls (\d+)/.exec((await p.getByTestId(CAFE_TEST_IDS.stats).textContent()) ?? "")?.[1]);
const cursor = (p: Page) => p.evaluate(() => document.body.style.cursor);

async function open(page: Page) {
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
  await page.goto("/demo?view=cafe&stats");
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
  await page.getByTestId("replay-scrubber").evaluate((el) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "0");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(1500);
}

async function scanProps(page: Page) {
  return page.evaluate((names) => {
    const w = window as unknown as SceneWindow;
    const scene = w.__scenes[0];
    const find = (n: string) => {
      const found: SceneNode[] = [];
      scene.traverse((o: SceneNode) => {
        if (o.name === n) found.push(o);
      });
      return found[0];
    };
    const targets = [...names.map((n) => `prop-${n}`), "light-switch"];
    const outlines = targets.map((t) => ({ t, o: find(`${t}-outline`) }));
    const wrapper = document.querySelector('[data-testid="cafe-replay-canvas"]') as HTMLElement;
    const target = wrapper.querySelector("canvas") as HTMLCanvasElement;
    const box = target.getBoundingClientRect();
    const hits: Record<string, { x: number; y: number }[]> = {};
    for (let y = box.top + 2; y < box.bottom; y += 3) {
      for (let x = box.left + 2; x < box.right; x += 3) {
        target.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }));
        for (const { t, o } of outlines) if (o.visible) (hits[t] ??= []).push({ x, y });
      }
    }
    target.dispatchEvent(new PointerEvent("pointermove", { clientX: box.left + 1, clientY: box.top + 1, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    const out: Record<string, { x: number; y: number; count: number }> = {};
    for (const [t, list] of Object.entries(hits)) {
      const cx = list.reduce((a, b) => a + b.x, 0) / list.length;
      const cy = list.reduce((a, b) => a + b.y, 0) / list.length;
      const best = list.reduce((b, q) => (Math.hypot(q.x - cx, q.y - cy) < Math.hypot(b.x - cx, b.y - cy) ? q : b));
      out[t] = { x: best.x, y: best.y, count: list.length };
    }
    return out;
  }, [...PROPS]);
}

const snapshot = (page: Page, name: string) =>
  page.evaluate((n) => {
    const w = window as unknown as SceneWindow;
    const found: SceneNode[] = [];
    w.__scenes[0].traverse((o: SceneNode) => {
      if (o.name === n) found.push(o);
    });
    const group = found[0];
    const r = (v: number) => Math.round(v * 500) / 500 + 0;
    const rows: string[] = [];
    const walk = (o: SceneNode) => {
      if (!o.visible || /-(outline|hit)$/.test(o.name)) return;
      const mat = o.material && !Array.isArray(o.material) ? o.material : null;
      rows.push([o.matrixWorld.elements.map(r).join(","), mat?.color?.getHexString?.() ?? "", mat?.emissive?.getHexString?.() ?? "", mat?.emissiveIntensity ?? "", mat?.opacity ?? ""].join("|"));
      o.children.forEach(walk);
    };
    walk(group);
    return rows.join("\n");
  }, name);

const outlineState = (page: Page, name: string) =>
  page.evaluate((n) => {
    const w = window as unknown as SceneWindow;
    const found: SceneNode[] = [];
    w.__scenes[0].traverse((x: SceneNode) => {
      if (x.name === `${n}-outline`) found.push(x);
    });
    const material = found[0].material as Material;
    return { visible: found[0].visible, colour: material.color!.getHexString() };
  }, name);

const stray = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    const stuck: string[] = [];
    w.__scenes[0].traverse((o: SceneNode) => {
      if (/-outline$/.test(o.name) && o.visible) stuck.push(o.name);
    });
    return stuck;
  });

test.describe("clickable props on /demo?view=cafe", () => {
  let page: Page;
  let spots: Record<string, { x: number; y: number; count: number }>;
  let box: { x: number; y: number };
  const errors: string[] = [];
  const api: string[] = [];

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 1280, height: 1200 } });
    await forcePixelArt(page.context());
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) errors.push(m.text());
    });
    page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith("/api/")) api.push(u.pathname);
    });
    await page.clock.install({ time: Date.now() });
    await open(page);
    spots = await scanProps(page);
    const b = await canvas(page).locator("canvas").boundingBox();
    box = { x: b!.x, y: b!.y };
    console.log("PROP SPOTS", JSON.stringify(spots), "canvas origin", JSON.stringify(box));
  });
  test.afterAll(async () => {
    await page.close();
  });
  test.beforeEach(async () => {
    await page.mouse.move(box.x + 2, box.y + 2);
    await page.waitForTimeout(100);
  });

  test("every prop and the switch can be reached by the pointer", () => {
    for (const k of [...PROPS.map((p) => `prop-${p}`), "light-switch"]) expect(spots[k], `${k} unreachable`).toBeTruthy();
  });

  test("scanned positions are near the expected canvas pixels", () => {
    const names: Record<string, string> = { switch: "light-switch", cup: "prop-cup", radio: "prop-radio", "cookie-jar": "prop-cookie-jar", clock: "prop-clock", bell: "prop-bell", blinds: "prop-blinds", plant: "prop-plant", vacuum: "prop-vacuum" };
    const firm = ["cup", "bell", "blinds", "plant", "vacuum"];
    for (const [k, h] of Object.entries(HINTS)) {
      const s = spots[names[k]];
      const dx = s.x - box.x - h.x;
      const dy = s.y - box.y - h.y;
      console.log(`${k}: scanned ${Math.round(s.x - box.x)},${Math.round(s.y - box.y)} expected ${h.x},${h.y} (${s.count} samples)`);
      if (firm.includes(k)) expect(Math.hypot(dx, dy), `${k} far from expected`).toBeLessThan(60);
    }
  });

  for (const p of PROPS) {
    test(`${p}: hover shows a white outline and a pointer cursor, leaving resets both`, async () => {
      const s = spots[`prop-${p}`];
      expect(await cursor(page)).toBe("");
      await page.mouse.move(s.x, s.y, { steps: 4 });
      await expect.poll(() => outlineState(page, `prop-${p}`).then((o) => o.visible)).toBe(true);
      const o = await outlineState(page, `prop-${p}`);
      expect(o.colour).toBe("ffffff");
      expect(await cursor(page)).toBe("pointer");
      await page.mouse.move(box.x + 2, box.y + 2, { steps: 4 });
      await expect.poll(() => cursor(page)).toBe("");
      expect(await stray(page)).toEqual([]);
    });
  }

  const matrixOf = (row: string) => row.split("|")[0].split(",").map(Number);
  const rowGap = (a: string, b: string, index: number) => {
    const x = matrixOf(a.split("\n")[index]);
    const y = matrixOf(b.split("\n")[index]);
    return Math.hypot(...x.map((v, i) => v - y[i]));
  };
  const HOUR_ROW = 2;
  const MINUTE_ROW = 3;
  const CLOCK_DRIFT = 0.12;

  for (const p of RETURNS.filter((q) => q !== "clock")) {
    test(`${p}: click plays a reaction and it returns to rest`, async () => {
      const s = spots[`prop-${p}`];
      const rest = await snapshot(page, `prop-${p}`);
      await page.mouse.move(s.x, s.y, { steps: 3 });
      await page.mouse.click(s.x, s.y);
      let moved = false;
      for (let i = 0; i < 40 && !moved; i++) {
        await page.waitForTimeout(60);
        moved = (await snapshot(page, `prop-${p}`)) !== rest;
      }
      expect(moved, `${p} never changed after the click`).toBe(true);
      await expect.poll(() => snapshot(page, `prop-${p}`), { timeout: 6000, intervals: [200] }).toBe(rest);
    });
  }

  test("clock: click spins the hands and they settle back on the live time", async () => {
    const s = spots["prop-clock"];
    await page.clock.setSystemTime(new Date(Date.UTC(2026, 5, 15, 14, 10, 10)));
    await page.waitForTimeout(1500);
    const rest = await snapshot(page, "prop-clock");
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await page.mouse.click(s.x, s.y);
    let moved = false;
    for (let i = 0; i < 40 && !moved; i++) {
      await page.waitForTimeout(60);
      const now = await snapshot(page, "prop-clock");
      moved = rowGap(rest, now, MINUTE_ROW) > 0.3 || rowGap(rest, now, HOUR_ROW) > 0.05;
    }
    expect(moved, "the clock hands never spun after the click").toBe(true);
    await expect
      .poll(async () => {
        const now = await snapshot(page, "prop-clock");
        return Math.max(rowGap(rest, now, HOUR_ROW), rowGap(rest, now, MINUTE_ROW));
      }, { timeout: 6000, intervals: [200] })
      .toBeLessThan(CLOCK_DRIFT);
  });

  for (const p of TOGGLES) {
    test(`${p}: click changes state, a second click changes it back (blinds stay changed until clicked again)`, async () => {
      const s = spots[`prop-${p}`];
      const rest = await snapshot(page, `prop-${p}`);
      await page.mouse.move(s.x, s.y, { steps: 3 });
      await page.mouse.click(s.x, s.y);
      await expect.poll(() => snapshot(page, `prop-${p}`), { timeout: 5000 }).not.toBe(rest);
      await page.waitForTimeout(2500);
      const changed = await snapshot(page, `prop-${p}`);
      expect(changed, `${p} did not stay changed`).not.toBe(rest);
      await page.mouse.click(s.x, s.y);
      await expect.poll(() => snapshot(page, `prop-${p}`), { timeout: 6000, intervals: [200] }).toBe(rest);
    });
  }

  for (const button of ["left", "right"] as const) {
    test(`a ${button} click on a prop never selects a character or opens the character menu`, async () => {
      for (const p of PROPS) {
        const s = spots[`prop-${p}`];
        await page.mouse.move(s.x, s.y, { steps: 3 });
        await page.mouse.click(s.x, s.y, { button });
        await page.waitForTimeout(150);
        await expect(page.getByTestId(CAFE_MENU_TEST_IDS.menu), `${p} ${button} click opened the menu`).toHaveCount(0);
        await expect(page.getByTestId(CAFE_TEST_IDS.panel), `${p} ${button} click selected a character`).toHaveCount(0);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(100);
      }
      await page.waitForTimeout(2800);
    });
  }

  test("the light switch outline is white, its plate does not change on hover, and it still toggles day and night", async () => {
    const s = spots["light-switch"];
    const plate = () =>
      page.evaluate(() => {
        const w = window as unknown as SceneWindow;
        const found: SceneNode[] = [];
        w.__scenes[0].traverse((o: SceneNode) => {
          if (o.name === "light-switch-plate") found.push(o);
        });
        const material = found[0].material as Material;
        return { colour: material.color!.getHexString(), emissive: material.emissive!.getHexString() };
      });
    const before = await plate();
    await page.mouse.move(s.x, s.y, { steps: 4 });
    await expect.poll(() => outlineState(page, "light-switch").then((o) => o.visible)).toBe(true);
    expect((await outlineState(page, "light-switch")).colour).toBe("ffffff");
    expect(await plate()).toEqual(before);
    const start = await lighting(page);
    await page.mouse.click(s.x, s.y);
    await expect.poll(() => lighting(page)).not.toBe(start);
    await page.mouse.click(s.x, s.y);
    await expect.poll(() => lighting(page)).toBe(start);
  });

  test("draw calls stay under 70 at idle and while every prop reacts", async () => {
    const idle: number[] = [];
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(550);
      idle.push(await drawCalls(page));
    }
    for (const p of PROPS) {
      const s = spots[`prop-${p}`];
      await page.mouse.move(s.x, s.y, { steps: 2 });
      await page.mouse.click(s.x, s.y);
    }
    const busy: number[] = [];
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(450);
      busy.push(await drawCalls(page));
    }
    console.log(`MEASURED draw calls idle max ${Math.max(...idle)}, reacting max ${Math.max(...busy)}`);
    expect(Math.max(...idle)).toBeLessThan(70);
    expect(Math.max(...busy)).toBeLessThan(70);
    expect(Math.min(...idle)).toBeGreaterThan(0);
  });

  test("no request went to /api and no console error or warning appeared", () => {
    expect(api).toEqual([]);
    expect(errors).toEqual([]);
  });
});
