import { test, expect, type Page } from "@playwright/test";
import { CAFE_LIGHTING } from "../lib/contracts/cafeLook";
import { CAFE_TEST_IDS, MISSION_STEP_IDS, missionBoardSummary, missionStepLine, missionStepsDone, type MissionBoardState } from "../lib/contracts/cafe";
import { REPLAY_TEXT } from "../lib/contracts/replay";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { MISSION_STATUS_LIGHTS, MISSION_STEP_COLOURS, buildMissionBoards } from "../lib/cafe/missionBoard";
import { MISSION_BOARD, missionLampX } from "../lib/cafe/layout";
import { WALL_MAP_PIN_LIFT, WALL_MAP_PIN_RADIUS, wallPoint } from "../lib/cafe/wallMap";
import { buildTimeline, visibleCount } from "../lib/replay/timeline";
import { replayMapColor } from "../lib/theme";
import { LINE_STYLE } from "../lib/cafe/lineStyle";
import { hexHue, hueGap, openScenePage, waitFrames, watchPage } from "./helpers/cafeScene";

test.setTimeout(120_000);
test.use({ viewport: { width: 1280, height: 900 } });

const events = DEMO_BUNDLE.events;
const timeline = buildTimeline(events);
const boards = buildMissionBoards(DEMO_BUNDLE);
const boardAt = (ms: number) => boards[visibleCount(timeline, ms)];
const retryAt = events.findIndex((e) => e.type === "handoff" && e.handoffFrom === "checker" && e.handoffTo === "drafter");
const redraftAt = events.findIndex((e, i) => i > retryAt && e.type === "task_started" && e.agent === "drafter");
const requestedAt = events.findIndex((e) => e.type === "approval_requested");
const END = timeline.replayMs.at(-1)!;
const MOMENTS = [
  { name: "start", ms: 0 },
  { name: "first draft under check", ms: timeline.replayMs[retryAt - 1] },
  { name: "sent back", ms: timeline.replayMs[redraftAt] },
  { name: "waiting for the owner", ms: timeline.replayMs[requestedAt] },
  { name: "end", ms: END },
  { name: "seek back to sent back", ms: timeline.replayMs[redraftAt] },
];

type Art = "line" | "pixel";
type Spot = { sx: number; sy: number };

async function openStill(page: Page, art: Art) {
  await openScenePage(page, `/demo?view=cafe&art=${art}`);
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  await expect(async () => {
    if ((await play.textContent()) === REPLAY_TEXT.pause) await play.click();
    await expect(play).toHaveText(REPLAY_TEXT.play, { timeout: 1000 });
  }).toPass({ timeout: 15000 });
}

async function seek(page: Page, ms: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, v) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, ms);
  await expect(page.getByTestId("replay-position")).toHaveText(`${visibleCount(timeline, ms)} of ${events.length} events shown`);
  await waitFrames(page, 20);
}

async function screenPoints(page: Page, world: number[][]): Promise<Spot[]> {
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await waitFrames(page, 5);
  return page.evaluate((points) => {
    type V = { x: number; y: number; z: number; set(x: number, y: number, z: number): V; project(c: unknown): V };
    type Scene = { position: { constructor: new () => V }; __r3f: { root: { getState(): { camera: unknown } } } };
    const scenes = (window as unknown as { __scenes: Scene[] }).__scenes;
    const scene = scenes[scenes.length - 1];
    const camera = scene.__r3f.root.getState().camera;
    const box = document.querySelector("canvas")!.getBoundingClientRect();
    return points.map(([x, y, z]) => {
      const v = new scene.position.constructor().set(x, y, z).project(camera);
      return { sx: box.left + ((v.x + 1) / 2) * box.width, sy: box.top + ((1 - v.y) / 2) * box.height };
    });
  }, world);
}

async function pixels(page: Page, spots: Spot[]): Promise<number[][]> {
  const png = await page.screenshot();
  return page.evaluate(async ({ b64, at }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0);
    return at.map((p) => Array.from(ctx.getImageData(Math.round(p.sx), Math.round(p.sy), 1, 1).data.slice(0, 3)));
  }, { b64: png.toString("base64"), at: spots });
}

const NEAR = [-3, -2, -1, 0, 1, 2, 3];

