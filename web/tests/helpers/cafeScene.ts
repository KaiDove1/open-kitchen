import { expect, type Page } from "@playwright/test";

export const IGNORED_MESSAGES = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];

type Vec = { x: number; y: number; z: number; project(camera: unknown): Vec; constructor: new () => Vec };
type SceneNode = {
  scale: { x: number; y: number; z: number };
  position: { constructor: new () => Vec };
  geometry?: { boundingBox: { getCenter(target: Vec): Vec }; computeBoundingBox(): void };
  __r3f?: { root?: { getState(): { camera: { position: Vec }; size: { width: number; height: number } } }; handlers?: { onPointerOver?: unknown } };
  children?: SceneNode[];
  localToWorld(v: Vec): Vec;
  updateMatrixWorld(force: boolean): void;
  traverse(visit: (o: SceneNode) => void): void;
};
type SceneWindow = { __scenes: SceneNode[]; __pinTime: (ms: number, span?: number) => void };

export type AgentPoint = { x: number; z: number; sx: number; sy: number };

export function watchPage(page: Page) {
  const problems: string[] = [];
  const api: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED_MESSAGES.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api")) api.push(u.pathname);
  });
  return { problems, api };
}

export async function hookScenes(page: Page) {
  await page.addInitScript(() => {
    const target = new EventTarget();
    const w = window as unknown as {
      __scenes: unknown[];
      __THREE_DEVTOOLS__: EventTarget;
      __pinTime: (ms: number, span?: number) => void;
    };
    w.__scenes = [];
    const real = performance.now.bind(performance);
    const nativeRaf = window.requestAnimationFrame.bind(window);
    let sceneSeenAt: number | null = null;
    let pinned: { base: number; since: number; span: number } | null = null;
    performance.now = () => (pinned ? pinned.base + ((real() - pinned.since) % pinned.span) : real());
    window.requestAnimationFrame = (cb) => nativeRaf(() => cb(performance.now()));
    w.__pinTime = (ms, span = 2000) => {
      pinned = { base: (sceneSeenAt ?? real()) + ms, since: real(), span };
    };
    target.addEventListener("observe", (e) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.isScene) {
        if (sceneSeenAt === null) sceneSeenAt = real();
        w.__scenes.push(detail);
      }
    });
    w.__THREE_DEVTOOLS__ = target;
  });
}

export async function waitFrames(page: Page, count = 30) {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let left = n;
        const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    count,
  );
}

export async function openScenePage(page: Page, url: string) {
  await hookScenes(page);
  await page.goto(url);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await page.waitForFunction(() => (window as unknown as SceneWindow).__scenes.length > 0, undefined, { timeout: 40_000 });
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await waitFrames(page, 30);
}

export async function pinIdleDayTime(page: Page, ms: number, span = 2000) {
  await page.evaluate(([t, w]) => (window as unknown as SceneWindow).__pinTime(t, w), [ms, span]);
  await waitFrames(page, 20);
}

export async function agentPoints(page: Page): Promise<AgentPoint[]> {
  return page.evaluate(() => {
    const scenes = (window as unknown as SceneWindow).__scenes;
    const scene = scenes[scenes.length - 1];
    const state = scene.__r3f!.root!.getState();
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    scene.updateMatrixWorld(true);
    const out: { x: number; z: number; sx: number; sy: number }[] = [];
    scene.traverse((o) => {
      if (!o.__r3f?.handlers?.onPointerOver) return;
      if (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1) return;
      const c = new o.position.constructor();
      let holder = o;
      if (!o.geometry && o.children?.[0]) {
        holder = o.children[0];
      }
      if (o.geometry) {
        o.geometry.computeBoundingBox();
        o.geometry.boundingBox.getCenter(c);
      } else {
        c.y = 0.7;
      }
      holder.localToWorld(c);
      const world = { x: c.x, z: c.z };
      c.project(state.camera);
      out.push({ ...world, sx: box.left + ((c.x + 1) / 2) * box.width, sy: box.top + ((1 - c.y) / 2) * box.height });
    });
    return out;
  });
}

export function nearest(points: AgentPoint[], x: number, z: number, within: number): AgentPoint | null {
  let best: AgentPoint | null = null;
  let bestGap = within;
  for (const p of points) {
    const gap = Math.hypot(p.x - x, p.z - z);
    if (gap < bestGap) {
      best = p;
      bestGap = gap;
    }
  }
  return best;
}

export type Hsv = { h: number; s: number; v: number };

export function hueGap(a: number, b: number) {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

export function hexHue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

export async function sampleColour(page: Page, centre: { sx: number; sy: number }, half = 6): Promise<Hsv> {
  const clip = { x: Math.max(0, Math.round(centre.sx) - half), y: Math.max(0, Math.round(centre.sy) - half), width: half * 2 + 1, height: half * 2 + 1 };
  const png = await page.screenshot({ clip });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let best = { h: 0, s: 0, v: 0 };
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const s = max === 0 ? 0 : d / max;
      if (max < 0.35 || s <= best.s) continue;
      const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      best = { h: (h * 60 + 360) % 360, s, v: max };
    }
    return best;
  }, png.toString("base64"));
}
