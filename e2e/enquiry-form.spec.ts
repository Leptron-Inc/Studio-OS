import { expect, test } from "@playwright/test";

import { readTestStudio } from "./env";

/**
 * Public enquiry form /e/[slug]: first leg of critical flow 1.
 * Local Supabase only (see playwright.config.ts); the studio comes from global-setup.
 */
const shots = process.env.E2E_SCREENSHOT_DIR;

test("unknown slug shows a clean not-found page", async ({ page }, info) => {
  const res = await page.goto("/e/no-such-studio-zz");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This enquiry link doesn't exist" })).toBeVisible();
  const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((e) => e.getAttribute("content")));
  expect(robots.length).toBeGreaterThan(0);
  expect(robots.every((c) => c?.includes("noindex"))).toBe(true);
  info.annotations.push({ type: "status", description: String(res?.status()) });
  if (shots) await page.screenshot({ path: `${shots}/not-found-${info.project.name}.png`, fullPage: true });
});

test.describe("with the test studio", () => {
  // Public pages: no studio login
  test.use({ storageState: { cookies: [], origins: [] } });
  const slug = () => readTestStudio().slug;

  test("shows the studio, validates, and submits", async ({ page }, info) => {
    await page.goto(`/e/${slug()}`);
    const studioName = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
    expect(studioName.length).toBeGreaterThan(1);
    if (shots) await page.screenshot({ path: `${shots}/form-${info.project.name}.png`, fullPage: true });

    // Required fields
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByText("Please enter your name")).toBeVisible();
    await expect(page.getByText("Please enter your phone number")).toBeVisible();

    // The form treats submissions under 2s as bots, so fill like a person.
    await page.getByLabel("Your name").fill("Playwright Test");
    await page.getByLabel("WhatsApp number").fill("90000 00001");
    await page.getByLabel("City").fill("Mumbai");
    await page.getByLabel("Anything else?").fill("Automated test from Playwright. Safe to mark lost.");
    await page.waitForTimeout(2200);
    await page.getByRole("button", { name: "Send enquiry" }).click();

    await expect(page.getByRole("heading", { name: "Thanks, Playwright!" })).toBeVisible();
    await expect(page.getByText(`${studioName} will WhatsApp you shortly.`)).toBeVisible();
    const wa = page.getByRole("link", { name: `Chat with ${studioName}` });
    await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/\d{10,15}\?text=/);
    if (shots) await page.screenshot({ path: `${shots}/success-${info.project.name}.png`, fullPage: true });
  });

  test("honeypot: bots see success, nothing is saved", async ({ page }) => {
    await page.goto(`/e/${slug()}`);
    await page.getByLabel("Your name").fill("Honeypot Bot");
    await page.getByLabel("WhatsApp number").fill("90000 00002");
    // Hidden from people; a bot fills every field
    await page.locator("#company").fill("Acme Bots", { force: true });
    await page.waitForTimeout(2200);
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByRole("heading", { name: "Thanks, Honeypot!" })).toBeVisible();
    // The shell checks the database afterwards: no lead named "Honeypot Bot".
  });

  test("honeypot field is not reachable by keyboard or screen readers", async ({ page }) => {
    await page.goto(`/e/${slug()}`);
    const hp = page.locator("#company");
    await expect(hp).toHaveAttribute("tabindex", "-1");
    await expect(page.locator('[aria-hidden="true"]:has(#company)')).toHaveCount(1);
    const box = await hp.boundingBox();
    expect(box && box.x + box.width).toBeLessThan(0); // off-screen
  });
});
