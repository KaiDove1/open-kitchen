import { test, expect } from "@playwright/test";

const base = process.env.DEMO_PROD_URL;
test.skip(!base, "set DEMO_PROD_URL to a running `next start` to run the production check");
test.use({ baseURL: base });

const MISSION_ID = "00000000-0000-4000-8000-000000000000";

const DEV_ONLY_PAGES = [
  "/cafe/line",
  "/cafe/line?mode=night",
  "/cafe/characters/android",
  "/cafe/characters/agents",
  "/ops",
  "/ops/scoreboard",
  "/crew",
  `/ops/${MISSION_ID}`,
];

const DEV_ONLY_GET = ["/api/ops/missions", "/api/ops/scoreboard", "/api/crew", `/api/ops/missions/${MISSION_ID}`];

const DEV_ONLY_POST = ["/api/ops/missions", `/api/ops/approvals/${MISSION_ID}`];

test("production: dev-only pages answer 404 while /cafe and /demo answer 200", async ({ request }) => {
  for (const path of DEV_ONLY_PAGES) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await request.get("/cafe")).status()).toBe(200);
  expect((await request.get("/demo")).status()).toBe(200);
});

test("production: dev-only GET endpoints answer 404", async ({ request }) => {
  for (const path of DEV_ONLY_GET) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});

test("production: dev-only POST endpoints answer 404 and the other methods are not served", async ({ request }) => {
  for (const path of DEV_ONLY_POST) {
    const response = await request.post(path, { data: {}, headers: { origin: base ?? "" } });
    expect(response.status(), path).toBe(404);
  }
  for (const path of DEV_ONLY_PAGES) {
    expect((await request.post(path, { data: {} })).status(), path).not.toBe(200);
  }
});
