import { defineConfig, devices } from "@playwright/test";

// Tests run against the dev server that is already running (start it with `npm run dev`).
// add webServer for CI later
export default defineConfig({
  testDir: "./tests",
  testMatch: /.*\.spec\.ts/,
  testIgnore: /capture\//,
  workers: 1, // each 3D page holds a WebGL context; parallel browsers run out of them
  fullyParallel: false,
  reporter: "list",
  use: { baseURL: process.env.PW_BASE_URL ?? "http://127.0.0.1:3000" },
  projects: [
    {
      name: "functional",
      use: { ...devices["Desktop Chrome"], headless: true },
      testIgnore: /.*\.perf\.spec\.ts/,
    },
    {
      // Kai runs this by hand on his laptop: npm run test:perf
      name: "perf",
      use: { ...devices["Desktop Chrome"], headless: false },
      testMatch: /.*\.perf\.spec\.ts/,
    },
  ],
});
