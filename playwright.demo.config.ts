import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv } from "./e2e/env";

/**
 * Runs the crew-access and demo-link-dev specs against the demo dev server that `npm run demo:dev` already started on :3200
 * (same local Supabase stack, same code). It does not start a server and needs no global setup: the spec builds its
 * own throwaway studio and signs in with real password logins.
 *   npx playwright test -c playwright.demo.config.ts
 * Local Supabase only (loadTestEnv refuses anything else).
 */
loadTestEnv();

export default defineConfig({
  testDir: "./e2e",
  testMatch: /(crew-access|demo-link-dev)\.spec\.ts$/,
  outputDir: "test-results-demo",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://localhost:3200", trace: "retain-on-failure" },
  projects: [
    { name: "mobile-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
