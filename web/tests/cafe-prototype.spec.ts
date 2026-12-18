import { test, expect, type Page } from "@playwright/test";
import { pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

// /cafe/prototype: the four character states, driven by buttons or ?state=. Demo text only.
const URL = "/cafe/prototype";
const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];

const btn = (page: Page, name: string) => page.getByRole("button", { name });

async function enabled(page: Page) {
  const names = ["Start working", "Go out", "Done"];
  const out: string[] = [];
  for (const n of names) if (await btn(page, n).isEnabled()) out.push(n);
  return out;
}

test("loads with no console errors", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
  });
  await page.goto(URL);
  await expect(page.getByText("State: Idle")).toBeVisible();
  expect(problems).toEqual([]);
});

test("buttons are enabled only where they should be", async ({ page }) => {
  await page.goto(URL);
  expect(await enabled(page)).toEqual(["Start working", "Go out"]);
  await btn(page, "Start working").click();
  expect(await enabled(page)).toEqual(["Go out", "Done"]);
  await btn(page, "Go out").click();
  expect(await enabled(page)).toEqual(["Done"]);
  await btn(page, "Done").click();
  await expect(page.getByText("State: Back with results")).toBeVisible();
  expect(await enabled(page)).toEqual([]);
});

test("start working shows the bubble; done goes straight to idle", async ({ page }) => {
  await page.goto(URL);
  await btn(page, "Start working").click();
  await expect(page.getByText("Reading this week's supplier prices")).toBeVisible();
  await btn(page, "Done").click();
  await expect(page.getByText("State: Idle")).toBeVisible();
  await expect(page.getByText("Reading this week's supplier prices")).toHaveCount(0);
});

test("go out shows the ticker; done brings the agent back, then idle", async ({ page }) => {
  await page.goto(URL);
  await btn(page, "Go out").click();
  await expect(page.getByText(/Scout is out/)).toBeVisible();
  await btn(page, "Done").click();
  await expect(page.getByText("State: Back with results")).toBeVisible();
  await expect(page.getByText("Back with 3 findings")).toHaveCount(0); // still walking in: no label yet
  await expect(page.getByText("Back with 3 findings")).toBeVisible({ timeout: 15000 }); // seated at the desk
  await expect(page.getByText("State: Idle")).toBeVisible({ timeout: 8000 });
});

test("clicking mid-growth does not break the state machine", async ({ page }) => {
  await page.goto(URL);
  await btn(page, "Start working").click();
  await page.waitForTimeout(400);
  await btn(page, "Done").click();
  await expect(page.getByText("State: Idle")).toBeVisible();
});

for (const [q, label] of [
  ["working", "State: Working"],
  ["away", "State: Away"],
  ["back_with_results", "State: Back with results"],
  ["nonsense", "State: Idle"],
] as const) {
  test(`?state=${q} opens as ${label}`, async ({ page }) => {
    await page.goto(`${URL}?state=${q}`);
    await expect(page.getByText(label)).toBeVisible();
  });
}

test("canvas is pixelated and drag does not zoom", async ({ page }) => {
  await page.goto(URL);
  const canvas = page.locator("canvas").first();
  await expect(canvas).toHaveCSS("image-rendering", "pixelated");
  await expect.poll(async () => (await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(300); // wait for the first resize
  await page.waitForTimeout(500);
  const before = await canvas.boundingBox();
  await page.mouse.move(600, 400);
  await page.mouse.down();
  await page.mouse.move(300, 450, { steps: 10 });
  await page.mouse.up();
  await page.mouse.wheel(0, -600);
  expect(await canvas.boundingBox()).toEqual(before);
});
