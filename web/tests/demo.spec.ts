import { test, expect, type Page } from "@playwright/test";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { DEMO_TEST_IDS, DEMO_TEXT, demoCostText, demoPagePath } from "../lib/contracts/demo";
import { CAFE_ROLES, CAFE_TEST_IDS, CAFE_TEXT, cafeStaffTestId } from "../lib/contracts/cafe";
import { REPLAY_LIMITS, REPLAY_TEXT } from "../lib/contracts/replay";
import { BUBBLE_ATTR } from "../lib/cafe/bubblePlace";
import { buildCafeTimeline, cafeFrameAt } from "../lib/cafe/cafeTimeline";
import { placementAt } from "../lib/cafe/placement";
import { buildTimeline, visibleCount } from "../lib/replay/timeline";
import { agentPoints, nearest, openScenePage, waitFrames } from "./helpers/cafeScene";

// Step 13 (D-042): the public /demo page. Made-up demo data only. Needs the dev server on 3000 (the page itself needs
// no database). The production check is tests/demo-production.spec.ts.
test.setTimeout(90_000);

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const TOTAL = DEMO_BUNDLE.events.length;

function watch(page: Page) {
  const problems: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  return { problems, requests };
}
const position = (page: Page) => page.getByTestId("replay-position");

test("loads with no console errors; heading, banner and status line", async ({ page }) => {
  const { problems } = watch(page);
  await page.goto(demoPagePath());
  await expect(page.getByTestId(DEMO_TEST_IDS.page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 2, name: `${REPLAY_TEXT.title}: ${DEMO_BUNDLE.mission.title}` })).toBeVisible();
  await expect(page.getByTestId("replay-title")).toHaveText(`${REPLAY_TEXT.title}: ${DEMO_BUNDLE.mission.title}`);
  const banner = page.getByTestId(DEMO_TEST_IDS.banner);
  await expect(banner).toHaveText(DEMO_TEXT.banner);
  await expect(banner).toHaveAttribute("role", "note");
  await expect(page.getByRole("note", { name: DEMO_TEXT.bannerLabel })).toBeVisible();
  await expect(page.getByTestId("replay-no-model")).toHaveText(REPLAY_TEXT.noModelCalls);
  expect(problems).toEqual([]);
});

test("the mission was approved by the owner: that line shows, the waiting and not-finished lines do not", async ({ page }) => {
  await page.goto(demoPagePath());
  await expect(page.getByTestId(DEMO_TEST_IDS.ownerApproved)).toHaveText(DEMO_TEXT.ownerApproved);
  await expect(page.getByTestId(DEMO_TEST_IDS.waitingForOwner)).toHaveCount(0);
  await expect(page.getByText(DEMO_TEXT.waitingForOwner)).toHaveCount(0);
  await expect(page.getByTestId("replay-not-finished")).toHaveCount(0);
  await expect(page.getByTestId("replay-truncated")).toHaveCount(0);
});

test("the cost line shows this mission's cost ($0.00) and the real figures; the player's Cost fact is off in both views", async ({ page }) => {
  await page.goto(demoPagePath());
  const cost = page.getByTestId(DEMO_TEST_IDS.cost);
  await expect(cost).toHaveText(demoCostText(DEMO_BUNDLE.mission.costUsd));
  await expect(cost).toContainText("$0.00");
  await expect(page.getByTestId("replay-title")).toBeVisible();
  // the player's own "Cost $x.xxxx" fact is off (the feed's task summaries may say "($0.0000)", so no "no $ anywhere")
  expect(await page.locator("body").innerText()).not.toMatch(/Cost \$/);
  await page.goto(demoPagePath("cafe"));
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
  await expect(page.getByTestId(DEMO_TEST_IDS.cost)).toHaveText(demoCostText(DEMO_BUNDLE.mission.costUsd));
  expect(await page.locator("body").innerText()).not.toMatch(/Cost \$/);
});

test("played to the end, the feed's last event is the owner's", async ({ page }) => {
  await page.goto(demoPagePath());
  await expect(position(page)).toHaveText(`${TOTAL} of ${TOTAL} events shown`, { timeout: 60_000 });
  const events = page.getByTestId("replay-event");
  await expect(events).toHaveCount(TOTAL);
  await expect(events.last()).toContainText("Owner");
});

test("no request to /api over load and playback, in either view", async ({ page }) => {
  const { requests } = watch(page);
  await page.goto(demoPagePath());
  await expect(position(page)).toContainText(`of ${TOTAL} events shown`);
  await expect(position(page)).toHaveText(`${TOTAL} of ${TOTAL} events shown`, { timeout: 60_000 });
  await page.goto(demoPagePath("cafe"));
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible();
  await expect(position(page)).toHaveText(`${TOTAL} of ${TOTAL} events shown`, { timeout: 60_000 });
  expect(requests.filter((p) => p.startsWith("/api"))).toEqual([]);
  expect(requests.length).toBeGreaterThan(0); // the listener saw the page's own requests
});

