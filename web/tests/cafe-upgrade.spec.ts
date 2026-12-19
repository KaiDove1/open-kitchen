import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { CAFE_ROLE_LABELS, CAFE_ROLES, CAFE_TEST_IDS, type CafeRole } from "../lib/contracts/cafe";
import {
  CAFE_LIGHTING,
  CAFE_LIGHTING_TEST_IDS,
  CAFE_LOOK,
  CAFE_LOOK_FIELDS,
  CAFE_LOOK_OPTIONS,
  CAFE_LOOK_TEST_IDS,
  cafeLookFieldTestId,
} from "../lib/contracts/cafeLook";
import {
  CAFE_ACTION_TEXT,
  CAFE_MENU_TEST_IDS,
  CAFE_SEND_TEST_IDS,
  cafeMenuItemTestId,
  cafeStaffActionsTestId,
} from "../lib/contracts/cafeMenu";
import { replayPagePath } from "../lib/contracts/replay";
import { closeDb, closeStrayTestMissions, seedCafeReplay, sql, type CfSeed } from "./helpers/seed";
import { pixelArtByDefault } from "./helpers/art";
pixelArtByDefault(test);

test.setTimeout(150_000);
test.use({ actionTimeout: 10_000, viewport: { width: 1280, height: 1200 } });
const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];

const canvas = (p: Page) => p.getByTestId(CAFE_TEST_IDS.canvas);
const lightButton = (p: Page) => p.getByTestId(CAFE_LIGHTING_TEST_IDS.button);
const menu = (p: Page) => p.getByTestId(CAFE_MENU_TEST_IDS.menu);
const menuItem = (p: Page, id: "details" | "send_off" | "configure") => p.getByTestId(cafeMenuItemTestId(id));
const actionsButton = (p: Page, role: CafeRole) => p.getByTestId(cafeStaffActionsTestId(role));
const rowButton = (p: Page, role: CafeRole) => p.getByTestId(`cafe-staff-${role}`);
const dataLighting = (p: Page) => canvas(p).getAttribute(CAFE_LIGHTING.testAttr);
const drawCalls = async (p: Page) => Number(/draw calls (\d+)/.exec((await p.getByTestId(CAFE_TEST_IDS.stats).textContent()) ?? "")?.[1]);

function problems(page: Page) {
  const out: string[] = [];
  page.on("pageerror", (e) => out.push(e.message));
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && !IGNORED.some((r) => r.test(m.text()))) out.push(m.text());
  });
  return out;
}
function apiCalls(page: Page) {
  const out: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith("/api/")) out.push(`${r.method()} ${u.pathname}`);
  });
  return out;
}
async function pause(page: Page) {
  await page.getByTestId("replay-speed-1").click();
  const play = page.getByTestId("replay-play");
  if ((await play.textContent())?.toLowerCase().includes("pause")) await play.click();
}
async function scrub(page: Page, v: number) {
  await page.getByTestId("replay-scrubber").evaluate((el, val) => {
    const input = el as HTMLInputElement;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(val));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
}
async function openDemo(page: Page, query = "?view=cafe") {
  await page.goto(`/demo${query}`);
  await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
  await pause(page);
  await scrub(page, 0);
}

type Scan = { characters: Record<string, { x: number; y: number }>; switchAt: { x: number; y: number } | null };
async function scanCanvas(page: Page): Promise<Scan> {
  return page.evaluate(
    ({ testId, labelId }) => {
      const wrapper = document.querySelector(`[data-testid="${testId}"]`) as HTMLElement;
      const label = document.querySelector(`[data-testid="${labelId}"]`) as HTMLElement;
      const target = wrapper.querySelector("canvas") as HTMLCanvasElement;
      const box = target.getBoundingClientRect();
      const hits: Record<string, { x: number; y: number }[]> = {};
      const switchHits: { x: number; y: number }[] = [];
      const fire = (type: string, x: number, y: number) =>
        target.dispatchEvent(
          new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, pointerId: 1, pointerType: "mouse", isPrimary: true }),
        );
      for (let y = box.top + 4; y < box.bottom; y += 8) {
        for (let x = box.left + 4; x < box.right; x += 8) {
          fire("pointermove", x, y);
          if (label.style.display === "block" && label.textContent) {
            if (/light switch/i.test(label.textContent)) switchHits.push({ x, y });
            else (hits[label.textContent] ??= []).push({ x, y });
          }
        }
      }
      fire("pointermove", box.left + 2, box.top + 2);
      const mid = (list: { x: number; y: number }[]) => {
        const cx = list.reduce((a, q) => a + q.x, 0) / list.length;
        const cy = list.reduce((a, q) => a + q.y, 0) / list.length;
        return list.reduce((best, q) => (Math.hypot(q.x - cx, q.y - cy) < Math.hypot(best.x - cx, best.y - cy) ? q : best));
      };
      return {
        characters: Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, mid(v)])),
        switchAt: switchHits.length > 0 ? mid(switchHits) : null,
      };
    },
    { testId: CAFE_TEST_IDS.canvas, labelId: CAFE_MENU_TEST_IDS.hoverLabel },
  );
}

