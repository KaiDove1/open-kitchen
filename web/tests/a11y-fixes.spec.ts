import { test, expect, type Locator, type Page } from "@playwright/test";
import type { ApprovalView, CheckView, DraftView, Mission, MissionDetailResponse, OpsEvent } from "../lib/contracts/ops";
import { APPROVAL_CONFIRM } from "../lib/contracts/ops";
import type { CrewMember, CrewSnapshot } from "../lib/contracts/crew";
import { REPLAY_TEXT, replayApiPath, replayPagePath } from "../lib/contracts/replay";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";

test.setTimeout(90_000);

const ID = "00000000-0000-4000-8000-0000000000a1";
const APPROVAL_ID = "00000000-0000-4000-8000-0000000000a2";
const DRAFT_ID = "00000000-0000-4000-8000-0000000000a3";
const AT = "2026-03-14T12:00:00.000Z";

const mission: Mission = {
  id: ID, title: "Demo: made-up mission", prompt: "Demo", status: "waiting_approval", isDemo: false,
  createdAt: AT, startedAt: AT, finishedAt: null, costUsd: 0.01, leadCount: 0,
};
const finished: Mission = { ...mission, id: "00000000-0000-4000-8000-0000000000b1", title: "Demo: finished mission", status: "done", finishedAt: AT };
const events: OpsEvent[] = (["mission_started", "task_started", "thought", "error", "task_finished", "approval_requested"] as const).map(
  (type, i) => ({ id: String(i + 1), agent: i === 0 ? "manager" : "drafter", type, summary: `Demo event ${i + 1}`, costUsd: 0, createdAt: AT, taskId: null }),
);
const approval: ApprovalView = {
  id: APPROVAL_ID, kind: "send_application", summary: "Demo application for a made-up fair", status: "pending", createdAt: AT,
  decidedAt: null, decidedBy: null, note: null, draftId: DRAFT_ID, checkId: "c", textSha256: "x", textMatches: true, checkPassed: true,
};
const draft: DraftView = {
  id: DRAFT_ID, leadId: null, leadName: "Demo Fair", kind: "application", text: "Dear organiser, this is made up.", numbersUsed: [],
  inputs: { leadId: null, pricePlanId: null, forecastId: null, profileVersion: "demo-1" }, paragraphFrom: "model", missing: [], attempt: 1,
};
const check: CheckView = { id: "c", draftId: DRAFT_ID, attempt: 1, verdict: "passed", passed: true, problems: [], checked: [] };
const detail = (m: Mission): MissionDetailResponse => ({
  mission: m, events, findings: [], scores: [], scouts: [], merge: null, serverTime: AT,
  ...(m.id === ID ? { approval, draft, check } : {}),
});

async function mockOps(page: Page) {
  await page.route("**/api/ops/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST") {
      if (path.endsWith("/missions")) return route.fulfill({ status: 409, json: { error: "busy", message: "Demo: busy right now." } });
      return route.fulfill({ status: 200, json: { approval: { ...approval, status: "approved", decidedAt: AT, decidedBy: "owner" }, missionStatus: "done" } });
    }
    if (path === replayApiPath(ID)) return route.fulfill({ json: DEMO_BUNDLE });
    if (path === "/api/ops/missions") {
      return route.fulfill({ json: { missions: [mission, finished], budget: { limitUsd: 10, remainingUsd: 9, spentUsd: 1, since: "2026-01-01" }, busy: false } });
    }
    if (path === `/api/ops/missions/${ID}`) return route.fulfill({ json: detail(mission) });
    if (path === `/api/ops/missions/${finished.id}`) return route.fulfill({ json: detail(finished) });
    return route.fulfill({ status: 404, json: { error: "not_found", message: "Not mocked." } });
  });
}

const member = (name: string, order: number): CrewMember => ({
  name, description: "Demo", tools: [], canWrite: false, model: "sonnet", group: name === "main" ? "main" : "web", order, hasFile: false,
  status: "idle", currentTask: null, lastTask: null, lastStartedAt: null, lastEndedAt: null, runCount: 0,
});
const crew: CrewSnapshot = {
  generatedAt: AT, members: [member("main", 0), member("web-qa", 1)],
  edges: [{ from: "main", to: "web-qa", label: "plan", kind: "handoff" }], recentRuns: [], logFound: true, recentWindowMinutes: 10,
};
const mockCrew = (page: Page) => page.route("**/api/crew", (route) => route.fulfill({ json: crew }));

