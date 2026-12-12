import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv, OWNER_STATE } from "./e2e/env";

/**
 * Critical flows only (CLAUDE.md), against the LOCAL Supabase stack only:
 *   npx supabase start && npx supabase db reset   (applies all migrations)
 *   cp .env.test.example .env.test                (fill keys from `npx supabase status`)
 *   npx playwright test
 * loadTestEnv() refuses to run unless the Supabase URL is 127.0.0.1/localhost.
 * The dev server is started fresh with .env.test values (never reused), so it
 * can't be a server pointed at production.
 */
const env = loadTestEnv();
const PORT = 3100;
/** Specs that need AI intake OFF (the way production runs) live in playwright.flag-off.config.ts. */
export const FLAG_OFF_SPEC = /ai-intake-off\.spec\.ts$/;
/** The CSP crawl needs a production build and has its own config (playwright.csp.config.ts). */
export const CSP_SPEC = /csp-crawl\.spec\.ts$/;

export default defineConfig({
  testDir: "./e2e",
  testIgnore: [FLAG_OFF_SPEC, CSP_SPEC],
  outputDir: process.env.E2E_OUTPUT_DIR ?? "test-results",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    storageState: OWNER_STATE,
  },
  projects: [
    { name: "mobile-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: false,
    timeout: 180_000,
    // process.env wins over .env.local in Next, so these replace every production value.
    // AI intake runs against the built-in mock model (it only works on a local Supabase URL, never in a production build).
    env: { ...env, AI_INTAKE_ENABLED: "1", AI_INTAKE_MOCK: "1", NEXT_DIST_DIR: ".next-e2e" },
  },
});
