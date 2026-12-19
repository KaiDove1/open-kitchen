import { test, expect, type Page } from "@playwright/test";

test.setTimeout(60_000);

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];

const PAGES = [
  { name: "home", path: "/" },
  { name: "demo list", path: "/demo?art=line" },
  { name: "demo cafe line", path: "/demo?view=cafe&art=line" },
  { name: "demo cafe pixel", path: "/demo?view=cafe&art=pixel" },
  { name: "cafe line", path: "/cafe?art=line" },
  { name: "cafe pixel", path: "/cafe?art=pixel" },
];

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForTimeout(1500);
}

for (const { name, path } of PAGES) {
  test(`${name}: html lang, a title, one main, no duplicate ids`, async ({ page }) => {
    await open(page, path);
    expect(await page.locator("html").getAttribute("lang")).toBeTruthy();
    expect((await page.title()).length).toBeGreaterThan(0);
    await expect(page.locator("main")).toHaveCount(1);
    const duplicates = await page.evaluate(() => {
      const seen: Record<string, number> = {};
      document.querySelectorAll("[id]").forEach((e) => {
        seen[e.id] = (seen[e.id] ?? 0) + 1;
      });
      return Object.keys(seen).filter((k) => seen[k] > 1);
    });
    expect(duplicates).toEqual([]);
  });

  test(`${name}: every button, link and form field has an accessible name`, async ({ page }) => {
    await open(page, path);
    const unnamed = await page.evaluate(() => {
      const labelled = (e: Element) =>
        (e.getAttribute("aria-label") ?? "").trim() !== "" ||
        (e.getAttribute("aria-labelledby") !== null &&
          (document.getElementById(e.getAttribute("aria-labelledby") as string)?.textContent ?? "").trim() !== "") ||
        (e.textContent ?? "").trim() !== "" ||
        (e.getAttribute("title") ?? "").trim() !== "";
      const fields = (e: Element) => labelled(e) || ((e as HTMLInputElement).labels?.length ?? 0) > 0;
      const bad: string[] = [];
      document.querySelectorAll("button, a[href], [role=button], [role=menuitem]").forEach((e) => {
        if (!labelled(e)) bad.push(e.outerHTML.slice(0, 100));
      });
      document.querySelectorAll("input, select, textarea").forEach((e) => {
        if (!fields(e)) bad.push(e.outerHTML.slice(0, 100));
      });
      return bad;
    });
    expect(unnamed).toEqual([]);
  });

  test(`${name}: headings never skip a level and images have alt`, async ({ page }) => {
    await open(page, path);
    await expect(page.locator("h1").first()).toBeVisible();
    const levels = await page.evaluate(() =>
      [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => Number(h.tagName[1])),
    );
    expect(levels.length).toBeGreaterThan(0);
    expect(levels[0]).toBe(1);
    levels.forEach((level, i) => {
      if (i > 0) expect(level - levels[i - 1]).toBeLessThanOrEqual(1);
    });
    expect(await page.locator("img:not([alt])").count()).toBe(0);
  });

  test(`${name}: loads with no console errors under reduced motion`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
    });
    await open(page, path);
    expect(problems).toEqual([]);
    await context.close();
  });
}

for (const { name, path } of PAGES.filter((p) => p.path.startsWith("/cafe") || p.path.includes("view=cafe"))) {
  test(`${name}: the 3D canvas sits in a labelled role=img wrapper`, async ({ page }) => {
    await open(page, path);
    const wrapper = page.locator("[role=img][aria-label]").filter({ has: page.locator("canvas") });
    await expect(wrapper).toHaveCount(1);
    expect(((await wrapper.getAttribute("aria-label")) ?? "").length).toBeGreaterThan(20);
  });
}

test("the day and art toggles are real buttons with aria-pressed", async ({ page }) => {
  await open(page, "/demo?view=cafe&art=line");
  for (const id of ["cafe-light-switch", "cafe-art-toggle"]) {
    const button = page.getByTestId(id);
    await expect(button).toHaveJSProperty("tagName", "BUTTON");
    expect(["true", "false"]).toContain(await button.getAttribute("aria-pressed"));
  }
});

test("demo: every keyboard stop shows a focus ring", async ({ page }) => {
  await open(page, "/demo?view=cafe&art=line");
  const missing: string[] = [];
  let stops = 0;
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body || e.tagName === "NEXTJS-PORTAL") return null;
      const cs = getComputedStyle(e);
      const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
      return { label: (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 30), ring };
    });
    if (!stop) continue;
    stops++;
    if (!stop.ring) missing.push(stop.label);
  }
  expect(stops).toBeGreaterThan(15);
  expect(missing).toEqual([]);
});

test("demo: the staff list is reachable by keyboard alone and a row has an Actions button", async ({ page }) => {
  await open(page, "/demo?view=cafe&art=line");
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim() ?? ""));
  }
  expect(seen.some((s) => s.startsWith("Actions for "))).toBe(true);
  expect(seen.some((s) => s.startsWith("Manager"))).toBe(true);
});