async function ring(locator: Locator) {
  return locator.evaluate((e) => {
    const cs = getComputedStyle(e);
    return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
  });
}

async function tabTo(page: Page, target: Locator, limit = 120) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((e) => e === document.activeElement)) return;
  }
  throw new Error("never reached by Tab");
}

test("/demo has one h1 and the player's title is an h2; the ops replay keeps its title as the h1", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByTestId("replay-title")).toHaveJSProperty("tagName", "H2");
  await mockOps(page);
  await page.goto(replayPagePath(ID));
  await expect(page.getByTestId("replay-title")).toHaveJSProperty("tagName", "H1", { timeout: 40_000 });
  await expect(page.getByTestId("replay-title")).toContainText(REPLAY_TEXT.title);
});

test("every page has its own title", async ({ page }) => {
  await mockOps(page);
  await mockCrew(page);
  const paths = ["/", "/demo", "/demo/trace", "/how-it-works", "/ops", "/ops/scoreboard", `/ops/${ID}`, replayPagePath(ID), "/crew"];
  const titles: Record<string, string> = {};
  for (const path of paths) {
    await page.goto(path);
    titles[path] = await page.title();
  }
  expect(new Set(Object.values(titles)).size, JSON.stringify(titles, null, 1)).toBe(paths.length);
});

test("reduced motion stops CSS animations and transitions on every page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockOps(page);
  for (const path of ["/", "/demo", "/demo/trace", "/how-it-works", "/ops"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("body *")].filter((e) => {
        const cs = getComputedStyle(e);
        const long = (v: string) => v.split(",").some((s) => parseFloat(s) > 0.001);
        return long(cs.transitionDuration) || (cs.animationName !== "none" && long(cs.animationDuration));
      }).map((e) => e.outerHTML.slice(0, 80)),
    );
    expect(moving, path).toEqual([]);
  }
});

async function lowContrast(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const rgba = (value: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const bad = new Map<string, string>();
    for (const e of document.querySelectorAll("body *")) {
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
      if (!own || !(e instanceof HTMLElement) || e.closest("[role=img], svg, nextjs-portal, [aria-hidden=true], :disabled, script, style")) continue;
      const box = e.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const stack: number[][] = [];
      for (let n: Element | null = e; n; n = n.parentElement) stack.push(rgba(getComputedStyle(n).backgroundColor));
      const dark = getComputedStyle(document.body).backgroundColor;
      let back = over(rgba(dark), [255, 255, 255]);
      for (const layer of stack.reverse()) back = over(layer, back);
      const cs = getComputedStyle(e);
      const fore = over(rgba(cs.color), back);
      const [hi, lo] = [lum(fore), lum(back)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const size = parseFloat(cs.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
      if (ratio < need - 0.02) bad.set(`${e.tagName} ${cs.color} on ${back.map(Math.round)}`, `${ratio.toFixed(2)} "${own.slice(0, 40)}"`);
    }
    return [...bad].map(([k, v]) => `${v} ${k}`);
  });
}

const CONTRAST_PAGES = [
  "/", "/demo", "/demo?view=cafe", "/demo/trace", "/demo/trace?tab=timeline", "/demo/trace?tab=graph", "/how-it-works",
  "/ops", `/ops/${ID}`, "/crew",
];

for (const scheme of ["light", "dark"] as const) {
  for (const path of CONTRAST_PAGES) {
    test(`text contrast, ${scheme} colour scheme: ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await mockOps(page);
      await mockCrew(page);
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 40_000 });
      await page.waitForTimeout(1200);
      expect(await lowContrast(page)).toEqual([]);
    });
  }
}

for (const theme of ["light", "dark"] as const) {
  test(`text contrast with the ops theme toggle set to ${theme} against the system scheme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme === "dark" ? "light" : "dark", reducedMotion: "reduce" });
    await page.addInitScript((value) => window.localStorage.setItem("open-kitchen:ops-theme", value), theme);
    await mockOps(page);
    await page.goto("/ops");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByTestId("inbox-card")).toBeVisible();
    await page.waitForTimeout(1200);
    expect(await lowContrast(page)).toEqual([]);
  });
}