let cf: CfSeed;
test.beforeAll(async () => {
  await closeStrayTestMissions();
  cf = await seedCafeReplay();
});
test.afterAll(async () => {
  await closeStrayTestMissions();
  await closeDb();
});

test.describe("lighting", () => {
  test("the button flips aria-pressed and data-lighting, survives a reload, a fresh context starts at day, and no /api call", async ({ page, browser }) => {
    const p = problems(page);
    const api = apiCalls(page);
    await openDemo(page);
    await expect(lightButton(page)).toBeVisible();
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "false");
    expect(await dataLighting(page)).toBe("day");
    await lightButton(page).click();
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => dataLighting(page)).toBe("night");
    expect(await page.evaluate((k) => localStorage.getItem(k), CAFE_LIGHTING.storageKey)).toBe("night");
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await expect.poll(() => dataLighting(page)).toBe("night");
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "true");
    await lightButton(page).click();
    await expect.poll(() => dataLighting(page)).toBe("day");
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "false");
    expect(api).toEqual([]);
    expect(p).toEqual([]);

    const fresh = await browser.newContext();
    const other = await fresh.newPage();
    await other.goto("/demo?view=cafe");
    await expect(canvas(other)).toBeVisible({ timeout: 40_000 });
    expect(await dataLighting(other)).toBe("day");
    await expect(lightButton(other)).toHaveAttribute("aria-pressed", "false");
    await fresh.close();
  });

  test("the button works from the keyboard and shows a focus ring", async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press("Shift");
    await lightButton(page).focus();
    const ring = await lightButton(page).evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), shadow: s.boxShadow };
    });
    expect((ring.style !== "none" && ring.width > 0) || ring.shadow !== "none", JSON.stringify(ring)).toBe(true);
    await page.keyboard.press("Enter");
    await expect.poll(() => dataLighting(page)).toBe("night");
    await page.keyboard.press("Space");
    await expect.poll(() => dataLighting(page)).toBe("day");
    await expect(lightButton(page)).toHaveAccessibleName(/night lighting/i);
  });

  test("a wrong saved value falls back to day without a crash", async ({ page }) => {
    const p = problems(page);
    await page.goto("/demo?view=cafe");
    await page.evaluate((k) => localStorage.setItem(k, "dusk"), CAFE_LIGHTING.storageKey);
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    expect(await dataLighting(page)).toBe("day");
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "false");
    expect(p).toEqual([]);
  });

  test("the switch on the wall toggles the light and the button agrees", async ({ page }) => {
    await openDemo(page);
    const found = await scanCanvas(page);
    expect(found.switchAt, "no light switch hit box found on the canvas").not.toBeNull();
    const at = found.switchAt!;
    await page.mouse.move(at.x, at.y);
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => dataLighting(page)).toBe("night");
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "true");
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => dataLighting(page)).toBe("day");
    await expect(lightButton(page)).toHaveAttribute("aria-pressed", "false");
    await expect(menu(page)).toHaveCount(0);
  });

  test("hovering the switch shows its name in the hover label", async ({ page }) => {
    await openDemo(page);
    const found = await scanCanvas(page);
    expect(found.switchAt, "no light switch hit box found on the canvas").not.toBeNull();
    await page.mouse.move(found.switchAt!.x, found.switchAt!.y);
    await expect(page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel)).toHaveText(/light switch/i);
  });

  test("the switch label and pointer cursor hide when the pointer leaves the switch", async ({ page }) => {
    await openDemo(page);
    const found = await scanCanvas(page);
    expect(found.switchAt, "no light switch hit box found on the canvas").not.toBeNull();
    const label = page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel);
    await page.mouse.move(found.switchAt!.x, found.switchAt!.y);
    await expect(label).toBeVisible();
    await expect(label).toHaveText(/light switch/i);
    await expect(canvas(page)).toHaveCSS("cursor", "pointer");
    const box = (await canvas(page).boundingBox())!;
    await page.mouse.move(box.x + 3, box.y + 3);
    await expect(label).toBeHidden();
    await expect(canvas(page)).not.toHaveCSS("cursor", "pointer");
  });

  test("the light state is shared: set at night on /demo, the ops replay opens at night", async ({ page }) => {
    await openDemo(page);
    await lightButton(page).click();
    await expect.poll(() => dataLighting(page)).toBe("night");
    await page.goto(`${replayPagePath(cf.id)}?view=cafe`);
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await expect.poll(() => dataLighting(page)).toBe("night");
  });
});

