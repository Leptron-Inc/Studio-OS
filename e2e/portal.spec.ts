import { createServerClient } from "@supabase/ssr";
import { expect, test, type Browser, type Page } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { addDays, todayIST } from "../scripts/dates";
import { loadTestEnv, readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 11: the client portal (/p/<token>), the project's client-page controls, the finances tabs and
 * CSV, and the real 404 for crew on money pages. Local Supabase only; everything seeded here is
 * removed afterwards. The portal is opened signed out (a fresh browser context, no cookies).
 */
const admin = localAdmin();
const run = Date.now().toString(36);
const today = todayIST();

let studioId = "";
let clientId = "";
let projectId = "";
let token = "";
let upiId = "";
let crewUserId = "";
let crewEmail = "";
const crewPassword = `portal-${run}-pw`;

function must<T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
  return r.data as NonNullable<T>;
}

test.beforeAll(async () => {
  ({ studioId } = readTestStudio());
  // the e2e studio already has UPI details (global-setup); read them, never change shared studio rows
  const studio = must("studio", await admin.from("studios").select("upi_id").eq("id", studioId).single());
  upiId = studio.upi_id ?? "";
  if (!upiId) throw new Error("the e2e studio has no UPI id");
  clientId = must("client", await admin.from("clients").insert({ studio_id: studioId, name: "Portal Person" }).select("id").single()).id;
  projectId = must("project", await admin.from("projects").insert({ studio_id: studioId, client_id: clientId, name: `Portal Wedding ${run}`, type: "wedding" }).select("id").single()).id;
  // projects made by create_project() get this row; one inserted directly needs it added
  must("private", await admin.from("project_private").insert({ project_id: projectId, studio_id: studioId, total_amount: 100000 }).select("project_id").single());
  token = must("token", await admin.from("project_private").select("portal_token").eq("project_id", projectId).single()).portal_token;
  must("event", await admin.from("events").insert({ studio_id: studioId, project_id: projectId, name: "Portal Haldi", date: addDays(today, 10), venue: "Rose Lawn", city: "Jaipur" }).select("id").single());
  await admin.from("deliverables").insert([
    { studio_id: studioId, project_id: projectId, name: "Visible Film", status: "review", visible_to_client: true, gallery_url: "https://example.com/film" },
    { studio_id: studioId, project_id: projectId, name: "Secret Cut", status: "not_started", visible_to_client: false },
  ]);
  const pays = must("payments", await admin.from("payments").insert([
    { studio_id: studioId, project_id: projectId, name: "Advance", amount: 50000, due_date: addDays(today, -2), sort_order: 1 },
    { studio_id: studioId, project_id: projectId, name: "Balance", amount: 50000, due_date: addDays(today, 20), sort_order: 2 },
  ]).select("id, name"));
  const adv = pays.find((p) => p.name === "Advance")!;
  // a receipt that is voided (must not count) and one that counts
  const rc = must("receipt", await admin.from("payment_receipts").insert({ studio_id: studioId, payment_id: adv.id, amount: 10000, received_on: today, method: "upi", idempotency_key: `portal-${run}-1` }).select("id").single());
  await admin.from("payment_receipts").insert({ studio_id: studioId, payment_id: adv.id, amount: 5000, received_on: today, method: "cash", idempotency_key: `portal-${run}-2` });
  await admin.from("payment_receipts").update({ voided_at: new Date().toISOString(), void_reason: "entered in error" }).eq("id", rc.id);
  await admin.from("expenses").insert({ studio_id: studioId, project_id: null, category: "rent", amount: 1234, description: `Portal rent ${run}`, spent_on: today });

  crewEmail = `portal-crew-${run}@example.test`;
  const u = await admin.auth.admin.createUser({ email: crewEmail, password: crewPassword, email_confirm: true, user_metadata: { full_name: "Portal Crew" } });
  if (u.error || !u.data.user) throw new Error(`crew user: ${u.error?.message}`);
  crewUserId = u.data.user.id;
  must("crew member", await admin.from("studio_members").insert({ studio_id: studioId, user_id: crewUserId, role: "crew" }).select("id").single());
});

test.afterAll(async () => {
  if (projectId) await admin.from("projects").delete().eq("id", projectId);
  if (clientId) await admin.from("clients").delete().eq("id", clientId);
  await admin.from("expenses").delete().eq("studio_id", studioId).like("description", `Portal rent ${run}%`);
  if (crewUserId) await admin.auth.admin.deleteUser(crewUserId);
});

