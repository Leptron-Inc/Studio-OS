import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv, OWNER_STATE } from "./e2e/env";
import { FLAG_OFF_SPEC } from "./playwright.config";

/**
 * Runs only the specs that need AI intake switched OFF, like production: no AI_INTAKE_* variable at all.
 *   npx playwright test -c playwright.flag-off.config.ts
 * Local Supabase only (loadTestEnv refuses anything else). Own dev server on :3101, so run it after the main
 * suite, not at the same time (two dev servers cannot share one .next folder).
 */
const env = loadTestEnv();
const PORT = 3101;

export default defineConfig({
  testDir: "./e2e",
  testMatch: FLAG_OFF_SPEC,
  outputDir: "test-results-flag-off",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", storageState: OWNER_STATE },
  projects: [
    { name: "phone-390", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "laptop-1024", use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 } } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
    // exactly the local test env; no AI variable of any kind
    env: { ...env, AI_INTAKE_ENABLED: "", AI_INTAKE_MOCK: "", NEXT_DIST_DIR: ".next-e2e" },
  },
});