test.describe("character menu", () => {
  test("hover shows a label and a pointer cursor; leaving removes them", async ({ page }) => {
    await openDemo(page);
    const found = await scanCanvas(page);
    const names = Object.keys(found.characters);
    expect(names.length, JSON.stringify(names)).toBeGreaterThan(0);
    for (const name of names) expect(Object.values(CAFE_ROLE_LABELS)).toContain(name);
    const name = names[0];
    const at = found.characters[name];
    await page.mouse.move(at.x, at.y);
    const label = page.getByTestId(CAFE_MENU_TEST_IDS.hoverLabel);
    await expect(label).toHaveText(name);
    await expect(label).toBeVisible();
    await expect(canvas(page)).toHaveCSS("cursor", "pointer");
    const box = (await canvas(page).boundingBox())!;
    await page.mouse.move(box.x + 3, box.y + 3);
    await expect(label).toBeHidden();
    await expect(canvas(page)).not.toHaveCSS("cursor", "pointer");
  });

  test("left click on a character selects it and opens the menu; Details opens the agent panel", async ({ page }) => {
    const p = problems(page);
    await openDemo(page);
    const found = await scanCanvas(page);
    const [name, at] = Object.entries(found.characters)[0];
    const role = CAFE_ROLES.find((r) => CAFE_ROLE_LABELS[r] === name)!;
    await page.mouse.click(at.x, at.y);
    await expect(menu(page)).toBeVisible();
    await expect(menu(page)).toHaveAttribute("role", "menu");
    await expect(menu(page)).toHaveAccessibleName(`Actions for ${name}`);
    await expect(rowButton(page, role)).toHaveAttribute("aria-pressed", "true");
    await expect(menuItem(page, "details")).toBeFocused();
    await menuItem(page, "details").click();
    await expect(menu(page)).toHaveCount(0);
    await expect(page.getByTestId(CAFE_TEST_IDS.panel)).toBeVisible();
    await expect(page.getByTestId(CAFE_TEST_IDS.panel).getByRole("heading", { level: 2, name })).toBeVisible();
    expect(p).toEqual([]);
  });

  test("the browser menu never shows over the canvas, a right-click on a character opens the character menu, and on empty canvas opens none", async ({ page }) => {
    await openDemo(page);
    await page.evaluate(() => {
      const w = window as unknown as { __ctx: boolean[] };
      w.__ctx = [];
      window.addEventListener("contextmenu", (e) => w.__ctx.push(e.defaultPrevented));
    });
    const box = (await canvas(page).boundingBox())!;
    await page.mouse.click(box.x + 4, box.y + 4, { button: "right" });
    await expect(menu(page)).toHaveCount(0);
    const found = await scanCanvas(page);
    const [name, at] = Object.entries(found.characters)[0];
    await page.mouse.click(at.x, at.y, { button: "right" });
    await expect(menu(page)).toBeVisible();
    await expect(menuItem(page, "details")).toBeFocused();
    await expect(menu(page)).toHaveAccessibleName(`Actions for ${name}`);
    const prevented = await page.evaluate(() => (window as unknown as { __ctx: boolean[] }).__ctx);
    expect(prevented, "first right-click was on empty canvas, second on a character").toEqual([true, true]);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
  });

  test("a click outside closes the menu", async ({ page }) => {
    await openDemo(page);
    await actionsButton(page, "manager").click();
    await expect(menu(page)).toBeVisible();
    await page.getByTestId("replay-title").click();
    await expect(menu(page)).toHaveCount(0);
  });

  test("the Actions button opens the menu; focus on Details; arrows, Home, End wrap; Escape returns focus", async ({ page }) => {
    await openDemo(page);
    const button = actionsButton(page, "scout_2");
    await expect(button).toHaveAttribute("aria-haspopup", "menu");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toHaveAccessibleName("Actions for Scout 2");
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(menuItem(page, "details")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menuItem(page, "configure")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menuItem(page, "details")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(menuItem(page, "configure")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(menuItem(page, "details")).toBeFocused();
    await page.keyboard.press("End");
    await expect(menuItem(page, "configure")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });

  test("Details by keyboard opens the agent panel; Tab closes the menu", async ({ page }) => {
    await openDemo(page);
    await actionsButton(page, "analyst").focus();
    await page.keyboard.press("Enter");
    await expect(menuItem(page, "details")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu(page)).toHaveCount(0);
    await expect(page.getByTestId(CAFE_TEST_IDS.panel).getByRole("heading", { level: 2, name: "Analyst" })).toBeVisible();
    await actionsButton(page, "pricer").focus();
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(menu(page)).toHaveCount(0);
  });

  test("the ContextMenu key and Shift+F10 on a staff row open the menu", async ({ page }) => {
    await openDemo(page);
    await rowButton(page, "manager").focus();
    await page.keyboard.press("ContextMenu");
    await expect(menu(page)).toBeVisible();
    await expect(menu(page)).toHaveAccessibleName("Actions for Manager");
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await rowButton(page, "checker").focus();
    await page.keyboard.press("Shift+F10");
    await expect(menu(page)).toBeVisible();
    await expect(menu(page)).toHaveAccessibleName("Actions for Checker");
    await expect(menuItem(page, "details")).toBeFocused();
  });

  test("the menu stays inside the window", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 700 });
    await openDemo(page);
    await actionsButton(page, "checker").scrollIntoViewIfNeeded();
    await actionsButton(page, "checker").click();
    await expect(menu(page)).toBeVisible();
    let box = (await menu(page).boundingBox())!;
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(100);
      const next = (await menu(page).boundingBox())!;
      const steady = next.x === box.x && next.y === box.y && next.width === box.width && next.height === box.height;
      box = next;
      if (steady) break;
    }
    const view = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  });

  test("the menu is not offered in the ops view", async ({ page }) => {
    await page.goto("/demo?view=ops");
    await expect(page.getByTestId("replay-map")).toBeVisible({ timeout: 40_000 });
    await expect(actionsButton(page, "manager")).toHaveCount(0);
    await expect(lightButton(page)).toHaveCount(0);
  });
});

