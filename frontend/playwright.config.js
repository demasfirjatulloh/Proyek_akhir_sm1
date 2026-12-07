import { defineConfig } from "@playwright/test";
import path from "node:path";
import os from "node:os";

const artifactsDir =
  process.env.PHASE10_ARTIFACTS ||
  path.resolve(os.homedir(), "phase10-batch2-artifacts");

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: path.join(artifactsDir, "test-results"),
  reporter: [
    ["list"],
    ["html", {
      outputFolder: path.join(artifactsDir, "playwright-report"),
      open: "never",
    }],
  ],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: "http://127.0.0.1:5173",
    viewport: { width: 1440, height: 900 },
    timezoneId: "Asia/Jakarta",
    locale: "id-ID",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "desktop",
      testIgnore: /p0-mobile-small\.spec\.js|admin-crud-mobile\.spec\.js/,
      use: {
        browserName: "chromium",
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: "mobile",
      testIgnore: /p0-mobile-small\.spec\.js/,
      use: {
        browserName: "chromium",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
      },
    },
    {
      name: "mobile-small",
      testMatch: /(p0-mobile-small|admin-crud-mobile)\.spec\.js/,
      use: {
        browserName: "chromium",
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
      },
    },
    {
      name: "mobile-360-a11y",
      testMatch: /a11y\.spec\.js/,
      use: {
        browserName: "chromium",
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
      },
    },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      VITE_API_BASE_URL: "/api",
    },
  },
});