const REGIONS = [
  { path: "/demo", find: (p: Page) => p.getByTestId("replay-feed"), name: "Events so far" },
  { path: "/how-it-works", find: (p: Page) => p.getByRole("group", { name: "Mission flow diagram, scrolls sideways" }), name: "" },
  { path: "/crew", find: (p: Page) => p.getByRole("group", { name: "Crew map, scrolls sideways" }), name: "" },
  { path: "/ops", find: (p: Page) => p.getByRole("log", { name: "Live event feed, newest first" }), name: "" },
];

for (const { path, find } of REGIONS) {
  test(`${path}: the scrolling region is named, reached by Tab and shows a focus ring`, async ({ page }) => {
    await mockOps(page);
    await mockCrew(page);
    await page.goto(path);
    const region = find(page);
    await expect(region).toBeVisible();
    await expect(region).toHaveAttribute("tabindex", "0");
    await page.waitForTimeout(500);
    await tabTo(page, region, 300);
    expect(await ring(region)).toBe(true);
  });
}

test("the agent panel's event list is a named, focusable list", async ({ page }) => {
  await page.goto("/demo?view=cafe");
  await page.getByTestId("replay-scrubber").focus();
  await page.keyboard.press("End");
  await page.getByTestId("cafe-staff-scout_1").click();
  const list = page.getByRole("list", { name: "Events from this agent, newest first" });
  await expect(list).toHaveAttribute("tabindex", "0");
  await tabTo(page, list);
  expect(await ring(list)).toBe(true);
});

test("roles and headings: the cost chart is a named group, cards and the look editor use h2, the trace legend is a group", async ({ page }) => {
  await mockOps(page);
  await page.goto("/ops");
  await expect(page.getByRole("group", { name: /^Cost per mission, last \d+ finished/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "The cafe view" })).toBeVisible();
  await page.goto("/demo?view=cafe");
  await page.getByRole("button", { name: "Actions for Manager" }).click();
  await page.getByRole("menuitem", { name: /Configure/ }).click();
  await expect(page.locator("#cafe-look-heading")).toHaveJSProperty("tagName", "H2");
  await page.goto("/demo/trace?tab=timeline");
  await expect(page.getByRole("group", { name: "Legend" })).toBeVisible();
});

for (const decision of ["approve", "reject"] as const) {
  test(`mission page, keyboard only: ${decision}, cancel returns focus, confirm announces the warning`, async ({ page }) => {
    await mockOps(page);
    await page.goto(`/ops/${ID}`);
    const open = page.getByTestId(decision);
    await expect(open).toBeVisible();
    await open.focus();
    await page.keyboard.press("Enter");
    const confirm = page.getByTestId("confirm-decision");
    await expect(confirm).toBeFocused();
    await expect(confirm).toHaveAccessibleName(`Confirm ${decision}`);
    await expect(confirm).toHaveAccessibleDescription(APPROVAL_CONFIRM[decision]);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(open).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    const status = page.getByTestId("approval-status");
    await expect(status).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(status).toHaveAttribute("role", "status");
  });

  test(`ops inbox, keyboard only: ${decision}, cancel returns focus, focus stays on the inbox after deciding`, async ({ page }) => {
    await mockOps(page);
    await page.goto("/ops");
    const open = page.getByTestId(`inbox-${decision}`);
    await expect(open).toHaveAccessibleDescription(mission.title);
    await open.focus();
    await page.keyboard.press("Enter");
    const confirm = page.getByTestId("inbox-confirm");
    await expect(confirm).toBeFocused();
    await expect(confirm).toHaveAccessibleDescription(`${mission.title} ${APPROVAL_CONFIRM[decision]}`);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(open).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("group", { name: "Decisions waiting" })).toBeFocused();
  });
}

const failApproval = (page: Page) =>
  page.route("**/api/ops/approvals/**", (route) => route.fulfill({ status: 500, json: { error: "server_error", message: "Demo: could not save." } }));

test("mission page: after a failed approval the error shows and the focus is back on Approve", async ({ page }) => {
  await mockOps(page);
  await failApproval(page);
  await page.goto(`/ops/${ID}`);
  const open = page.getByTestId("approve");
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("confirm-decision")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("approval-error")).toHaveText("Demo: could not save.");
  await expect(page.getByTestId("approval-error")).toHaveAttribute("role", "alert");
  await expect(open).toBeFocused();
});