test.describe("send off on /demo", () => {
  test("both send items are disabled with the demo reason, nothing opens, no /api call", async ({ page }) => {
    const api = apiCalls(page);
    await openDemo(page);
    for (const role of ["manager", "scout_1"] as const) {
      await actionsButton(page, role).click();
      const send = menuItem(page, "send_off");
      await expect(send).toHaveAttribute("aria-disabled", "true");
      await expect(send).toContainText(CAFE_ACTION_TEXT.demoReadOnly);
      await send.click({ force: true });
      await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog)).toHaveCount(0);
      await expect(menu(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu(page)).toHaveCount(0);
    }
    expect(api).toEqual([]);
  });

  test("the keyboard cannot reach a disabled send item", async ({ page }) => {
    await openDemo(page);
    await actionsButton(page, "manager").focus();
    await page.keyboard.press("Enter");
    await expect(menuItem(page, "details")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menuItem(page, "configure")).toBeFocused();
    await expect(menuItem(page, "send_off")).not.toBeFocused();
  });

  test("/demo has no POST code: no import of sendActions under app/demo, and no loaded script holds the send actions", async ({ page }) => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const f = join(dir, n);
        return statSync(f).isDirectory() ? walk(f) : [f];
      });
    for (const f of walk(join(process.cwd(), "app", "demo")).filter((x) => /\.(ts|tsx)$/.test(x))) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/sendActions|app\/ops/);
    }
    for (const f of ["ReplayPlayer.tsx", "CafeSendDialog.tsx"]) {
      const code = readFileSync(join(process.cwd(), "components", f), "utf8").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
      expect(code, f).not.toMatch(/fetch\(|import .*sendActions|from "@\/app\/ops/);
    }
    const hits: string[] = [];
    page.on("response", async (r) => {
      if (!(r.headers()["content-type"] ?? "").includes("javascript")) return;
      const body = await r.text().catch(() => "");
      if (body.includes("useCafeSendActions")) hits.push(new URL(r.url()).pathname);
    });
    await openDemo(page);
    await page.waitForTimeout(1000);
    expect(hits, "scripts loaded by /demo that contain useCafeSendActions").toEqual([]);
  });
});

