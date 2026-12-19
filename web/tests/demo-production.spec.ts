import { test, expect } from "@playwright/test";
import { DEMO_BUNDLE } from "../lib/demo/demoBundle";
import { DEMO_TEST_IDS, DEMO_TEXT, demoCostText, demoPagePath } from "../lib/contracts/demo";
import { CAFE_TEST_IDS } from "../lib/contracts/cafe";
import { replayApiPath, replayPagePath } from "../lib/contracts/replay";

// Step 13 production check (docs/WEB.md section 5). Runs only when DEMO_PROD_URL is set, so `npm run test:e2e` against
// the dev server skips it. By hand: `npm run build`, then
//   DATABASE_URL=postgres://none@127.0.0.1:1/none npx next start -H 127.0.0.1 -p <free port>
// and run: DEMO_PROD_URL=http://127.0.0.1:<port> npx playwright test --project=functional tests/demo-production.spec.ts
const base = process.env.DEMO_PROD_URL;
test.skip(!base, "set DEMO_PROD_URL to a running `next start` to run the production check");
test.setTimeout(90_000);
test.use({ baseURL: base });

const IGNORED = [/GL Driver Message/, /THREE\.Clock/, /PCFSoftShadowMap/, /React DevTools/];
const TOTAL = DEMO_BUNDLE.events.length;
const SOME_ID = "00000000-0000-4000-8000-000000000001";

for (const view of ["ops", "cafe"] as const) {
  test(`production: ${demoPagePath(view)} answers 200, has no console error and plays with no /api request`, async ({ page }) => {
    const problems: string[] = [];
    const requests: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
    });
    page.on("request", (r) => requests.push(new URL(r.url()).pathname));
    const res = await page.goto(demoPagePath(view));
    expect(res!.status()).toBe(200);
    await expect(page.getByTestId(DEMO_TEST_IDS.banner)).toBeVisible();
    await expect(page.getByTestId(DEMO_TEST_IDS.cost)).toHaveText(demoCostText(DEMO_BUNDLE.mission.costUsd));
    await expect(page.getByTestId(DEMO_TEST_IDS.ownerApproved)).toHaveText(DEMO_TEXT.ownerApproved);
    if (view === "cafe") await expect(page.getByTestId(CAFE_TEST_IDS.canvas)).toBeVisible();
    await expect(page.getByTestId("replay-position")).toHaveText(`${TOTAL} of ${TOTAL} events shown`, { timeout: 60_000 });
    expect(requests.filter((p) => p.startsWith("/api"))).toEqual([]);
    expect(problems).toEqual([]);
  });
}

for (const [path, testId] of [["/demo/trace", "trace-tree"], ["/how-it-works", "how-hero"]] as const) {
  test(`production: ${path} answers 200, has no console error and makes no /api request`, async ({ page }) => {
    const problems: string[] = [];
    const requests: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !IGNORED.some((r) => r.test(m.text()))) problems.push(m.text());
    });
    page.on("request", (r) => requests.push(new URL(r.url()).pathname));
    const res = await page.goto(path);
    expect(res!.status()).toBe(200);
    await expect(page.getByTestId(testId)).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(requests.filter((p) => p.startsWith("/api"))).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test("production: public pages send the security headers and no X-Powered-By", async ({ request }) => {
  for (const path of ["/", demoPagePath("ops"), demoPagePath("cafe"), "/cafe", "/demo/trace", "/how-it-works"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"], path).toContain("object-src 'none'");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

test("production: /ops, /ops/<id>/replay and the replay API answer 404", async ({ request }) => {
  for (const path of ["/ops", "/ops/scoreboard", replayPagePath(SOME_ID), replayPagePath(SOME_ID, "cafe"), replayApiPath(SOME_ID), "/api/ops/missions"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
  }
});