test("portal loads from its token: payments with the right balance, deliverables without hidden ones", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  const res = await page.goto(`/p/${token}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByText("Hi Portal")).toBeVisible();
  // 100,000 total, 5,000 received (the voided 10,000 is ignored) => 95,000 still to pay
  await expect(page.getByTestId("portal-balance")).toHaveText("₹95,000");
  await expect(page.getByTestId("portal-next-payment")).toContainText("Advance");
  await expect(page.getByTestId("portal-next-payment")).toContainText("₹45,000");
  await expect(page.getByTestId("portal-instalment")).toHaveCount(2);
  await expect(page.getByTestId("portal-deliverable")).toHaveCount(1);
  await expect(page.getByText("Visible Film")).toBeVisible();
  await expect(page.getByText("Secret Cut")).toHaveCount(0);
  await expect(page.getByText("Portal Haldi")).toBeVisible();
  // gallery link opens in a new tab with no opener/referrer
  const gallery = page.getByRole("link", { name: /Open gallery/ });
  await expect(gallery).toHaveAttribute("target", "_blank");
  await expect(gallery).toHaveAttribute("rel", /noopener/);
  // the UPI link has the studio's ID and the amount still owing on that instalment
  const html = await page.content();
  expect(html).toContain(`upi://pay?pa=${encodeURIComponent(upiId)}`);
  expect(html).toContain("am=45000.00");
  // no crew, no studio internals anywhere on the page
  await expect(page.getByText(/crew|payout|profit|expense/i)).toHaveCount(0);
  // 375px: nothing overflows sideways
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("bad, malformed, reset and switched-off tokens all show the same friendly page and status", async ({ browser, page: owner }) => {
  const anon = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  const bad = await anon.goto(`/p/${"0".repeat(32)}`);
  expect(bad?.status()).toBe(404);
  await expect(anon.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
  const malformed = await anon.goto("/p/not-a-token");
  expect(malformed?.status()).toBe(404);
  await expect(anon.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();

  // switched off from the project page (with a confirm dialog)
  await owner.goto(`/app/projects/${projectId}`, { waitUntil: "networkidle" }); // let the page hydrate before clicking
  await owner.getByRole("switch", { name: /couple can open it/ }).click();
  await owner.getByRole("button", { name: "Switch off" }).click();
  await expect.poll(async () => (await admin.from("project_private").select("portal_enabled").eq("project_id", projectId).single()).data?.portal_enabled).toBe(false);
  const off = await anon.goto(`/p/${token}`);
  expect(off?.status()).toBe(404);
  await expect(anon.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
  await admin.from("project_private").update({ portal_enabled: true }).eq("project_id", projectId);

  // reset: the old link stops, the new one works
  await owner.goto(`/app/projects/${projectId}`, { waitUntil: "networkidle" });
  await owner.getByRole("button", { name: "Reset client link" }).click();
  await expect(owner.getByText(/old link stops working/)).toBeVisible();
  await owner.getByRole("button", { name: "Reset link" }).click();
  await expect.poll(async () => (await admin.from("project_private").select("portal_token").eq("project_id", projectId).single()).data?.portal_token).not.toBe(token);
  const old = await anon.goto(`/p/${token}`);
  expect(old?.status()).toBe(404);
  token = must("token", await admin.from("project_private").select("portal_token").eq("project_id", projectId).single()).portal_token;
  expect((await anon.goto(`/p/${token}`))?.status()).toBe(200);
});

test("a request from the portal reaches the studio's requests page", async ({ browser, page: owner }) => {
  const anon = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await anon.goto(`/p/${token}`);
  const note = `More sangeet photos ${run}`;
  await anon.locator("label", { hasText: "Album" }).click();
  await anon.getByLabel("What would you like?").fill(note);
  await anon.getByRole("button", { name: /^Send to/ }).click();
  await expect(anon.getByTestId("portal-request-sent")).toBeVisible();
  await expect(anon.getByTestId("portal-requests")).toContainText(note);
  await owner.goto("/app/requests");
  await expect(owner.getByText(note)).toBeVisible();
  expect((await admin.from("client_requests").select("source, category").eq("project_id", projectId).eq("description", note).single()).data).toEqual({ source: "portal", category: "album" });
});

/** A bot fills every field it finds. The trap is inert, so Playwright's fill() cannot write into it (like a person); set the value the way a script would. */
async function botFill(page: Page, value: string) {
  await page.locator("#portal-hp-ref").evaluate((el, v) => {
    // the native setter, so React's value tracker sees the change
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

test("the honeypot saves nothing", async ({ browser }) => {
  const anon = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await anon.goto(`/p/${token}`);
  const note = `Bot text ${run}`;
  await anon.getByLabel("What would you like?").fill(note);
  await botFill(anon, "Spam Inc");
  await anon.getByRole("button", { name: /^Send to/ }).click();
  await expect(anon.getByTestId("portal-request-sent")).toBeVisible();
  expect((await admin.from("client_requests").select("id").eq("project_id", projectId).eq("description", note)).data).toHaveLength(0);
});

test("the portal honeypot is invisible, inert and has no autofill-recognised name", async ({ browser }) => {
  const anon = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await anon.goto(`/p/${token}`);
  const hp = anon.locator("#portal-hp-ref");
  await expect(hp).toHaveAttribute("tabindex", "-1");
  await expect(anon.locator("[inert]:has(#portal-hp-ref)")).toHaveCount(1);
  const box = await hp.boundingBox();
  expect(box && box.x + box.width).toBeLessThan(0); // off-screen
  await expect(anon.getByRole("textbox", { name: "Leave this empty" })).toHaveCount(0);
  await expect(anon.locator('input[name="company"], [autocomplete="organization"]')).toHaveCount(0);
  await expect(anon.getByText("Company", { exact: true })).toHaveCount(0);
});

/** A page cached across a deploy still posts the old field name: rename the key in the real Server Action request. */
async function sendWithOldName(browser: Browser, note: string, trap: string) {
  const anon = await (await browser.newContext({ storageState: { cookies: [], origins: [] }, extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${1 + Math.floor(Math.random() * 250)}` } })).newPage();
  await anon.route("**/p/**", async (route) => {
    const req = route.request();
    const body = req.postData();
    if (req.method() === "POST" && body && body.includes('"hp_ref"')) await route.continue({ postData: body.replace('"hp_ref"', '"company"') });
    else await route.continue();
  });
  await anon.goto(`/p/${token}`);
  await anon.getByLabel("What would you like?").fill(note);
  if (trap) await botFill(anon, trap);
  await anon.getByRole("button", { name: /^Send to/ }).click();
  await expect(anon.getByTestId("portal-request-sent")).toBeVisible();
}

test("a cached portal page posting the OLD field name: a filled trap is still a bot", async ({ browser }) => {
  const note = `Legacy bot ${run}`;
  await sendWithOldName(browser, note, "Spam Inc");
  expect((await admin.from("client_requests").select("id").eq("project_id", projectId).eq("description", note)).data).toHaveLength(0);
});

test("a cached portal page posting the OLD field name with it empty: a real request is saved", async ({ browser }) => {
  const note = `Legacy visitor ${run}`;
  await sendWithOldName(browser, note, "");
  expect((await admin.from("client_requests").select("id").eq("project_id", projectId).eq("description", note)).data).toHaveLength(1);
});

test("finances: tabs, custom range, company expense, CSV export", async ({ page }) => {
  await page.goto("/app/finances");
  await expect(page.getByRole("link", { name: "By project" })).toBeVisible();
  await page.getByRole("link", { name: "Company expenses" }).click();
  await expect(page.getByText(`Portal rent ${run}`)).toBeVisible();
  // add a company expense
  await page.getByRole("button", { name: "Add company expense" }).first().click();
  await page.getByLabel("Amount").fill("777");
  await page.getByLabel("Note").fill(`Portal added ${run}`);
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByText(`Portal added ${run}`)).toBeVisible();
  await admin.from("expenses").delete().eq("studio_id", studioId).eq("description", `Portal added ${run}`);

  await page.getByRole("link", { name: "All transactions" }).click();
  await expect(page.getByTestId("tx-row").first()).toBeVisible();
  await page.getByRole("link", { name: "Last FY" }).click();
  await expect(page).toHaveURL(/range=last_fy/);
  await page.getByRole("link", { name: "Custom" }).click();
  await page.locator('input[name="from"]').fill("2026-12-01");
  await page.locator('input[name="to"]').fill("2026-12-31");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/from=2026-12-01&to=2026-12-31|to=2026-12-31&from=2026-12-01/);

  // CSV: no phone numbers, formula guard, no-store, attachment
  const csv = await page.request.get("/app/finances/export?tab=transactions&range=all");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["cache-control"]).toBe("no-store");
  expect(csv.headers()["content-disposition"]).toContain("attachment");
  const body = await csv.text();
  expect(body.split("\r\n")[0]).toContain("Date,Type,Project,Description,Method,Reference,In,Out");
  expect(body).not.toMatch(/\+91\d{10}|phone|whatsapp/i);
});

test("crew get a real 404 on finances, the CSV and a project's Payments and Expenses", async ({ browser }) => {
  const env = loadTestEnv();
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) },
  });
  const { error } = await ssr.auth.signInWithPassword({ email: crewEmail, password: crewPassword });
  if (error) throw new Error(error.message);
  const ctx = await browser.newContext({
    storageState: { cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
  });
  const page = await ctx.newPage();
  for (const path of ["/app/finances", "/app/finances?tab=company", "/app/finances/export?tab=transactions", `/app/projects/${projectId}/payments`, `/app/projects/${projectId}/expenses`]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    expect(await page.locator("body").innerText(), path).not.toContain("₹");
  }
  // the rest of the app still works for crew
  expect((await page.goto("/app/calendar"))?.status()).toBe(200);
  await ctx.close();
});
