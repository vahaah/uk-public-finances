import { defineConfig, devices } from "@playwright/test";

const port = 3000;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;
const browser = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...browser,
  },
  projects: [
    {
      name: "1280",
      testIgnore: /layout-guard|axe|charts-a11y/,
      use: { viewport: { width: 1280, height: 900 } },
    },
    {
      name: "390",
      testIgnore: /layout-guard|axe|charts-a11y/,
      use: { viewport: { width: 390, height: 844 } },
    },
    {
      name: "layout",
      testMatch: /layout-guard\.spec\.ts/,
    },
    {
      name: "a11y",
      testMatch: /axe\.spec\.ts|charts-a11y\.spec\.ts/,
      use: { viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npm run start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
