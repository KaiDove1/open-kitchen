import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.CAPTURE_PORT ?? 3317);

export default defineConfig({
  testDir: ".",
  testMatch: /video\.capture\.ts/,
  outputDir: "../../demo-capture/.raw/video",
  workers: 1,
  fullyParallel: false,
  reporter: "list",
  timeout: 120_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${port}`,
    headless: true,
    launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
    viewport: { width: 1280, height: 720 },
    video: { mode: "on", size: { width: 1280, height: 720 } },
  },
  webServer: {
    command: `npm run build && npm run start -- -H 127.0.0.1 -p ${port}`,
    url: `http://127.0.0.1:${port}/demo`,
    reuseExistingServer: true,
    timeout: 300_000,
    env: { DEMO_MODE: "true", DATABASE_URL: "" },
  },
});
