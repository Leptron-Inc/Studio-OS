import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv, readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * "Paste a chat" while AI intake is OFF (how production runs): owners and managers see a disabled
 * "Coming soon" button, crew never see it, and it opens nothing and calls no server code.
 * Runs only under playwright.flag-off.config.ts (a server with no AI_INTAKE_* variable). Local Supabase only.
 */
const admin = localAdmin();
const env = loadTestEnv();
const password = "ai-off-e2e-pw-1";
const userIds: string[] = [];
let managerEmail = "";
let crewEmail = "";

async function memberContext(browser: Browser, email: string) {
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(error?.message);
  return browser.newContext({
    storageState: { cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
  });
}

test.beforeAll(async () => {
  const { studioId } = readTestStudio();
  const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  for (const [role, name] of [["manager", "Off Manager"], ["crew", "Off Crew"]] as const) {
    const email = `ai-off-${role}-${run}@example.test`;
    const u = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
    if (u.error || !u.data.user) throw new Error(`user: ${u.error?.message}`);
    userIds.push(u.data.user.id);
    const m = await admin.from("studio_members").insert({ studio_id: studioId, user_id: u.data.user.id, role });
    if (m.error) throw new Error(`member: ${m.error.message}`);
    if (role === "manager") managerEmail = email; else crewEmail = email;
  }
});

test.afterAll(async () => {
  const { studioId } = readTestStudio();
  for (const id of userIds) {
    await admin.from("studio_members").delete().eq("studio_id", studioId).eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
});

const shots = process.env.E2E_SCREENSHOT_DIR;
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function checkDisabledButton(page: Page) {
  const serverCalls: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST") serverCalls.push(r.url()); });
  await page.goto("/app/enquiries", { waitUntil: "networkidle" });
  const button = page.getByRole("button", { name: "Paste a chat" });
  await expect(button).toBeVisible();
  await expect(button).toBeDisabled();
  await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
  await expect(page.getByText("Paste a WhatsApp chat and we'll fill in the enquiry for you.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add enquiry" })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0); // the header still fits
  if (shots) await page.screenshot({ path: `${shots}/paste-chat-coming-soon-${page.viewportSize()?.width}.png` });
  serverCalls.length = 0;
  await button.click({ force: true }); // a disabled button: nothing may happen
  await page.getByText("Coming soon", { exact: true }).click();
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("Pasted chat")).toHaveCount(0);
  expect(serverCalls).toEqual([]); // no server action, no network write
}

test("owner sees the disabled Coming soon button; it opens nothing and calls no server code", async ({ page }) => {
  await checkDisabledButton(page);
});

test("manager sees it too", async ({ browser }) => {
  const ctx = await memberContext(browser, managerEmail);
  await checkDisabledButton(await ctx.newPage());
  await ctx.close();
});

test("crew never see it: the enquiries page sends them back to the dashboard", async ({ browser }) => {
  const ctx = await memberContext(browser, crewEmail);
  const page = await ctx.newPage();
  await page.goto("/app/enquiries", { waitUntil: "networkidle" });
  await expect(page).not.toHaveURL(/\/app\/enquiries/);
  await expect(page.getByText("Paste a chat")).toHaveCount(0);
  await expect(page.getByText("Coming soon")).toHaveCount(0);
  await ctx.close();
});

test("with the AI feature off, the page has no Paste-a-chat dialog or text box at all", async ({ page }) => {
  await page.goto("/app/enquiries", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Pasted chat")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Read the chat" })).toHaveCount(0);
});
