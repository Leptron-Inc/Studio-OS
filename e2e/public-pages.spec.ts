import { expect, test } from "@playwright/test";
import { readTestStudio } from "./env";

/** Day 13, part A: no landing page in the app; legal pages, robots, sitemap and noindex on the enquiry form. Signed out. */
test.use({ storageState: { cookies: [], origins: [] } });

test("/ goes to sign-in, no marketing page in the app", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login$/);
});

for (const [path, heading] of [["/privacy", "Privacy"], ["/terms", "Terms"]] as const) {
  test(`${path}: readable, placeholders visible, AI wording only where it applies`, async ({ page }) => {
    const res = await page.goto(path, { waitUntil: "networkidle" });
    expect(res!.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    const text = await page.locator("main").innerText();
    expect(text).toContain("[contact email]"); // the owner fills these in; nothing ships half-written by accident
    // The test server runs with AI intake on (mocked), so /privacy must say so; /terms never mentions it.
    // (With the flag off the privacy text is hidden: src/lib/flags.test.ts covers the flag itself.)
    if (path === "/privacy") expect(text).toContain("Amazon Bedrock");
    else expect(text).not.toMatch(/Bedrock|artificial/);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test("robots.txt and sitemap.xml list only public pages", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/app/);
  expect(robots).toMatch(/Disallow: \/auth/);
  expect(robots).not.toMatch(/Disallow: \/(q|p|e)\b/); // those carry noindex instead, which a crawler can only read if it may fetch them
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/privacy");
  expect(sitemap).toContain("/terms");
  expect(sitemap).not.toMatch(/\/(app|q|p|e|auth|login)\b/);
});

test("the public enquiry form is noindex (header and meta)", async ({ page }) => {
  const res = await page.goto(`/e/${readTestStudio().slug}`, { waitUntil: "networkidle" });
  expect(res!.status()).toBe(200);
  expect(res!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