async function patches(page: Page, spots: Spot[]): Promise<number[][][]> {
  const size = NEAR.length * NEAR.length;
  const all = await pixels(page, spots.flatMap((p) => NEAR.flatMap((dx) => NEAR.map((dy) => ({ sx: p.sx + dx, sy: p.sy + dy })))));
  return spots.map((_, i) => all.slice(i * size, (i + 1) * size));
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const toHex = (c: number[]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

async function expectLamps(page: Page, board: MissionBoardState, label: string) {
  const { lamp, strip, faceZ } = MISSION_BOARD;
  const low = lamp.y - lamp.height * 0.3;
  const world = [...MISSION_STEP_IDS.map((_, i) => [missionLampX(i), low, faceZ]), [strip.x, strip.y, faceZ]];
  const near = await patches(page, await screenPoints(page, world));
  const closest = (i: number, hex: string) => near[i].reduce((best, c) => (distance(c, rgb(hex)) < distance(best, rgb(hex)) ? c : best));
  const centre = (i: number) => near[i][(near[i].length - 1) / 2];
  MISSION_STEP_IDS.forEach((id, i) => {
    const state = board.steps[id];
    if (state === "todo") {
      for (const [other, colour] of Object.entries(MISSION_STEP_COLOURS)) {
        if (other !== "todo") expect(distance(centre(i), rgb(colour)), `${label}: ${id} should be unlit, is ${toHex(centre(i))}`).toBeGreaterThan(40);
      }
    } else {
      expect(distance(closest(i, MISSION_STEP_COLOURS[state]), rgb(MISSION_STEP_COLOURS[state])), `${label}: ${id} ${state}, drawn ${toHex(centre(i))}`).toBeLessThan(40);
    }
  });
  if (board.status !== "queued") {
    expect(distance(centre(near.length - 1), rgb(MISSION_STATUS_LIGHTS[board.status])), `${label}: strip drawn ${toHex(centre(near.length - 1))}`).toBeLessThan(40);
  }
}

async function expectText(page: Page, board: MissionBoardState) {
  const text = page.getByTestId(CAFE_TEST_IDS.missionBoard);
  await expect(text).toHaveCount(1);
  await expect(text.locator("p")).toHaveText(missionBoardSummary(board));
  await expect(text.locator("li")).toHaveText(MISSION_STEP_IDS.map((id) => missionStepLine(id, board.steps[id])));
}

test("the moments chosen from the demo really differ", () => {
  const done = MOMENTS.map((m) => missionStepsDone(boardAt(m.ms)));
  expect(done[0]).toBe(0);
  expect(done[2]).toBeLessThan(done[1]);
  expect(done[4]).toBe(MISSION_STEP_IDS.length);
  expect(done[5]).toBe(done[2]);
});

for (const art of ["pixel", "line"] as const) {
  test(`${art} replay: the lamps and the text follow the clock, forward and back`, async ({ page }) => {
    const { problems, api } = watchPage(page);
    await openStill(page, art);
    for (const moment of MOMENTS) {
      await seek(page, moment.ms);
      await expectText(page, boardAt(moment.ms));
      await expectLamps(page, boardAt(moment.ms), `${art}, ${moment.name}`);
    }
    const outside = await page.getByTestId(CAFE_TEST_IDS.missionBoard).evaluate((el) => el.closest("[role=img]") === null);
    expect(outside, "the board text must not sit inside the role=img canvas wrapper").toBe(true);
    expect(api).toEqual([]);
    expect(problems).toEqual([]);
  });

  test(`${art} replay at night: the lamps still show their state colours`, async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, "night"), CAFE_LIGHTING.storageKey);
    await openStill(page, art);
    await expect(page.locator(`[${CAFE_LIGHTING.testAttr}="night"]`).first()).toBeVisible();
    for (const moment of MOMENTS) {
      await seek(page, moment.ms);
      await expectLamps(page, boardAt(moment.ms), `${art} night, ${moment.name}`);
    }
  });

  test(`${art} replay at 390 px: the whole board is inside the canvas and lit`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStill(page, art);
    await seek(page, END);
    const { case: box } = MISSION_BOARD;
    const [left, right] = await screenPoints(page, [-1, 1].map((s) => [box.centre[0] + (s * box.width) / 2, box.centre[1], box.centre[2]]));
    const canvas = (await page.locator("canvas").boundingBox())!;
    expect(left.sx).toBeGreaterThanOrEqual(canvas.x);
    expect(right.sx).toBeLessThanOrEqual(canvas.x + canvas.width);
    await expectLamps(page, boardAt(END), `${art} 390 px`);
  });
}

test("/cafe in line art has the board in words; in pixel art, where no mission plays, it has none", async ({ page }) => {
  await page.goto("/cafe?art=line");
  await expect(page.getByTestId(CAFE_TEST_IDS.missionBoard)).toHaveCount(1, { timeout: 40_000 });
  await expect(page.getByTestId(CAFE_TEST_IDS.missionBoard)).toContainText("steps done");
  await page.goto("/cafe?art=pixel");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 40_000 });
  await expect(page.getByTestId(CAFE_TEST_IDS.missionBoard)).toHaveCount(0);
});

const places = [...new Map(DEMO_BUNDLE.pins.filter((p) => p.city).map((p) => [p.city, p])).values()].map((p) => p.city);

for (const art of ["pixel", "line"] as const) {
  for (const width of [1280, 390]) {
    test(`${art} replay at ${width} px: the wall map shows the demo's ${places.length} places as separate pins`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await openStill(page, art);
      await seek(page, END);
      const { placePin } = await import("../lib/replay/cities");
      const at = DEMO_BUNDLE.pins
        .map((p) => placePin(p))
        .filter((p) => p.x !== null && p.y !== null);
      const unique = [...new Map(at.map((p) => [`${p.x},${p.y}`, p])).values()];
      expect(unique).toHaveLength(places.length);
      const spots = await screenPoints(page, unique.map((p) => wallPoint(p.x!, p.y!, WALL_MAP_PIN_LIFT)));
      const pinHue = hexHue(art === "pixel" ? replayMapColor.pin : LINE_STYLE.accent);
      const isPin = (c: number[]) => {
        const max = Math.max(...c);
        return max > 90 && (max - Math.min(...c)) / max > 0.4 && hueGap(hexHue(toHex(c)), pinHue) < 20;
      };
      const near = await patches(page, spots);
      near.forEach((patch, i) => expect(patch.some(isPin), `pin ${places[i]} is not drawn at its place`).toBe(true));
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          const between = Array.from({ length: 19 }, (_, k) => ({
            sx: spots[i].sx + ((spots[j].sx - spots[i].sx) * (k + 1)) / 20,
            sy: spots[i].sy + ((spots[j].sy - spots[i].sy) * (k + 1)) / 20,
          }));
          const line = await pixels(page, between);
          expect(line.some((c) => !isPin(c)), `${places[i]} and ${places[j]} run together (radius ${WALL_MAP_PIN_RADIUS} m)`).toBe(true);
        }
      }
    });
  }
}
