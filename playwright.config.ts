import { defineConfig, devices } from "@playwright/test";

/**
 * Critical flows only (CLAUDE.md). Runs against `next dev` on port 3100.
 *   E2E_STUDIO_SLUG=<your slug> npx playwright test
 * Tests that need a studio are skipped when E2E_STUDIO_SLUG is unset.
 * Note: these run against the linked Supabase project; the enquiry test
 * creates one real lead named "Playwright Test".
 */
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  outputDir: process.env.E2E_OUTPUT_DIR ?? "test-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "mobile-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
