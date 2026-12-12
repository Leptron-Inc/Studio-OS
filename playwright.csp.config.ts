import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv } from "./e2e/env";

/**
 * Day 14 step 10: the CSP crawl. Builds a PRODUCTION bundle (a dev server needs eval and a hot-reload socket, so it cannot show
 * what production does) against the LOCAL Supabase stack, starts it on :3400 and walks every page group as owner, manager, crew
 * and signed out, with a securitypolicyviolation listener on. It fails on any violation. It needs no global setup: the spec makes
 * its own throwaway studio and logins and removes them.
 *   npx playwright test -c playwright.csp.config.ts
 * The build goes to its own folder (.next-csp), so a running demo:dev or e2e server is not disturbed.
 */
const env = loadTestEnv();
const PORT = 3400;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /csp-crawl\.spec\.ts$/,
  outputDir: "test-results-csp",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 240_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 600_000,
    // process.env wins over .env.local in Next, so these replace every production value (NEXT_PUBLIC_* are fixed at build time).
    env: { ...env, NEXT_DIST_DIR: ".next-csp" },
  },
});