test.describe("send off on the ops replay", () => {
  const open = async (page: Page, query = "?view=cafe") => {
    await page.goto(`${replayPagePath(cf.id)}${query}`);
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await pause(page);
  };

  test("manager and scout items read right; the analyst is disabled with a reason", async ({ page }) => {
    await open(page);
    const expected: [CafeRole, string][] = [
      ["manager", "Start a full mission"],
      ["scout_1", "Start a mission focused on Charlottesville"],
      ["scout_2", "Start a mission focused on Richmond"],
      ["scout_3", "Start a mission focused on DC and Northern Virginia"],
    ];
    for (const [role, text] of expected) {
      await actionsButton(page, role).click();
      await expect(menuItem(page, "send_off")).toContainText(text);
      await expect(menuItem(page, "send_off")).toHaveAttribute("aria-disabled", "false");
      await page.keyboard.press("Escape");
    }
    for (const role of ["analyst", "menu", "pricer", "forecaster", "drafter", "checker"] as const) {
      await actionsButton(page, role).click();
      await expect(menuItem(page, "send_off")).toHaveAttribute("aria-disabled", "true");
      await expect(menuItem(page, "send_off")).toContainText(CAFE_ACTION_TEXT.needsEarlierAgents);
      await menuItem(page, "send_off").click({ force: true });
      await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog)).toHaveCount(0);
      await page.keyboard.press("Escape");
    }
  });

  test("the manager dialog: preview, demo ticked, no spend fields; submit follows the problems; Escape returns focus", async ({ page }) => {
    await open(page);
    const trigger = actionsButton(page, "manager");
    await trigger.click();
    await menuItem(page, "send_off").click();
    const dialog = page.getByTestId(CAFE_SEND_TEST_IDS.dialog);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { level: 2 })).toContainText("Start a full mission");
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.demoRun)).toBeChecked();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.confirmSpend)).toHaveCount(0);
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.budget)).toHaveCount(0);
    const submit = page.getByTestId(CAFE_SEND_TEST_IDS.send);
    await expect(submit).toBeDisabled();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.problems)).toContainText("at least 3 characters");
    await page.getByTestId(CAFE_SEND_TEST_IDS.request).fill("  Test: look at markets  ");
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.preview)).toContainText("Test: look at markets");
    const rawPreview = (await page.getByTestId(CAFE_SEND_TEST_IDS.preview).evaluate((el) => el.textContent)) ?? "";
    expect(rawPreview).not.toMatch(/\s{2,}Test/);
    expect(rawPreview).not.toMatch(/markets\s{2,}/);
    await expect(page.getByText("nothing is sent")).toBeVisible();
    await expect(submit).toBeEnabled({ timeout: 10_000 });
    await page.getByTestId(CAFE_SEND_TEST_IDS.request).fill("ab");
    await expect(submit).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("unticking demo shows the spend tick and the budget; submit needs the tick; this test never submits", async ({ page }) => {
    await open(page);
    await actionsButton(page, "manager").click();
    await menuItem(page, "send_off").click();
    await page.getByTestId(CAFE_SEND_TEST_IDS.request).fill("Test: never sent");
    const submit = page.getByTestId(CAFE_SEND_TEST_IDS.send);
    await expect(submit).toBeEnabled({ timeout: 10_000 });
    await page.getByTestId(CAFE_SEND_TEST_IDS.demoRun).uncheck();
    const confirm = page.getByTestId(CAFE_SEND_TEST_IDS.confirmSpend);
    await expect(confirm).toBeVisible();
    await expect(confirm).not.toBeChecked();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.budget)).toContainText(/\$\d+\.\d\d left of \$10\.00/);
    await expect(submit).toBeDisabled();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.problems)).toContainText("This spends up to");
    await page.getByTestId(CAFE_SEND_TEST_IDS.demoRun).check();
    await expect(confirm).toHaveCount(0);
    await expect(submit).toBeEnabled();
    await page.getByTestId(CAFE_SEND_TEST_IDS.cancel).click();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog)).toHaveCount(0);
  });

  test("a scout dialog: region preset, focus joined, another region in the focus is refused", async ({ page }) => {
    await open(page);
    await actionsButton(page, "scout_2").click();
    await menuItem(page, "send_off").click();
    const region = page.getByTestId(CAFE_SEND_TEST_IDS.region);
    await expect(region).toHaveValue("richmond");
    const preview = page.getByTestId(CAFE_SEND_TEST_IDS.preview);
    await expect(preview).toContainText("Richmond");
    await page.getByTestId(CAFE_SEND_TEST_IDS.focus).fill("food trucks");
    await expect(preview).toContainText("Richmond, food trucks");
    const submit = page.getByTestId(CAFE_SEND_TEST_IDS.send);
    await expect(submit).toBeEnabled({ timeout: 10_000 });
    await page.getByTestId(CAFE_SEND_TEST_IDS.focus).fill("and Charlottesville too");
    await expect(submit).toBeDisabled();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.problems)).toContainText("names another region");
    await page.getByTestId(CAFE_SEND_TEST_IDS.focus).fill("");
    await region.selectOption("cville");
    await expect(preview).toContainText("Charlottesville");
    await expect(submit).toBeEnabled();
  });

  test("a 409 keeps the dialog open and shows the message", async ({ page }) => {
    await open(page);
    let posts = 0;
    await page.route("**/api/ops/missions", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      posts += 1;
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: "busy", message: "A mission is already queued or running." }),
      });
    });
    await actionsButton(page, "manager").click();
    await menuItem(page, "send_off").click();
    await page.getByTestId(CAFE_SEND_TEST_IDS.request).fill("Test: busy case");
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.send)).toBeEnabled({ timeout: 10_000 });
    await page.getByTestId(CAFE_SEND_TEST_IDS.send).click();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog).getByRole("alert")).toContainText("already queued or running");
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog)).toBeVisible();
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.send)).toBeEnabled();
    expect(posts).toBe(1);
    expect(page.url()).toContain("/replay");
  });

  test("a demo send posts startedFrom cafe, lands on /ops/<id> with a Cafe: title, and the mission is cancelled after", async ({ page }) => {
    await closeStrayTestMissions();
    await open(page);
    let body: Record<string, unknown> | null = null;
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/ops/missions") body = r.postDataJSON();
    });
    let createdId: string | null = null;
    try {
      await actionsButton(page, "manager").click();
      await menuItem(page, "send_off").click();
      await page.getByTestId(CAFE_SEND_TEST_IDS.request).fill("Test: cafe send check");
      const submit = page.getByTestId(CAFE_SEND_TEST_IDS.send);
      await expect(submit, "a queued or running mission elsewhere blocks the form").toBeEnabled({ timeout: 10_000 });
      await submit.click();
      await page.waitForURL(/\/ops\/[0-9a-f-]{36}$/, { timeout: 30_000 });
      createdId = page.url().split("/").pop()!;
      expect(body).toEqual({ request: "Test: cafe send check", isDemo: true, confirmSpend: false, startedFrom: "cafe" });
      const rows = await sql("SELECT title, is_demo FROM missions WHERE id = $1", [createdId]);
      expect(rows[0].title.startsWith("Cafe: ")).toBe(true);
      expect(rows[0].title).toBe("Cafe: Test: cafe send check");
      expect(rows[0].is_demo).toBe(true);
    } finally {
      if (createdId) await sql("UPDATE missions SET status = 'cancelled', finished_at = now() WHERE id = $1 AND is_demo AND status IN ('queued','running')", [createdId]);
      await closeStrayTestMissions();
    }
  });
});

