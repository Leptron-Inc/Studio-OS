import { expect, test, type Page } from "@playwright/test";

import { readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Public enquiry form /e/[slug]: first leg of critical flow 1.
 * Local Supabase only (see playwright.config.ts); the studio comes from global-setup.
 */
const shots = process.env.E2E_SCREENSHOT_DIR;
/** Unique per run, so a count of "leads with this name" can only see this run's rows. */
const run = Date.now().toString(36);

/**
 * A bot fills every field it finds in the HTML. The trap is inert, so Playwright's fill() (real focus and typing) cannot
 * write into it, exactly like a person; set the value the way a script that edits the DOM or posts the form would.
 */
async function botFill(page: Page, value: string) {
  await page.locator("#hp_ref").evaluate((el, v) => {
    // the native setter, so React's value tracker sees the change (a plain `el.value = v` is swallowed)
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

async function leadCount(name: string) {
  const { count } = await localAdmin().from("leads").select("id", { count: "exact", head: true }).eq("studio_id", readTestStudio().studioId).eq("name", name);
  return count ?? 0;
}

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
    await page.getByLabel("Your name").fill(`Honeypot Bot ${run}`);
    await page.getByLabel("WhatsApp number").fill("90000 00002");
    // Hidden from people; a bot fills every field in the DOM
    await botFill(page, "Acme Bots");
    await page.waitForTimeout(2200);
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByRole("heading", { name: "Thanks, Honeypot!" })).toBeVisible();
    expect(await leadCount(`Honeypot Bot ${run}`)).toBe(0);
  });

  test("honeypot is invisible, inert, and not in the accessibility tree", async ({ page }) => {
    await page.goto(`/e/${slug()}`);
    const hp = page.locator("#hp_ref");
    await expect(hp).toHaveAttribute("tabindex", "-1");
    await expect(page.locator("[inert]:has(#hp_ref)")).toHaveCount(1);
    await expect(page.locator('[aria-hidden="true"]:has(#hp_ref)')).toHaveCount(1);
    const box = await hp.boundingBox();
    expect(box && box.x + box.width).toBeLessThan(0); // off-screen
    // Not reachable by assistive technology or by keyboard
    await expect(page.getByRole("textbox", { name: "Leave this empty" })).toHaveCount(0);
    await page.getByLabel("City").focus();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.id)).not.toBe("hp_ref");
    }
    // No pointer can land on it either (inert: not hit-testable)
    await expect(hp.click({ timeout: 1500, force: true })).rejects.toThrow();
  });

  test("nothing on the form carries a name that browser autofill recognises as a company", async ({ page }) => {
    await page.goto(`/e/${slug()}`);
    await expect(page.locator('input[name="company"], #company, [autocomplete="organization"], [autocomplete="organization-title"]')).toHaveCount(0);
    await expect(page.getByText("Company", { exact: true })).toHaveCount(0);
  });

  /**
   * A page cached during a deploy still posts the old field name. Simulate it by renaming the key in the real
   * Server Action request: `hp_ref` -> `company`.
   */
  async function postWithOldName(page: Page, name: string, phone: string, trap: string) {
    // Its own client IP: submit_enquiry allows 5 enquiries per IP per 10 minutes, and the rest of the suite shares one.
    await page.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${1 + Math.floor(Math.random() * 250)}` });
    await page.route("**/e/**", async (route) => {
      const req = route.request();
      const body = req.postData();
      if (req.method() === "POST" && body && body.includes('"hp_ref"')) {
        await route.continue({ postData: body.replace('"hp_ref"', '"company"') });
      } else await route.continue();
    });
    await page.goto(`/e/${slug()}`);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("WhatsApp number").fill(phone);
    if (trap) await botFill(page, trap);
    await page.waitForTimeout(2200);
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByRole("heading", { name: /^Thanks/ })).toBeVisible();
  }

  test("a cached page posting the OLD field name: a filled trap is still a bot", async ({ page }) => {
    await postWithOldName(page, `Legacy Bot ${run}`, "90000 00003", "Acme Bots");
    expect(await leadCount(`Legacy Bot ${run}`)).toBe(0);
  });

  test("a cached page posting the OLD field name with it empty: a real enquiry is saved", async ({ page }, info) => {
    // a phone per project: the same number twice within 10 minutes is a duplicate, not a new lead
    await postWithOldName(page, `Legacy Visitor ${run}`, info.project.name.startsWith("mobile") ? "90000 00014" : "90000 00004", "");
    expect(await leadCount(`Legacy Visitor ${run}`)).toBe(1);
  });
});
