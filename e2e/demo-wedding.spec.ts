import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 12: "Load demo wedding". Local Supabase only. Uses its own brand-new owner and (empty) studio,
 * because the demo can only be loaded into an empty studio, and removes everything afterwards.
 */
const admin = localAdmin();
const env = loadTestEnv();

let studioId = "";
let ownerEmail = "";
let crewEmail = "";
const password = "demo-e2e-pw-1";
const userIds: string[] = [];

function must<T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
  return r.data as NonNullable<T>;
}

async function createLogin(email: string, name: string) {
  const u = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (u.error || !u.data.user) throw new Error(`user: ${u.error?.message}`);
  userIds.push(u.data.user.id);
  return u.data.user.id;
}

async function signedInContext(browser: Browser, email: string) {
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(error?.message);
  return {
    token: data.session.access_token,
    ctx: await browser.newContext({
      storageState: { cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
    }),
  };
}

test.beforeAll(async ({ browser }) => {
  const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  ownerEmail = `demo-owner-${run}@example.test`;
  crewEmail = `demo-crew-${run}@example.test`;
  const ownerId = await createLogin(ownerEmail, "Demo Owner");
  const crewId = await createLogin(crewEmail, "Demo Crew");
  const { token, ctx } = await signedInContext(browser, ownerEmail);
  await ctx.close();
  const owner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: sid, error } = await owner.rpc("create_studio", { p_name: "Demo E2E Studio", p_slug: `demo-e2e-${run}`, p_whatsapp: "+919820012345", p_city: "Mumbai" });
  if (error || !sid) throw new Error(`create_studio: ${error?.message}`);
  studioId = sid;
  await admin.from("studios").update({ onboarding_completed: true, upi_id: "demo.e2e@okhdfcbank", upi_payee_name: "Demo E2E" }).eq("id", studioId);
  must("crew member", await admin.from("studio_members").insert({ studio_id: studioId, user_id: crewId, role: "crew" }).select("id").single());
  expect(ownerId).toBeTruthy();
});

test.afterAll(async () => {
  if (studioId) await admin.from("studios").delete().eq("id", studioId); // cascades to everything in it
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

test.describe.serial("demo wedding", () => {
  test("load, look around, keep it out of real numbers, remove it", async ({ browser }, info) => {
    const { ctx } = await signedInContext(browser, ownerEmail);
    const page = await ctx.newPage();

    // 1. empty studio: both actions are offered
    await page.goto("/app", { waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: "Add your first enquiry" })).toBeVisible();
    await page.getByRole("button", { name: "Load demo wedding" }).click();
    await expect(page.getByText("You're looking at a demo wedding")).toBeVisible();

    // 2. the dashboard cards, with the demo counted (nothing real yet)
    for (const t of ["Enquiries", "This week's events", "Payments", "Post-production", "Client requests", "This month"]) {
      await expect(page.getByRole("heading", { name: t })).toBeVisible();
    }
    await expect(page.getByText("₹90,400").first()).toBeVisible(); // overdue second instalment
    await expect(page.getByText("₹1,13,000").first()).toBeVisible(); // advance received
    await expect(page.getByText("Aarav Sharma (Demo)").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Remind" }).first()).toBeDisabled(); // demo contacts have no WhatsApp number
    await expect(page.locator('[aria-label="Crew slot not assigned"]').first()).toBeVisible(); // open slot -> red dot
    if (info.project.name === "mobile-375") {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }

    // 3. database state: everything marked, one demo project, no real rows
    const { data: projects } = await admin.from("projects").select("id, is_demo, name").eq("studio_id", studioId);
    expect(projects).toHaveLength(1);
    expect(projects![0]!.is_demo).toBe(true);
    expect(projects![0]!.name).toContain("(Demo)");
    const demoProject = projects![0]!.id;

    // 4. the demo's links are off: its quote link and its client page both "don't work"
    const { data: q } = await admin.from("quotes").select("public_token").eq("studio_id", studioId).single();
    const { data: pp } = await admin.from("project_private").select("portal_token, portal_enabled").eq("project_id", demoProject).single();
    expect(pp!.portal_enabled).toBe(false);
    const anon = await browser.newContext();
    const anonPage = await anon.newPage();
    expect((await anonPage.goto(`/q/${q!.public_token}`))!.status()).toBe(404);
    expect((await anonPage.goto(`/p/${pp!.portal_token}`))!.status()).toBe(404);
    await anon.close();

    // 5. Finances and the CSV exports never include demo money
    await page.goto("/app/finances?range=all", { waitUntil: "networkidle" });
    const text = await page.locator("main").innerText();
    expect(text).not.toContain("1,13,000");
    expect(text).not.toContain("Aarav");
    for (const tab of ["projects", "company", "transactions"]) {
      const res = await page.request.get(`/app/finances/export?tab=${tab}&range=all`);
      expect(res.status()).toBe(200);
      const csv = await res.text();
      expect(csv).not.toContain("Aarav");
      expect(csv).not.toContain("113000");
    }

    // 6. the project page warns before the demo's client page is switched on
    await page.goto(`/app/projects/${demoProject}`, { waitUntil: "networkidle" });
    await page.getByRole("switch", { name: /Off:/ }).click();
    await expect(page.getByText("Switch on the page for the demo wedding?")).toBeVisible();
    await expect(page.getByText(/real UPI ID/)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    expect((await admin.from("project_private").select("portal_enabled").eq("project_id", demoProject).single()).data!.portal_enabled).toBe(false);

    // 7. a real enquiry arrives: the demo drops out of the dashboard numbers
    must("real lead", await admin.from("leads").insert({ studio_id: studioId, name: "Real Enquiry", phone: "+919820012345" }).select("id").single());
    await page.goto("/app", { waitUntil: "networkidle" });
    await expect(page.getByText(/left out of all your numbers/)).toBeVisible();
    await expect(page.getByText("No overdue payments.")).toBeVisible();
    await expect(page.getByText("₹90,400")).toHaveCount(0);
    await expect(page.getByText("Aarav Sharma (Demo)")).toHaveCount(0);
    await expect(page.getByText("Real Enquiry").first()).toBeVisible();

    // 8. crew: their own dashboard, no money, no finances
    const crew = await signedInContext(browser, crewEmail);
    const crewPage = await crew.ctx.newPage();
    await crewPage.goto("/app", { waitUntil: "networkidle" });
    expect(await crewPage.locator("main").innerText()).not.toMatch(/₹|Overdue|Received/);
    expect((await crewPage.goto("/app/finances"))!.status()).toBe(404);
    await crew.ctx.close();

    // 9. remove: confirm, and only the demo goes
    await page.goto("/app", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Remove demo" }).click();
    await page.getByRole("button", { name: "Remove demo" }).last().click();
    await expect(page.getByText("You're looking at a demo wedding")).toHaveCount(0);
    for (const t of ["projects", "quotes", "clients", "team_members"] as const) {
      const { count } = await admin.from(t).select("id", { count: "exact", head: true }).eq("studio_id", studioId).eq("is_demo", true);
      expect(count, t).toBe(0);
    }
    const { data: left } = await admin.from("leads").select("name").eq("studio_id", studioId);
    expect(left!.map((l) => l.name)).toEqual(["Real Enquiry"]);
    await ctx.close();
  });
});