test.describe("looks", () => {
  test("Configure opens the editor with one select per field, heading focused; Close and Escape return focus", async ({ page }) => {
    const p = problems(page);
    await openDemo(page);
    const trigger = actionsButton(page, "pricer");
    await trigger.click();
    await menuItem(page, "configure").click();
    const editor = page.getByTestId(CAFE_LOOK_TEST_IDS.editor);
    await expect(editor).toBeVisible();
    await expect(editor.getByRole("heading", { name: /Look of Pricer/ })).toBeFocused();
    for (const field of CAFE_LOOK_FIELDS) {
      const select = page.getByTestId(cafeLookFieldTestId(field));
      await expect(select).toBeVisible();
      await expect(select.locator("option")).toHaveCount(CAFE_LOOK_OPTIONS[field].length);
    }
    await page.getByTestId(CAFE_LOOK_TEST_IDS.close).click();
    await expect(editor).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await menuItem(page, "configure").click();
    await expect(editor).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
    expect(p).toEqual([]);
  });

  test("a change is saved as an override, survives a reload; Reset to default clears it", async ({ page }) => {
    const p = problems(page);
    const api = apiCalls(page);
    await openDemo(page);
    await actionsButton(page, "manager").click();
    await menuItem(page, "configure").click();
    const outfit = page.getByTestId(cafeLookFieldTestId("outfitColour"));
    const original = await outfit.inputValue();
    const wanted = CAFE_LOOK_OPTIONS.outfitColour.find((o) => o !== original)!;
    await outfit.selectOption(wanted);
    await page.getByTestId(cafeLookFieldTestId("hairStyle")).selectOption("bun");
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), CAFE_LOOK.storageKey);
    expect(saved).toEqual({ manager: { outfitColour: wanted, hairStyle: "bun" } });
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await pause(page);
    await actionsButton(page, "manager").click();
    await menuItem(page, "configure").click();
    await expect(page.getByTestId(cafeLookFieldTestId("outfitColour"))).toHaveValue(wanted);
    await expect(page.getByTestId(cafeLookFieldTestId("hairStyle"))).toHaveValue("bun");
    await page.getByTestId(CAFE_LOOK_TEST_IDS.reset).click();
    await expect(page.getByTestId(cafeLookFieldTestId("outfitColour"))).toHaveValue(original);
    expect(await page.evaluate((k) => localStorage.getItem(k), CAFE_LOOK.storageKey)).toBeNull();
    expect(api).toEqual([]);
    expect(p).toEqual([]);
  });

  test("the editor for one role does not change another role", async ({ page }) => {
    await openDemo(page);
    await actionsButton(page, "scout_1").click();
    await menuItem(page, "configure").click();
    await page.getByTestId(cafeLookFieldTestId("skinTone")).selectOption("tone6");
    await page.getByTestId(CAFE_LOOK_TEST_IDS.close).click();
    await actionsButton(page, "scout_3").click();
    await menuItem(page, "configure").click();
    await expect(page.getByTestId(cafeLookFieldTestId("skinTone"))).not.toHaveValue("tone6");
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), CAFE_LOOK.storageKey);
    expect(Object.keys(saved)).toEqual(["scout_1"]);
  });

  test("a changed look changes the picture of the canvas", async ({ page }) => {
    await openDemo(page);
    await page.waitForTimeout(1500);
    const shot = () => canvas(page).locator("canvas").screenshot({ animations: "disabled" });
    const before = await shot();
    await actionsButton(page, "manager").click();
    await menuItem(page, "configure").click();
    for (const [field, value] of [["outfitColour", "berry"], ["skinTone", "tone1"], ["hairColour", "blonde"], ["hairStyle", "long"], ["accessory", "glasses"], ["build", "tall"]] as const) {
      await page.getByTestId(cafeLookFieldTestId(field)).selectOption(value);
    }
    await page.waitForTimeout(1500);
    const after = await shot();
    expect(after.equals(before)).toBe(false);
  });

  test("bad saved values are dropped without a crash, good fields in the same entry are kept", async ({ page }) => {
    const p = problems(page);
    await page.goto("/demo?view=cafe");
    await page.evaluate(
      (k) => localStorage.setItem(k, JSON.stringify({ manager: { hairStyle: "mohawk", outfitColour: "plum" }, chef: { build: "tall" }, scout_1: 7 })),
      CAFE_LOOK.storageKey,
    );
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await pause(page);
    await actionsButton(page, "manager").click();
    await menuItem(page, "configure").click();
    await expect(page.getByTestId(cafeLookFieldTestId("outfitColour"))).toHaveValue("plum");
    await expect(page.getByTestId(cafeLookFieldTestId("hairStyle"))).not.toHaveValue("mohawk");
    await page.getByTestId(CAFE_LOOK_TEST_IDS.close).click();
    expect(p).toEqual([]);
    await page.evaluate((k) => localStorage.setItem(k, "{broken json"), CAFE_LOOK.storageKey);
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    expect(p).toEqual([]);
  });

  test("the editor also works on the ops replay", async ({ page }) => {
    await page.goto(`${replayPagePath(cf.id)}?view=cafe`);
    await expect(canvas(page)).toBeVisible({ timeout: 40_000 });
    await pause(page);
    await actionsButton(page, "drafter").click();
    await menuItem(page, "configure").click();
    await expect(page.getByTestId(CAFE_LOOK_TEST_IDS.editor)).toBeVisible();
  });
});

