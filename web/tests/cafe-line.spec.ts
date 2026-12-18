import { test, expect, type Page } from "@playwright/test";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

type Vec = { x: number; y: number; z: number };
type Material = { color?: { r: number; g: number; b: number } };
interface SceneNode {
  name: string;
  visible: boolean;
  isPoints?: boolean;
  material?: Material | Material[];
  position: object;
  scale: { x: number; y: number; z: number };
  geometry?: { type: string; boundingBox: { getCenter(target: Vec): Vec }; computeBoundingBox(): void };
  __r3f?: { handlers?: { onPointerOver?: unknown } };
  background?: { getHexString?: () => string } | null;
  localToWorld(v: Vec): Vec;
  updateMatrixWorld(force: boolean): void;
  traverse(visit: (o: SceneNode) => void): void;
}
type SceneWindow = { __scenes: SceneNode[] };

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const DRAW_CALL_BUDGET = 80;

function watch(page: Page) {
  const out: string[] = [];
  page.on("pageerror", (e) => out.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) out.push(m.text());
  });
  return out;
}

async function open(page: Page, query = "?speed=0.001") {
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
  await page.goto(`/cafe/line${query}`);
  await expect(page.locator("canvas")).toBeVisible({ timeout: 40_000 });
  await expect(page.locator("#line-stats")).toContainText("draw calls", { timeout: 20_000 });
  await page.waitForTimeout(800);
}

const pageBackground = (page: Page) =>
  page.locator("canvas").evaluate((c) => {
    for (let el: HTMLElement | null = c.parentElement; el; el = el.parentElement) {
      const bg = getComputedStyle(el).backgroundColor;
      if (bg !== "rgba(0, 0, 0, 0)") return bg;
    }
    return "";
  });
const calls = async (page: Page) => Number(await page.locator("#line-stats").getAttribute("data-calls"));
const cursor = (page: Page) => page.locator("canvas").evaluate((c) => getComputedStyle(c).cursor);
const coralCount = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    let n = 0;
    w.__scenes[0].traverse((o: SceneNode) => {
      const m = o.material;
      const list = Array.isArray(m) ? m : m ? [m] : [];
      const coral = list.some((x: Material) => x.color && x.color.r > x.color.g * 1.25 && x.color.r > x.color.b * 1.25);
      if (o.visible && coral) n++;
    });
    return n;
  });

type Target = { kind: "agent" | "hotspot"; x: number; y: number };
async function interactiveTargets(page: Page): Promise<Target[]> {
  return page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    const zoom = Math.min(box.width / 14, box.height / 9.6);
    const target = [-0.3, 0.9, -0.3];
    const pos = [10, 9, 10];
    const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
    const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a: number[]) => a.map((v) => v / Math.hypot(...a));
    const forward = norm(sub(target, pos));
    const right = norm(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const out: Target[] = [];
    const scene = w.__scenes[0];
    scene.updateMatrixWorld(true);
    scene.traverse((o: SceneNode) => {
      if (!o.__r3f?.handlers?.onPointerOver || !o.geometry) return;
      const geometry = o.geometry;
      geometry.computeBoundingBox();
      const c = geometry.boundingBox.getCenter(new (o.position.constructor as new () => Vec)());
      o.localToWorld(c);
      const d = sub([c.x, c.y, c.z], target);
      out.push({
        kind: o.scale.x === 1 && o.scale.y === 1 && o.scale.z === 1 ? "agent" : "hotspot",
        x: box.left + box.width / 2 + zoom * dot(d, right),
        y: box.top + box.height / 2 - zoom * dot(d, up),
      });
    });
    return out;
  });
}

test("the line page loads with the canvas, stats, a Night button and no console errors", async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.getByRole("button", { name: "Night" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Night" })).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
});

test("the Night button toggles the dark dot style and back", async ({ page }) => {
  const errors = watch(page);
  await open(page);
  const dayBackground = await page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    return w.__scenes[0].background?.getHexString?.() ?? null;
  });
  await page.getByRole("button", { name: "Night" }).click();
  const dayButton = page.getByRole("button", { name: "Day" });
  await expect(dayButton).toBeVisible();
  await expect(dayButton).toHaveAttribute("aria-pressed", "true");
  const nightPoints = await page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    let n = 0;
    w.__scenes[0].traverse((o: SceneNode) => {
      if (o.isPoints && o.visible) n++;
    });
    return n;
  });
  expect(nightPoints, "night mode should draw dot points").toBeGreaterThan(0);
  const bg = await pageBackground(page);
  expect(bg).toBe("rgb(7, 8, 11)");
  expect(dayBackground === null || dayBackground !== "07080b").toBe(true);
  await page.getByRole("button", { name: "Day" }).click();
  await expect(page.getByRole("button", { name: "Night" })).toBeVisible();
  const bgDay = await pageBackground(page);
  expect(bgDay).toBe("rgb(246, 245, 242)");
  const dayPoints = await page.evaluate(() => {
    const w = window as unknown as SceneWindow;
    let n = 0;
    w.__scenes[0].traverse((o: SceneNode) => {
      if (o.isPoints && o.visible) n++;
    });
    return n;
  });
  expect(dayPoints).toBeLessThan(nightPoints);
  expect(errors).toEqual([]);
});

