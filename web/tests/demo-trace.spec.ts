import { test, expect, type Page } from "@playwright/test";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { buildTrace } from "../lib/trace/trace";

test.setTimeout(60_000);

const TOTAL = DEMO_BUNDLE.events.length;
const STEPS = buildTrace(DEMO_BUNDLE.events).steps.length;
const shots = process.env.TRACE_SHOTS;

function watch(page: Page) {
  const problems: string[] = [];
  const requests: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  return { problems, requests };
}

async function open(page: Page, path = "/demo/trace") {
  await page.goto(path);
  await expect(page.getByTestId("trace-view")).toHaveAttribute("data-hydrated", "true");
}

async function seek(page: Page, index: number) {
  await page.getByTestId("trace-slider").evaluate((el, value) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    set?.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(index));
  await expect(page.getByTestId("trace-event-number")).toHaveText(String(index + 1));
}

async function shoot(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}

test("the three tabs switch over the same run, with no console errors and no /api call", async ({ page }) => {
  const { problems, requests } = watch(page);
  await open(page);
  await expect(page.getByTestId("trace-view")).toHaveAttribute("data-tab", "tree");
  await expect(page.getByTestId("trace-tree")).toBeVisible();
  await expect(page.getByTestId("trace-event-number")).toHaveText(String(TOTAL));
  await shoot(page, "trace-tree");

  await page.getByTestId("trace-tab-timeline").click();
  await expect(page.getByTestId("trace-view")).toHaveAttribute("data-tab", "timeline");
  await expect(page.getByTestId("trace-waterfall")).toBeVisible();
  await expect(page.getByTestId("trace-tree")).toHaveCount(0);
  await shoot(page, "trace-timeline");

  await page.getByTestId("trace-tab-graph").click();
  await expect(page.getByTestId("trace-graph")).toBeVisible();
  await shoot(page, "trace-graph");

  expect(problems).toEqual([]);
  expect(requests.filter((p) => p.startsWith("/api"))).toEqual([]);
});

test("arrow keys move between tabs", async ({ page }) => {
  await open(page);
  await page.getByTestId("trace-tab-tree").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("trace-tab-timeline")).toBeFocused();
  await expect(page.getByTestId("trace-tab-timeline")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(page.getByTestId("trace-graph")).toBeVisible();
});

test("tree: the root and every step are listed; the scrubber changes their state", async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-testid^="trace-row-"]').first()).toBeVisible();
  await expect(page.locator('[data-testid^="trace-row-"][data-state="done"]').first()).toBeVisible();
  await expect(page.locator('[data-testid^="trace-row-"][data-state="pending"]')).toHaveCount(0);

  await page.getByTestId("trace-slider").focus();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("trace-event-number")).toHaveText("1");
  const pending = page.locator('[data-testid^="trace-row-"][data-state="pending"]');
  await expect(pending.first()).toBeVisible();
  const atStart = await pending.count();
  expect(atStart).toBeGreaterThan(0);

  await seek(page, 60);
  await expect(page.getByTestId("trace-event-number")).toHaveText("61");
  const atMiddle = await pending.count();
  expect(atMiddle).toBeLessThan(atStart);
  await expect(page.locator('[data-testid^="trace-row-"][data-state="running"], [data-testid^="trace-row-"][data-state="done"]').first()).toBeVisible();
});

test("tree: a step expands to its tool calls", async ({ page }) => {
  await open(page);
  const before = await page.locator('[data-testid^="trace-row-"]').count();
  expect(before).toBe(STEPS);
  await page.getByRole("button", { name: /^Expand Scout 1$/ }).click();
  expect(await page.locator('[data-testid^="trace-row-"]').count()).toBeGreaterThan(before);
  await page.getByTestId("trace-tree-expand-all").click();
  expect(await page.locator('[data-testid^="trace-row-"]').count()).toBeGreaterThan(before + 20);
});

test("timeline: the cursor follows the scrubber and bars start only after it", async ({ page }) => {
  await open(page, "/demo/trace?tab=timeline");
  const cursor = page.getByTestId("trace-cursor");
  const end = Number(await cursor.getAttribute("data-ms"));
  expect(end).toBeGreaterThan(1000);
  await expect(page.locator('[data-testid^="trace-bar-"][data-started="false"]')).toHaveCount(0);

  await seek(page, 0);
  await expect(cursor).toHaveAttribute("data-ms", "0");
  await expect(page.locator('[data-testid^="trace-bar-"][data-started="false"]').first()).toBeVisible();

  await seek(page, 40);
  const mid = Number(await cursor.getAttribute("data-ms"));
  expect(mid).toBeGreaterThan(0);
  expect(mid).toBeLessThan(end);
});

test("timeline: clicking the chart seeks the scrubber", async ({ page }) => {
  await open(page, "/demo/trace?tab=timeline");
  const svg = page.getByTestId("trace-waterfall").locator("svg").first();
  const box = await svg.boundingBox();
  if (!box) throw new Error("no chart");
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5);
  const n = Number(await page.getByTestId("trace-event-number").textContent());
  expect(n).toBeGreaterThan(1);
  expect(n).toBeLessThan(TOTAL);
});