test.describe("pages and accessibility", () => {
  test("no console errors through a full tour of night, menu, details, configure on /demo", async ({ page }) => {
    const p = problems(page);
    await openDemo(page);
    await lightButton(page).click();
    await actionsButton(page, "manager").click();
    await menuItem(page, "details").click();
    await actionsButton(page, "scout_1").click();
    await menuItem(page, "configure").click();
    await page.getByTestId(cafeLookFieldTestId("accessory")).selectOption("glasses");
    await page.getByTestId("replay-restart").click();
    await page.getByTestId("replay-speed-5").click();
    await page.waitForTimeout(4000);
    await lightButton(page).click();
    expect(p).toEqual([]);
  });

  test("headings do not skip, every button and select has a name, with the editor and panel open", async ({ page }) => {
    await openDemo(page);
    await actionsButton(page, "manager").click();
    await menuItem(page, "details").click();
    await actionsButton(page, "analyst").click();
    await menuItem(page, "configure").click();
    const levels = await page.locator("main h1, main h2, main h3, main h4").evaluateAll((els) => els.map((e) => Number(e.tagName.slice(1))));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `heading ${i} of ${levels}`).toBeLessThanOrEqual(1);
    const unnamed = await page.locator("main button, main select, main input").evaluateAll((els) =>
      els.filter((e) => {
        const el = e as HTMLInputElement;
        const label = el.labels && el.labels.length > 0 ? el.labels[0].textContent : "";
        return !(e.getAttribute("aria-label") || (e.textContent ?? "").trim() || (label ?? "").trim());
      }).map((e) => e.outerHTML.slice(0, 120)),
    );
    expect(unnamed).toEqual([]);
  });

  test("keyboard focus is visible on the Actions button and the editor buttons", async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press("Shift");
    const ringOf = (loc: ReturnType<Page["getByTestId"]>) =>
      loc.evaluate((el) => {
        const s = getComputedStyle(el);
        return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
      });
    await actionsButton(page, "manager").focus();
    expect(await ringOf(actionsButton(page, "manager")), "Actions button").toBe(true);
    await actionsButton(page, "manager").click();
    await menuItem(page, "configure").click();
    await page.keyboard.press("Shift");
    await page.getByTestId(CAFE_LOOK_TEST_IDS.reset).focus();
    expect(await ringOf(page.getByTestId(CAFE_LOOK_TEST_IDS.reset)), "Reset button").toBe(true);
    await page.getByTestId(cafeLookFieldTestId("build")).focus();
    expect(await ringOf(page.getByTestId(cafeLookFieldTestId("build"))), "build select").toBe(true);
  });

  test("/cafe still loads with no errors, draws, and has no menu or send controls", async ({ page }) => {
    const p = problems(page);
    await page.goto("/cafe?stats");
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 40_000 });
    const roomCalls = async () => Number(/draw calls (\d+)/.exec((await page.locator("#cafe-stats").textContent()) ?? "")?.[1]);
    await expect.poll(roomCalls, { timeout: 20_000 }).toBeGreaterThan(0);
    expect(await roomCalls()).toBeLessThan(150);
    await expect(page.getByTestId(CAFE_SEND_TEST_IDS.dialog)).toHaveCount(0);
    await expect(menu(page)).toHaveCount(0);
    expect(p).toEqual([]);
  });
});

