import { test, expect, type Page } from "@playwright/test";
import { BUILDING_SIGNS, BUILDING_VISITORS, CAFE_BUILDING_IDS, CAFE_ROLE_LABELS, cafeBuildingDock, type CafeRole } from "../lib/contracts/cafe";
import { CAFE_ART, CAFE_LINE_TINT } from "../lib/contracts/cafeLook";
import { CAFE_MENU_TEST_IDS } from "../lib/contracts/cafeMenu";
import { buildIdleDay } from "../lib/cafe/idleDay";
import { placementAt } from "../lib/cafe/placement";
import { buildCafeTimeline, cafeFrameAt } from "../lib/cafe/cafeTimeline";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { buildTimeline } from "../lib/replay/timeline";
import { seatPoint } from "../lib/cafe/tripRoute";
import { TOOL_BUILDING_SITES } from "../lib/cafe/layout";
import { LINE_STYLE } from "../lib/cafe/lineStyle";
import { cafeBuildingAccent, cafeRoleColor } from "../lib/theme";
import { agentPoints, hexHue, hueGap, nearest, openScenePage, pinIdleDayTime, sampleColour, waitFrames, watchPage } from "./helpers/cafeScene";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

const DOCKED_AT_MS = 11800;
const WEB_VISITORS = BUILDING_VISITORS.web;
const day = buildIdleDay();
const demoCafe = buildCafeTimeline(DEMO_BUNDLE, buildTimeline(DEMO_BUNDLE.events), 1);
const roleLabel = (role: CafeRole) => CAFE_ROLE_LABELS[role];

const idleThroughout = (role: CafeRole) => {
  for (let t = 11500; t <= 14400; t += 250) {
    if (cafeFrameAt(day.cafe, t).characters.find((c) => c.role === role)!.state !== "idle") return false;
  }
  return true;
};
const SEATED_IDLE = (Object.keys(CAFE_ROLE_LABELS) as CafeRole[]).filter(idleThroughout);

async function useTint(page: Page, tint: "grey" | "colour") {
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [CAFE_LINE_TINT.storageKey, tint]);
}

async function dockedPoint(page: Page, role: (typeof WEB_VISITORS)[number]) {
  const dock = cafeBuildingDock(TOOL_BUILDING_SITES.web, role);
  const found = nearest(await agentPoints(page), dock[0], dock[2], 0.5);
  expect(found, `${role} stands at its Web dock`).not.toBeNull();
  return found!;
}

async function openDocked(page: Page, art: "line" | "pixel" = "line") {
  await openScenePage(page, `/cafe?art=${art}`);
  await pinIdleDayTime(page, DOCKED_AT_MS);
}

async function openFrozenDocked(page: Page) {
  await openScenePage(page, "/cafe?art=line");
  const weather = cafeBuildingDock(TOOL_BUILDING_SITES.weather, "forecaster");
  const square = cafeBuildingDock(TOOL_BUILDING_SITES.square, "analyst");
  for (const at of [15000, 14800, 15200, 14600, 15400, 15000]) {
    await pinIdleDayTime(page, at, 50);
    const points = await agentPoints(page);
    if (nearest(points, weather[0], weather[2], 0.3) && nearest(points, square[0], square[2], 0.3)) return;
  }
  throw new Error("the idle day could not be held with every visitor standing at a dock");
}

test.describe("the four signs", () => {
  const urls = ["/cafe?art=line", "/cafe?art=pixel", "/demo?view=cafe&art=line", "/demo?view=cafe&art=pixel"];
  for (const url of urls) {
    test(`${url}: all four signs show and none lies over the room floor`, async ({ page }) => {
      const { problems } = watchPage(page);
      await openScenePage(page, url);
      const result = await page.evaluate((ids) => {
        type V = { x: number; y: number; z: number; project(camera: unknown): V; constructor: new () => V };
        type Node = { __r3f?: { root?: { getState(): { camera: { position: V }; size: unknown } } } };
        const scenes = (window as unknown as { __scenes: Node[] }).__scenes;
        const camera = scenes[scenes.length - 1].__r3f!.root!.getState().camera;
        const canvasBox = document.querySelector("canvas")!.getBoundingClientRect();
        const corner = (x: number, z: number) => {
          const v = new camera.position.constructor();
          v.x = x;
          v.y = 0;
          v.z = z;
          v.project(camera);
          return [canvasBox.left + ((v.x + 1) / 2) * canvasBox.width, canvasBox.top + ((1 - v.y) / 2) * canvasBox.height];
        };
        const quad = [corner(-5.5, -3.5), corner(5.5, -3.5), corner(5.5, 3.5), corner(-5.5, 3.5)];
        const inside = (px: number, py: number) => {
          let sign = 0;
          for (let i = 0; i < 4; i++) {
            const [ax, ay] = quad[i];
            const [bx, by] = quad[(i + 1) % 4];
            const cross = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
            if (cross === 0) continue;
            if (sign === 0) sign = Math.sign(cross);
            else if (sign !== Math.sign(cross)) return false;
          }
          return true;
        };
        return ids.map((id) => {
          const el = document.querySelector(`[data-testid="cafe-sign-${id}"]`) as HTMLElement | null;
          if (!el) return { id, shown: false, over: false, onCanvas: false, text: "" };
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          return {
            id,
            shown: getComputedStyle(el).display !== "none" && r.width > 0,
            over: inside(cx, cy),
            onCanvas: cx > canvasBox.left && cx < canvasBox.right && cy > canvasBox.top && cy < canvasBox.bottom,
            text: el.textContent ?? "",
          };
        });
      }, CAFE_BUILDING_IDS as unknown as string[]);
      for (const sign of result) {
        expect(sign.shown, `${sign.id} sign is on the page`).toBe(true);
        expect(sign.onCanvas, `${sign.id} sign is on the canvas`).toBe(true);
        expect(sign.over, `${sign.id} sign centre is over the room floor`).toBe(false);
        expect(sign.text).toBe(BUILDING_SIGNS[sign.id as keyof typeof BUILDING_SIGNS]);
      }
      expect(problems).toEqual([]);
    });
  }
});