test("graph: aggregated merges the scouts into one node with a count, expanded shows them apart", async ({ page }) => {
  await open(page, "/demo/trace?tab=graph");
  const graph = page.getByTestId("trace-graph");
  await expect(graph).toHaveAttribute("data-mode", "aggregated");
  await expect(page.getByTestId("trace-node-scout")).toBeVisible();
  await expect(page.getByTestId("trace-node-scout")).toHaveAttribute("aria-label", /x3/);
  const aggregated = await page.locator('[data-testid^="trace-node-"]').count();

  await page.getByTestId("trace-graph-expanded").click();
  await expect(graph).toHaveAttribute("data-mode", "expanded");
  await expect(page.getByTestId("trace-node-scout")).toHaveCount(0);
  expect(await page.locator('[data-testid^="trace-node-"]').count()).toBe(STEPS);
  expect(STEPS).toBeGreaterThan(aggregated);
  await shoot(page, "trace-graph-expanded");

  await page.getByTestId("trace-graph-aggregated").click();
  await expect(page.getByTestId("trace-node-scout")).toBeVisible();
});

test("graph: the scrubber hides later hand-offs and later agents", async ({ page }) => {
  await open(page, "/demo/trace?tab=graph");
  const onEdges = page.locator('[data-testid^="trace-edge-"][data-on="true"]');
  const all = await onEdges.count();
  expect(all).toBeGreaterThan(5);
  await expect(page.getByTestId("trace-node-checker")).toHaveAttribute("data-state", "done");

  await seek(page, 0);
  await expect(page.getByTestId("trace-node-checker")).toHaveAttribute("data-state", "pending");
  expect(await onEdges.count()).toBeLessThan(all);

  await seek(page, 20);
  await expect(page.getByTestId("trace-node-scout")).toHaveAttribute("data-state", /running|done/);
  await seek(page, TOTAL - 1);
  expect(await onEdges.count()).toBe(all);
});

test("scrubber buttons step one event and the readout names it", async ({ page }) => {
  await open(page);
  await seek(page, 10);
  await expect(page.getByTestId("trace-event-number")).toHaveText("11");
  await page.getByTestId("trace-next").click();
  await expect(page.getByTestId("trace-event-number")).toHaveText("12");
  await page.getByTestId("trace-prev").click();
  await page.getByTestId("trace-prev").click();
  await expect(page.getByTestId("trace-event-number")).toHaveText("10");
  await expect(page.getByTestId("trace-readout")).toContainText(DEMO_BUNDLE.events[9].summary);
  await expect(page.getByTestId("trace-slider")).toHaveAttribute("aria-valuetext", /event 10 of/);
});

test("reduced motion turns autoplay off", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await open(page);
  await expect(page.getByTestId("trace-play")).toBeDisabled();
  await context.close();
});

test("autoplay moves the scrubber forward", async ({ page }) => {
  await open(page, "/demo/trace?event=1");
  await expect(page.getByTestId("trace-event-number")).toHaveText("1");
  await page.getByTestId("trace-play").click();
  await expect(page.getByTestId("trace-event-number")).not.toHaveText("1");
});

const ATTEMPTS = DEMO_BUNDLE.events.filter((ev) => ev.type === "handoff" && ev.handoffTo === "drafter").length;
const RETRIED = buildTrace(DEMO_BUNDLE.events).steps.filter((s) => s.agent === "drafter" || s.agent === "checker");

test("the retried drafter and checker show one step per attempt in the tree and the expanded graph", async ({ page }) => {
  expect(ATTEMPTS).toBeGreaterThan(1);
  expect(RETRIED).toHaveLength(ATTEMPTS * 2);
  await open(page);
  for (const step of RETRIED) {
    await expect(page.locator('[data-testid^="trace-row-"]').filter({ hasText: step.label })).toHaveCount(1);
  }
  await page.getByTestId("trace-tab-graph").click();
  await page.getByTestId("trace-graph-expanded").click();
  for (const step of RETRIED) {
    await expect(page.locator(`[data-testid^="trace-node-"][aria-label^="${step.label}:"]`)).toHaveCount(1);
  }
});

test("graph: every node's name fits inside its box in both modes", async ({ page }) => {
  await open(page, "/demo/trace?tab=graph");
  for (const mode of ["aggregated", "expanded"] as const) {
    await page.getByTestId(`trace-graph-${mode}`).click();
    await expect(page.getByTestId("trace-graph")).toHaveAttribute("data-mode", mode);
    const spills = await page.locator('[data-testid^="trace-node-"]').evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const box = node.querySelector("rect:not([fill='none'])") as SVGRectElement;
        const name = node.querySelector("text") as SVGTextElement;
        const over = name.getBBox().width - box.getBBox().width;
        return over > 0 ? [`${name.textContent}: ${over.toFixed(1)} units wider than its box`] : [];
      }),
    );
    expect(spills, mode).toEqual([]);
  }
});