test("ops inbox: after a failed approval the error shows and the focus is back on Approve", async ({ page }) => {
  await mockOps(page);
  await failApproval(page);
  await page.goto("/ops");
  const open = page.getByTestId("inbox-approve");
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("inbox-confirm")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("inbox-card").getByRole("alert")).toHaveText("Demo: could not save.");
  await expect(open).toBeFocused();
});

test("mission form: after a server error the focus is back in the field, which describes the error", async ({ page }) => {
  await mockOps(page);
  await page.goto("/ops");
  const field = page.locator("#mission-request");
  await expect(field).toBeVisible();
  await field.fill("Richmond in spring");
  await field.press("Enter");
  await expect(page.getByTestId("form-error")).toHaveText("Demo: busy right now.");
  await expect(page.getByTestId("form-error")).toHaveAttribute("role", "alert");
  await expect(field).toBeFocused();
  await expect(field).toHaveAccessibleDescription(/Demo: busy right now\./);
});

test("input borders stand out from their background by at least 3 to 1", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await mockOps(page);
    for (const [path, selector] of [["/ops", "#mission-request"], ["/ops", "[data-testid=inbox-card] input"], [`/ops/${ID}`, "#approval-note"]]) {
      await page.goto(path);
      await expect(page.locator(selector)).toBeVisible();
      const ratio = await page.locator(selector).evaluate((e) => {
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const paint = (colours: string[]) => {
          for (const c of colours) {
            ctx.fillStyle = c;
            ctx.fillRect(0, 0, 1, 1);
          }
          const d = ctx.getImageData(0, 0, 1, 1).data;
          const [r, g, b] = [d[0], d[1], d[2]].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const behind: string[] = [];
        for (let n = e.parentElement; n; n = n.parentElement) behind.unshift(getComputedStyle(n).backgroundColor);
        const back = ["#ffffff", getComputedStyle(document.body).backgroundColor, ...behind];
        const [hi, lo] = [paint(back), paint([...back, getComputedStyle(e).borderTopColor])].sort((a, b) => b - a);
        return (hi + 0.05) / (lo + 0.05);
      });
      expect(ratio, `${scheme} ${selector}`).toBeGreaterThanOrEqual(3);
    }
  }
});

test("small controls are at least 24 px tall", async ({ page }) => {
  await mockOps(page);
  const targets: [string, string][] = [
    ["/ops", "summary, nav[aria-label='Ops pages'] a, nav[aria-label='Ops pages'] button"],
    ["/demo", "main a[href='/demo/trace']"],
    ["/demo/trace", "button[aria-label^='Expand ']"],
  ];
  for (const [path, selector] of targets) {
    await page.goto(path);
    await expect(page.locator(selector).first()).toBeVisible();
    const small = await page.locator(selector).evaluateAll((els) =>
      els.filter((e) => e.getBoundingClientRect().height < 23.5).map((e) => `${e.textContent} ${e.getBoundingClientRect().height}`),
    );
    expect(small, path).toEqual([]);
  }
});

test("trace: the sticky scrubber never covers the focused control", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/demo/trace");
  await expect(page.getByTestId("trace-view")).toHaveAttribute("data-hydrated", "true");
  await page.getByTestId("trace-tree-expand-all").click();
  await page.getByTestId("trace-tab-tree").focus();
  const covered: string[] = [];
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      const bar = document.querySelector("[data-testid=trace-slider]")?.closest("[class*=scrubber]");
      if (!e || !bar || bar.contains(e) || e === document.body) return null;
      const a = e.getBoundingClientRect();
      const b = bar.getBoundingClientRect();
      return a.bottom > b.top + 1 && a.top < b.bottom ? (e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 40) : null;
    });
    if (hit) covered.push(hit);
  }
  expect(covered).toEqual([]);
});

test("the crew page does not announce itself every two seconds", async ({ page }) => {
  await mockCrew(page);
  await page.goto("/crew");
  await expect(page.getByRole("group", { name: "Crew map, scrolls sideways" })).toBeVisible();
  await expect(page.locator("main [aria-live], main [role=status], main [role=log]")).toHaveCount(0);
});