test("no link to /ops anywhere, in either view", async ({ page }) => {
  await page.goto(demoPagePath());
  await expect(page.getByTestId("replay-title")).toBeVisible();
  await expect(page.locator('a[href^="/ops"]')).toHaveCount(0);
  await page.getByRole("button", { name: CAFE_TEXT.cafeView }).click();
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
  await expect(page.locator('a[href^="/ops"]')).toHaveCount(0);
  await expect(page.locator('a[href*="/ops/"]')).toHaveCount(0);
});

test("the toggle switches between ops and cafe views; ?view=cafe opens the cafe", async ({ page }) => {
  await page.goto(demoPagePath());
  const toggle = page.getByTestId(CAFE_TEST_IDS.viewToggle);
  const opsBtn = toggle.getByRole("button", { name: CAFE_TEXT.opsView });
  const cafeBtn = toggle.getByRole("button", { name: CAFE_TEXT.cafeView });
  await expect(opsBtn).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("replay-map")).toBeVisible();
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toHaveCount(0);
  await cafeBtn.click();
  await expect(cafeBtn).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible();
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
  await opsBtn.click();
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toHaveCount(0);
  await expect(page.getByTestId("replay-map")).toBeVisible();

  await page.goto("/demo?view=cafe");
  await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible();
  await expect(page.locator(`[data-testid="${CAFE_TEST_IDS.canvas}"] canvas`)).toBeVisible();
  const list = page.getByTestId(CAFE_TEST_IDS.staffList);
  await expect(list).toBeVisible();
  for (const role of CAFE_ROLES) await expect(page.getByTestId(cafeStaffTestId(role))).toBeVisible();
});

test("plays to the end in the ops view and the pause button reads Play again", async ({ page }) => {
  await page.goto(demoPagePath());
  await expect(position(page)).toHaveText(`${TOTAL} of ${TOTAL} events shown`, { timeout: 60_000 });
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.play);
  await expect(page.getByTestId("replay-pin")).not.toHaveCount(0);
  // restart plays again from the start
  await page.getByTestId("replay-restart").click();
  await expect(page.getByTestId("replay-play")).toHaveText(REPLAY_TEXT.pause);
});

