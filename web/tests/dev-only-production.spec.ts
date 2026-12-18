import { test, expect } from "@playwright/test";

const base = process.env.DEMO_PROD_URL;
test.skip(!base, "set DEMO_PROD_URL to a running `next start` to run the production check");
test.use({ baseURL: base });

const DEV_ONLY = ["/cafe/line", "/cafe/line?mode=night", "/cafe/characters/android", "/cafe/characters/agents"];

test("production: dev-only pages answer 404 while /cafe and /demo answer 200", async ({ request }) => {
  for (const path of DEV_ONLY) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await request.get("/cafe")).status()).toBe(200);
  expect((await request.get("/demo")).status()).toBe(200);
});
