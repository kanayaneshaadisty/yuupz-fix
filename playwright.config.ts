import nextEnv from "@next/env";
import { defineConfig, devices } from "@playwright/test";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), true);

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";
process.env.BETTER_AUTH_URL = baseURL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 90_000,
  globalTimeout: 10 * 60 * 1_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]]
    : "list",
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1440, height: 1_000 },
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev:local-mongo",
    url: new URL("/api/health", baseURL).toString(),
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      ...process.env,
      BETTER_AUTH_URL: baseURL,
      NEXT_TELEMETRY_DISABLED: "1",
      SEED_DEMO_DATA: "true",
      YUUPZ_LOCAL_PORT: process.env.YUUPZ_LOCAL_PORT ?? "3100",
    },
  },
});