test("cafe view: on the telegram call the manager walks to the phone booth, stands there, then walks back", async ({ page }) => {
  const tl = buildTimeline(DEMO_BUNDLE.events);
  const cafe = buildCafeTimeline(DEMO_BUNDLE, tl, 1);
  const call = DEMO_BUNDLE.events.findIndex((e) => e.tool === "telegram" && e.type === "tool_call");
  expect(call).toBeGreaterThan(0);
  const callMs = tl.replayMs[call];
  const managerAt = (t: number) => {
    const c = cafeFrameAt(cafe, t).characters.find((x) => x.role === "manager")!;
    return { ...placementAt(c, t), destination: c.destination, leg: c.leg };
  };
  const walking = callMs + REPLAY_LIMITS.phoneWalkMs / 2;
  const atBooth = callMs + REPLAY_LIMITS.phoneWalkMs + REPLAY_LIMITS.phonePauseMs / 2;
  const home = tl.replayMs[call + 1] + REPLAY_LIMITS.phoneWalkMs;
  expect(managerAt(walking)).toMatchObject({ destination: "phone", moving: true });
  expect(managerAt(atBooth)).toMatchObject({ moving: false, atSeat: false, leg: { to: "phone" } });
  expect(managerAt(home)).toMatchObject({ atSeat: true });

  await openScenePage(page, `${demoPagePath("cafe")}&art=pixel`);
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  if ((await play.textContent()) === REPLAY_TEXT.pause) await play.click();
  await expect(play).toHaveText(REPLAY_TEXT.play);
  for (const t of [walking, atBooth, home]) {
    await page.getByTestId("replay-scrubber").evaluate((el, v) => {
      const input = el as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, t);
    const want = managerAt(t);
    await expect
      .poll(async () => {
        await waitFrames(page, 5);
        return nearest(await agentPoints(page), want.x, want.z, 0.5) !== null;
      }, { message: `manager drawn at its ${t} ms spot`, timeout: 15_000 })
      .toBe(true);
  }
});

async function openStillDemo(page: Page, art: "pixel" | "line") {
  await openScenePage(page, `${demoPagePath("cafe")}&art=${art}`);
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  await expect(async () => {
    if ((await play.textContent()) === REPLAY_TEXT.pause) await play.click();
    await expect(play).toHaveText(REPLAY_TEXT.play, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

async function bubbleNow(page: Page) {
  return page.getByTestId(CAFE_TEST_IDS.canvas).evaluate((wrapper, attr) => {
    const node = wrapper.querySelector<HTMLElement>(`:scope > [${attr}]`);
    if (!node || node.style.opacity !== "1") return { shown: false as const };
    const box = node.getBoundingClientRect();
    const room = wrapper.querySelector("canvas")!.getBoundingClientRect();
    const slack = 0.5;
    const spill = [
      ["left", room.left - box.left],
      ["top", room.top - box.top],
      ["right", box.right - room.right],
      ["bottom", box.bottom - room.bottom],
      ["cut text across", node.scrollWidth - node.clientWidth],
      ["cut text down", node.scrollHeight - node.clientHeight],
    ].filter(([, by]) => (by as number) > slack);
    return { shown: true as const, text: node.textContent, spill };
  }, BUBBLE_ATTR);
}

for (const art of ["pixel", "line"] as const) {
  for (const width of [1280, 390]) {
    test(`${art} cafe at ${width} px: every speech bubble stays inside the canvas`, async ({ page }) => {
      test.setTimeout(240_000);
      const tl = buildTimeline(DEMO_BUNDLE.events);
      const cafe = buildCafeTimeline(DEMO_BUNDLE, tl, 1);
      const call = DEMO_BUNDLE.events.findIndex((e) => e.tool === "telegram" && e.type === "tool_call");
      const phone = [
        tl.replayMs[call] + REPLAY_LIMITS.phoneWalkMs / 2,
        tl.replayMs[call] + REPLAY_LIMITS.phoneWalkMs + REPLAY_LIMITS.phonePauseMs / 2,
      ];
      for (const t of phone) expect(cafeFrameAt(cafe, t).bubble?.role).toBe("manager");
      const longest = CAFE_ROLES.flatMap((role) => {
        const said = tl.replayMs
          .map((ms) => ({ ms, bubble: cafeFrameAt(cafe, ms).bubble }))
          .filter((m) => m.bubble?.role === role)
          .sort((a, b) => b.bubble!.text.length - a.bubble!.text.length);
        return said.slice(0, 1).map((m) => m.ms);
      });
      const retry = DEMO_BUNDLE.events.findIndex((e) => e.type === "handoff" && e.handoffFrom === "checker" && e.handoffTo === "drafter");
      const walkBack = tl.replayMs[call + 1] + REPLAY_LIMITS.phoneWalkMs / 2;
      const moments = [...new Set([0, tl.replayMs[retry], ...longest, ...phone, walkBack, tl.replayMs.at(-1)!])];

      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const { problems } = watch(page);
      await openStillDemo(page, art);
      let seen = 0;
      for (const t of moments) {
        await page.getByTestId("replay-scrubber").evaluate((el, v) => {
          const input = el as HTMLInputElement;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(v));
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, t);
        await expect(position(page)).toHaveText(`${visibleCount(tl, t)} of ${TOTAL} events shown`);
        await waitFrames(page, 5);
        const bubble = cafeFrameAt(cafe, t).bubble;
        const want = bubble ? { shown: true, text: bubble.text, spill: [] } : { shown: false };
        await expect.poll(() => bubbleNow(page), { message: `bubble at ${t} ms`, timeout: 15_000 }).toEqual(want);
        if (bubble) seen++;
      }
      expect(seen).toBeGreaterThan(5);
      expect(problems).toEqual([]);
    });
  }
}

test("one <main>; headings in order; buttons have names", async ({ page }) => {
  await page.goto(demoPagePath("cafe"));
  await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
  await expect(page.locator("main")).toHaveCount(1);
  const levels = await page.locator("h1,h2,h3,h4,h5,h6").evaluateAll((els) => els.map((e) => Number(e.tagName[1])));
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  const unnamed = await page.locator("button, a, input").evaluateAll((els) =>
    els
      .filter((e) => !((e.getAttribute("aria-label") ?? "").trim() || (e.textContent ?? "").trim() || (e as HTMLInputElement).labels?.length))
      .map((e) => e.outerHTML.slice(0, 80)),
  );
  expect(unnamed).toEqual([]);
});

test("narrow viewport (375px): nothing overflows sideways, in both views", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const view of ["ops", "cafe"] as const) {
    await page.goto(demoPagePath(view));
    await expect(page.getByTestId("replay-title")).toBeVisible();
    if (view === "cafe") await expect(page.getByTestId(CAFE_TEST_IDS.staffList)).toBeVisible();
    await page.waitForTimeout(500);
    const wide = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(wide.doc, `${view}: page scrolls sideways`).toBeLessThanOrEqual(0);
    expect(wide.body, `${view}: body wider than the window`).toBeLessThanOrEqual(0);
    const main = await page.locator("main").boundingBox();
    expect(main!.width).toBeLessThanOrEqual(375);
  }
});

test("the home page links to the demo and the link works", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Watch the demo replay" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByTestId(DEMO_TEST_IDS.banner)).toBeVisible();
});