test.describe("docked robots", () => {
  test("/cafe line: scouts 1-3 and the menu agent stand at their own Web docks, and each opens its own menu on left and right click, 4 of 4", async ({ page }) => {
    await openFrozenDocked(page);
    const menu = page.getByTestId(CAFE_MENU_TEST_IDS.menu);
    let opened = 0;
    for (const role of WEB_VISITORS) {
      for (const button of ["left", "right"] as const) {
        const at = await dockedPoint(page, role);
        await page.mouse.click(at.sx, at.sy, { button });
        await expect(menu, `${button} click on ${role}`).toBeVisible();
        await expect(menu).toHaveAccessibleName(`Actions for ${roleLabel(role)}`);
        await page.keyboard.press("Escape");
        await expect(menu).toHaveCount(0);
      }
      opened++;
    }
    expect(opened).toBe(4);
  });

  test("/demo pixel: robots docked at the same building stand on different spots, none within 0.7 m of another", async ({ page }) => {
    const settled = (t: number) =>
      cafeFrameAt(demoCafe, t).characters.filter((c) => c.destination && c.leg && !placementAt(c, t).moving && placementAt(c, t).atSeat === false);
    let bestMs = 0;
    let best: string[] = [];
    for (let t = 0; t <= demoCafe.durationMs; t += 250) {
      const group = settled(t);
      const byBuilding = new Map<string, string[]>();
      for (const c of group) byBuilding.set(c.destination!, [...(byBuilding.get(c.destination!) ?? []), c.role]);
      for (const roles of byBuilding.values()) {
        if (roles.length > best.length) {
          best = roles;
          bestMs = t;
        }
      }
    }
    test.skip(best.length < 2, "the demo never has two robots at one building");
    await openScenePage(page, "/demo?view=cafe&art=pixel");
    await page.getByTestId("replay-speed-1").click();
    const play = page.getByTestId("replay-play");
    if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
    await page.getByTestId("replay-scrubber").evaluate((el, v) => {
      const input = el as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, bestMs);
    await waitFrames(page, 30);
    const points = await agentPoints(page);
    const frame = cafeFrameAt(demoCafe, bestMs);
    const spots = best.map((role) => {
      const c = frame.characters.find((x) => x.role === role)!;
      const place = placementAt(c, bestMs);
      const hit = nearest(points, place.x, place.z, 0.5);
      expect(hit, `${role} stands at its dock in the picture`).not.toBeNull();
      return hit!;
    });
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThanOrEqual(0.7);
      }
    }
  });
});

test.describe("robot colour by day", () => {
  for (const tint of ["grey", "colour"] as const) {
    test(`${tint}: every docked robot glows in its building's accent colour`, async ({ page }) => {
      await useTint(page, tint);
      await openDocked(page);
      await expect(page.locator(`[${CAFE_LINE_TINT.testAttr}]`)).toHaveAttribute(CAFE_LINE_TINT.testAttr, tint);
      const accent = hexHue(cafeBuildingAccent.web);
      for (const role of WEB_VISITORS) {
        await expect
          .poll(
            async () => {
              const colour = await sampleColour(page, await dockedPoint(page, role));
              return colour.s > 0.2 ? Math.round(hueGap(colour.h, accent)) : 360;
            },
            { message: `${role} chest hue is the Web accent`, timeout: 15_000 },
          )
          .toBeLessThanOrEqual(20);
      }
    });
  }

  test("grey: a seated idle robot's chest is not the accent colour", async ({ page }) => {
    await useTint(page, "grey");
    await openDocked(page);
    expect(SEATED_IDLE.length).toBeGreaterThanOrEqual(2);
    const accent = hexHue(LINE_STYLE.accent);
    const points = await agentPoints(page);
    for (const role of SEATED_IDLE) {
      const seat = seatPoint(role);
      const at = nearest(points, seat.x, seat.z, 1.2);
      expect(at, `${role} is at its seat`).not.toBeNull();
      const colour = await sampleColour(page, at!);
      expect(colour.s < 0.2 || hueGap(colour.h, accent) > 20, `${role} hue ${colour.h.toFixed(0)} sat ${colour.s.toFixed(2)}`).toBe(true);
    }
  });

  test("colour: three seated idle robots show their own role colour within 30 degrees of hue", async ({ page }) => {
    await useTint(page, "colour");
    await openDocked(page);
    const points = await agentPoints(page);
    let matches = 0;
    const seen: string[] = [];
    for (const role of SEATED_IDLE) {
      const seat = seatPoint(role);
      const at = nearest(points, seat.x, seat.z, 1.2);
      if (!at) continue;
      const colour = await sampleColour(page, at);
      const gap = hueGap(colour.h, hexHue(cafeRoleColor[role as keyof typeof cafeRoleColor]));
      seen.push(`${role}: ${colour.h.toFixed(0)} vs ${hexHue(cafeRoleColor[role as keyof typeof cafeRoleColor]).toFixed(0)}`);
      if (colour.s > 0.15 && gap <= 30) matches++;
    }
    expect(matches, seen.join("; ")).toBeGreaterThanOrEqual(3);
    expect(CAFE_ART.testAttr).toBe("data-art");
  });
});