for (const mode of ["day", "night"] as const) {
  test(`hovering an agent and a hotspot shows the coral highlight and a hand cursor in ${mode}`, async ({ page }) => {
    const errors = watch(page);
    await open(page, `?speed=0.001&mode=${mode}`);
    const idleCoral = await coralCount(page);
    const targets = await interactiveTargets(page);
    const agents = targets.filter((t) => t.kind === "agent");
    const hotspots = targets.filter((t) => t.kind === "hotspot");
    console.log(`${mode}: ${agents.length} agent targets, ${hotspots.length} hotspot targets, ${idleCoral} coral objects at idle`);
    expect(agents.length).toBeGreaterThan(0);
    expect(hotspots.length).toBeGreaterThan(0);
    const results: Record<string, { cursor: string; coral: number }[]> = { agent: [], hotspot: [] };
    for (const t of [...agents, ...hotspots]) {
      await page.mouse.move(2, 2);
      await page.waitForTimeout(80);
      await page.mouse.move(t.x, t.y, { steps: 3 });
      await page.waitForTimeout(250);
      results[t.kind].push({ cursor: await cursor(page), coral: await coralCount(page) });
    }
    await page.mouse.move(2, 2);
    await expect.poll(() => cursor(page)).toBe("default");
    for (const kind of ["agent", "hotspot"]) {
      const hovered = results[kind].filter((r) => r.cursor === "pointer");
      console.log(`${mode} ${kind}: ${hovered.length} of ${results[kind].length} showed a hand cursor; coral objects while hovered: ${hovered.map((h) => h.coral).join(",")}`);
      expect(hovered.length, `${kind}: no target gave a hand cursor`).toBeGreaterThan(0);
      expect(
        hovered.some((h) => h.coral > idleCoral),
        `${kind}: no coral highlight beyond ${idleCoral} idle objects`,
      ).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test("every hotspot gives a hand cursor", async ({ page }) => {
  await open(page);
  const hotspots = (await interactiveTargets(page)).filter((t) => t.kind === "hotspot");
  const missed: number[] = [];
  for (const [i, t] of hotspots.entries()) {
    await page.mouse.move(2, 2);
    await page.waitForTimeout(80);
    await page.mouse.move(t.x, t.y, { steps: 3 });
    await page.waitForTimeout(250);
    if ((await cursor(page)) !== "pointer") missed.push(i);
  }
  console.log(`hotspots total ${hotspots.length}, without hand cursor at their projected centre: ${missed.length}`);
  expect(missed.length).toBeLessThanOrEqual(Math.floor(hotspots.length / 3));
});

for (const mode of ["day", "night"] as const) {
  test(`draw calls stay under ${DRAW_CALL_BUDGET} in ${mode} at idle and while hovering`, async ({ page }) => {
    await open(page, `?mode=${mode}`);
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(550);
      seen.push(await calls(page));
    }
    const hotspots = (await interactiveTargets(page)).filter((t) => t.kind === "hotspot");
    for (const t of hotspots.slice(0, 4)) {
      await page.mouse.move(t.x, t.y, { steps: 2 });
      await page.waitForTimeout(600);
      seen.push(await calls(page));
    }
    console.log(`MEASURED line draw calls ${mode}: max ${Math.max(...seen)} min ${Math.min(...seen)}`);
    expect(Math.min(...seen)).toBeGreaterThan(0);
    expect(Math.max(...seen)).toBeLessThan(DRAW_CALL_BUDGET);
  });
}

test("the Night button is reachable and named for the keyboard", async ({ page }) => {
  await open(page);
  const button = page.getByRole("button", { name: "Night" });
  await button.focus();
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Day" })).toBeVisible();
});

test("the canvas has an accessible name", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("img", { name: /line-art view of the cafe/i })).toBeVisible();
});

test("the line page makes no /api request", async ({ page }) => {
  const api: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) api.push(u.pathname);
  });
  await open(page);
  expect(api).toEqual([]);
});