test.describe("budget", () => {
  async function peak(page: Page, positions: number) {
    const max = Number(await page.getByTestId("replay-scrubber").getAttribute("max"));
    let top = 0;
    for (let i = 0; i <= positions; i++) {
      await scrub(page, Math.round((max * i) / positions));
      await page.waitForTimeout(1200);
      top = Math.max(top, await drawCalls(page));
    }
    return top;
  }

  for (const mode of ["day", "night"] as const) {
    test(`draw calls under 150 on /demo cafe view in ${mode}`, async ({ page }) => {
      await openDemo(page, "?view=cafe&stats");
      await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
      if (mode === "night") {
        await lightButton(page).click();
        await expect.poll(() => dataLighting(page)).toBe("night");
      }
      const top = await peak(page, 10);
      console.log(`MEASURED peak draw calls on /demo cafe (${mode}): ${top}`);
      expect(top).toBeGreaterThan(0);
      expect(top).toBeLessThan(150);
    });
  }

  for (const mode of ["day", "night"] as const) {
    test(`draw calls under 150 at the busiest moment of the ops replay in ${mode}`, async ({ page }) => {
      await page.goto(`${replayPagePath(cf.id)}?view=cafe&stats`);
      await expect(page.getByTestId(CAFE_TEST_IDS.stats)).toBeVisible({ timeout: 40_000 });
      await pause(page);
      if (mode === "night") {
        await lightButton(page).click();
        await expect.poll(() => dataLighting(page)).toBe("night");
      }
      const top = await peak(page, 14);
      console.log(`MEASURED peak draw calls on the ops replay cafe (${mode}): ${top}`);
      expect(top).toBeGreaterThan(0);
      expect(top).toBeLessThan(150);
    });
  }
});
