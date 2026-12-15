import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 14 step 10: the CSP crawl. Runs against a PRODUCTION build (playwright.csp.config.ts) on the LOCAL stack. The app sends
 * Content-Security-Policy-Report-Only, so nothing is blocked; a `securitypolicyviolation` listener on every document records what
 * WOULD be blocked, and every test fails on a single one. It walks every page group as owner, manager, crew and signed out, and
 * does the things that make the browser load or connect to something: a logo upload (blob: preview, Supabase storage), a QR code
 * (data: image), an accepted quote, the enquiry form, the CSV upload, the slug check, the Google button.
 * Own throwaway studio and logins, removed afterwards. Only the violation's directive, blocked URL without its query, and source
 * file are kept: no page text and no tokens.
 */
const env = loadTestEnv();
const admin = localAdmin();
const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const password = "csp-crawl-e2e-pw-1";
const email = (n: string) => `csp-crawl-${n}-${run}@example.test`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let studioId = "";
let slug = "";
const tokens = { sent: "", accepted: "", portal: "" };
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
// a 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

const violations: string[] = [];
const must = <D>(label: string, r: { error: { message: string } | null; data: D }): NonNullable<D> => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`);
  return r.data as NonNullable<D>;
};

async function login(name: string) {
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([n, value]) => ({ name: n, value })), setAll: (l) => l.forEach(({ name: n, value }) => (value ? jar.set(name2(n), value) : jar.delete(n))) },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email: email(name), password });
  if (error || !data.session) throw new Error(`login ${name}: ${error?.message}`);
  return { token: data.session.access_token, jar };
}
const name2 = (n: string) => n;

/** A browser context for one person (or nobody), with the violation listener installed in every document. */
async function context(browser: Browser, who: string | null): Promise<BrowserContext> {
  const cookies = who ? [...(await login(who)).jar].map(([n, value]) => ({ name: n, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })) : [];
  const ctx = await browser.newContext({ storageState: { cookies, origins: [] } });
  await ctx.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      w.__csp.push(`${e.disposition} ${e.violatedDirective} blocked=${(e.blockedURI || "").split("?")[0].slice(0, 120)} source=${(e.sourceFile || "").split("?")[0].slice(-70)}:${e.lineNumber}`);
    });
  });
  return ctx;
}

/** Reads what the listener (and the console) collected on the current document. */
async function sweep(page: Page, label: string) {
  const found = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []);
  for (const v of found) violations.push(`${label}: ${v}`);
}
function watchConsole(page: Page, label: () => string) {
  // any script request to a host other than the app's own fails the test, wherever it comes from
  page.on("request", (r) => {
    if (r.resourceType() !== "script") return;
    const u = new URL(r.url());
    if (u.origin !== new URL(page.url() === "about:blank" ? r.url() : page.url()).origin) violations.push(`${label()} (script from another host): ${u.origin}${u.pathname.slice(0, 60)}`);
  });
  page.on("console", (m) => {
    const t = m.text();
    if (/Content Security Policy|\[Report Only\]/i.test(t)) violations.push(`${label()} (console): ${t.slice(0, 220)}`);
  });
}

type VisitOpts = { status?: number; html?: boolean };
/** Opens a page, checks the answer and the headers, and sweeps for violations. */
async function visit(page: Page, path: string, { status = 200, html = true }: VisitOpts = {}) {
  const res = await page.goto(path, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  expect(res?.status(), path).toBe(status);
  const h = res!.headers();
  expect(h["x-content-type-options"], `${path} nosniff`).toBe("nosniff");
  expect(h["x-frame-options"], `${path} X-Frame-Options`).toBe("DENY");
  expect(h["content-security-policy"], `${path} enforced CSP`).toBe("frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
  if (html) {
    const ro = h["content-security-policy-report-only"] ?? "";
    expect(ro, `${path} report-only CSP`).toMatch(/script-src 'self' 'unsafe-inline'(;|$)/);
    expect(ro, `${path} no nonce and no strict-dynamic (a nonce policy does not work on Vercel's Next 16 build)`).not.toMatch(/nonce-|strict-dynamic/);
    expect(h["content-security-policy"] ?? "", `${path} the enforced header must not hold the full policy`).not.toContain("script-src");
    // no script from any other host: every script tag in the HTML sent, and every script element now in the page
    const own = new URL(page.url()).origin;
    const sent = [...(await res!.text()).matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
    expect(sent.length, `${path} external script tags in the HTML`).toBeGreaterThan(0);
    expect(sent.filter((u) => new URL(u, own).origin !== own), `${path} script tags from another host`).toEqual([]);
    const live = await page.evaluate(() => [...document.scripts].map((s) => s.src).filter(Boolean));
    expect(live.filter((u) => new URL(u).origin !== own), `${path} scripts from another host in the page`).toEqual([]);
  }
  await sweep(page, path);
  return res!;
}

test.beforeAll(async () => {
  for (const n of ["owner", "manager", "crew", "fresh"]) {
    const u = await admin.auth.admin.createUser({ email: email(n), password, email_confirm: true, user_metadata: { full_name: `Crawl ${n}` } });
    if (u.error || !u.data.user) throw new Error(`user ${n}: ${u.error?.message}`);
    ids[n] = u.data.user.id;
    userIds.push(u.data.user.id);
  }
  const owner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${(await login("owner")).token}` } },
  });
  slug = `csp-crawl-${run}`;
  studioId = must("studio", await owner.rpc("create_studio", { p_name: "Crawl Studio", p_slug: slug, p_whatsapp: "+919820012345", p_city: "Pune" }));
  must("studio details", await owner.from("studios").update({ upi_id: "crawl.studio@okhdfcbank", upi_payee_name: "Crawl Studio", onboarding_completed: true }).eq("id", studioId));
  must("members", await admin.from("studio_members").insert([{ studio_id: studioId, user_id: ids.manager, role: "manager" as const }, { studio_id: studioId, user_id: ids.crew, role: "crew" as const }]));
  const tm = must("team member", await admin.from("team_members").insert({ studio_id: studioId, user_id: ids.crew, name: "Crawl Crew", role_title: "Candid", phone: "+919811100077", day_rate: 5000, member_type: "in_house" }).select("id").single());
  const client = must("client", await admin.from("clients").insert({ studio_id: studioId, name: "Crawl Couple" }).select("id").single());
  const project = must("project", await admin.from("projects").insert({ studio_id: studioId, client_id: client.id, name: "Crawl Wedding", type: "wedding" }).select("id").single());
  ids.project = project.id;
  must("private", await admin.from("project_private").insert({ project_id: project.id, studio_id: studioId, total_amount: 100000, portal_enabled: true }).select("project_id").single());
  tokens.portal = must("portal token", await admin.from("project_private").select("portal_token").eq("project_id", project.id).single()).portal_token;
  const ev = must("event", await admin.from("events").insert({ studio_id: studioId, project_id: project.id, name: "Crawl Haldi", date: day(10), venue: "Rose Lawn", city: "Jaipur" }).select("id").single());
  must("slot", await admin.from("event_crew").insert({ studio_id: studioId, event_id: ev.id, team_member_id: tm.id, slot_label: "Candid" }).select("id").single());
  must("deliverable", await admin.from("deliverables").insert({ studio_id: studioId, project_id: project.id, name: "Crawl Film", status: "review", visible_to_client: true, assigned_to: tm.id, gallery_url: "https://example.com/film" }).select("id").single());
  must("payments", await admin.from("payments").insert([
    { studio_id: studioId, project_id: project.id, name: "Advance", amount: 50000, due_date: day(-2), sort_order: 1 },
    { studio_id: studioId, project_id: project.id, name: "Balance", amount: 50000, due_date: day(20), sort_order: 2 },
  ]).select("id"));
  ids.lead = must("lead", await admin.from("leads").insert({ studio_id: studioId, name: "Crawl Lead", phone: "+919811100078" }).select("id").single()).id;
  const quote = (title: string, status: "sent" | "accepted") => ({
    studio_id: studioId, lead_id: ids.lead, title, status, subtotal: 85000, total: 85000, sent_at: new Date().toISOString(), valid_until: day(30),
    ...(status === "accepted" ? { accepted_name: "Crawl Couple", accepted_at: new Date().toISOString() } : {}),
  });
  const sent = must("sent quote", await admin.from("quotes").insert(quote("Crawl Quote Sent", "sent")).select("id, public_token").single());
  const acc = must("accepted quote", await admin.from("quotes").insert(quote("Crawl Quote Accepted", "accepted")).select("id, public_token").single());
  ids.qSent = sent.id;
  ids.qAcc = acc.id;
  tokens.sent = sent.public_token;
  tokens.accepted = acc.public_token;
});

test.afterAll(async () => {
  if (studioId) await admin.from("studios").delete().eq("id", studioId);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await admin.storage.from("studio-assets").remove([`${studioId}/logo.png`]);
});

test.afterEach(() => {
  const found = violations.splice(0);
  expect(found, `CSP violations (report-only, nothing was blocked):\n${found.join("\n")}`).toEqual([]);
});

test.setTimeout(480_000);

const TABS = ["events", "crew", "deliverables", "footage", "requests", "payments", "expenses", "notes"];

test("signed out: login, legal pages, the enquiry form, quote and portal links, and their 404s", async ({ browser }) => {
  const ctx = await context(browser, null);
  const page = await ctx.newPage();
  let where = "start";
  watchConsole(page, () => where);
  const go = async (path: string, opts?: VisitOpts) => { where = path; return visit(page, path, opts); };

  await go("/login");
  // the Google button only navigates away (to the auth server); stop it there so the crawl stays on this site
  await page.route("**/auth/v1/authorize**", (r) => r.abort());
  const google = page.getByRole("button", { name: /google/i });
  if (await google.count()) { await google.first().click(); await page.waitForTimeout(500); await sweep(page, "/login after the Google click"); }
  for (const p of ["/privacy", "/terms"]) {
    const res = await go(p);
    expect(res.headers()["referrer-policy"], p).toBe("strict-origin-when-cross-origin");
  }

  // enquiry form: open, fill like a person (the form treats a submit under 2 s as a bot), send
  where = `/e/${slug}`;
  const form = await go(`/e/${slug}`);
  expect(form.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await page.waitForTimeout(2300);
  await page.getByLabel("Your name").fill("Crawl Visitor");
  await page.getByLabel("WhatsApp number").fill("90000 00077");
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText(/thanks/i).first()).toBeVisible();
  await sweep(page, "/e after sending");

  // quote link: headers are the strict ones, accept it through the UI, the advance page shows a data: QR image
  const q = await go(`/q/${tokens.sent}`);
  expect(q.headers()["referrer-policy"]).toBe("no-referrer");
  expect(q.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(q.headers()["cache-control"]).toBe("private, no-store");
  const changes = page.getByRole("button", { name: "Request changes" });
  if (await changes.count()) { await changes.first().click(); await expect(page.getByRole("dialog")).toBeVisible(); await sweep(page, "quote: request changes sheet"); await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toBeHidden(); }
  await page.getByRole("button", { name: "Accept & book" }).click();
  await page.getByLabel("Type your full name to accept").fill("Crawl Couple");
  await page.getByRole("dialog").getByRole("button", { name: "Accept & book" }).click();
  await expect(page.getByRole("heading", { name: /You're booked/ })).toBeVisible();
  await expect(page.locator("img[src^='data:image']").first()).toBeAttached(); // the UPI QR (img-src data:)
  await sweep(page, "quote after accept");
  const acc = await go(`/q/${tokens.accepted}`);
  expect(acc.headers()["referrer-policy"]).toBe("no-referrer");

  const p = await go(`/p/${tokens.portal}`);
  expect(p.headers()["referrer-policy"]).toBe("no-referrer");
  expect(p.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(p.headers()["cache-control"]).toBe("private, no-store");
  await expect(page.locator("img[src^='data:image']").first()).toBeAttached(); // the QR for the next instalment

  for (const bad of ["/q/zzzz", `/q/${"f".repeat(32)}`, "/p/zzzz", `/p/${"f".repeat(32)}`, "/e/no-such-studio-zz", "/no-such-page-zz"]) await go(bad, { status: 404 });
  where = "/app signed out";
  const gate = await page.goto("/app/enquiries", { waitUntil: "domcontentloaded" });
  expect(new URL(page.url()).pathname).toBe("/login");
  expect(gate?.status()).toBe(200);
  await ctx.close();
});

test("owner: every studio page, the lead sheet, dialogs, the CSV upload, the logo upload and the QR", async ({ browser }) => {
  const ctx = await context(browser, "owner");
  const page = await ctx.newPage();
  let where = "start";
  watchConsole(page, () => where);
  const go = async (path: string, opts?: VisitOpts) => { where = path; return visit(page, path, opts); };

  const pages = [
    "/app", "/app/enquiries", `/app/enquiries?lead=${ids.lead}`, "/app/enquiries/import", `/app/quotes/${ids.qSent}`, `/app/quotes/${ids.qAcc}`,
    "/app/projects", "/app/projects/new", `/app/projects/${ids.project}`, ...TABS.map((t) => `/app/projects/${ids.project}/${t}`),
    "/app/calendar", "/app/calendar?view=week", "/app/post-production", "/app/requests", "/app/team",
    "/app/finances", "/app/finances?tab=company", "/app/finances?tab=transactions",
    "/app/settings/studio", "/app/settings/services", "/app/settings/packages", "/app/settings/packages/new", "/app/settings/payments", "/app/settings/deliverables", "/app/settings/team",
  ];
  for (const p of pages) await go(p);

  // dialogs and sheets (these mount extra UI and inline styles)
  await go("/app/enquiries");
  const add = page.getByRole("button", { name: "Add enquiry" });
  if (await add.count()) { await add.first().click(); await expect(page.getByRole("dialog")).toBeVisible(); await sweep(page, "Add enquiry dialog"); await page.keyboard.press("Escape"); }
  await go("/app/calendar");
  const chip = page.getByText("Crawl Haldi").first();
  if (await chip.isVisible()) { await chip.click(); await page.waitForTimeout(500); await sweep(page, "calendar event drawer"); await page.keyboard.press("Escape"); }

  // CSV upload: a fetch to this origin (connect-src 'self')
  await go("/app/enquiries/import");
  await page.getByLabel("CSV file").setInputFiles({ name: "crawl.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Phone,City\nCrawl A,+919811100090,Pune\n") });
  await expect(page.getByRole("heading", { name: /Match the columns/ })).toBeVisible();
  await sweep(page, "csv analyze");

  // logo: pick a file (blob: preview), it uploads to Supabase storage (connect-src) and shows from there (img-src)
  await go("/app/settings/studio");
  await page.locator("input[type='file']").first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("Logo updated")).toBeVisible();
  await sweep(page, "logo upload");
  await go("/app/settings/studio");
  await expect(page.locator("img[src*='/storage/v1/object/public/studio-assets/']").first()).toBeAttached();
  await go("/app/projects");
  await expect(page.locator("img[src*='/storage/v1/object/public/studio-assets/']").first()).toBeAttached(); // the sidebar logo
  // the enquiry-link QR (a data: image)
  await go("/app/settings/studio");
  await sweep(page, "settings after logo");
  // the quote and portal pages now carry the logo too
  await go(`/q/${tokens.accepted}`);
  await expect(page.locator("img[src*='/storage/v1/object/public/studio-assets/']").first()).toBeAttached();
  await go(`/p/${tokens.portal}`);

  // downloads are not pages: no report-only policy on them, but still nosniff
  for (const path of ["/app/finances/export?tab=projects&from=2020-01-01&to=2030-12-31", `/app/quotes/${ids.qSent}/pdf`, "/app/calendar/export"]) {
    const r = await ctx.request.get(path);
    expect(r.status(), path).toBe(200);
    expect(r.headers()["content-security-policy-report-only"], path).toBeUndefined();
    expect(r.headers()["x-content-type-options"], path).toBe("nosniff");
  }
  await ctx.close();
});

test("manager: the same studio pages", async ({ browser }) => {
  const ctx = await context(browser, "manager");
  const page = await ctx.newPage();
  let where = "start";
  watchConsole(page, () => where);
  for (const p of ["/app", "/app/enquiries", `/app/quotes/${ids.qSent}`, "/app/projects", `/app/projects/${ids.project}`, `/app/projects/${ids.project}/payments`, "/app/calendar", "/app/team", "/app/finances", "/app/settings/studio", "/app/settings/team"]) {
    where = p;
    await visit(page, p);
  }
  await ctx.close();
});

test("crew: their pages, and the real 404 on the ones they may not open", async ({ browser }) => {
  const ctx = await context(browser, "crew");
  const page = await ctx.newPage();
  let where = "start";
  watchConsole(page, () => where);
  const go = async (path: string, opts?: VisitOpts) => { where = path; return visit(page, path, opts); };
  for (const p of ["/app", "/app/projects", `/app/projects/${ids.project}`, `/app/projects/${ids.project}/events`, `/app/projects/${ids.project}/crew`, `/app/projects/${ids.project}/deliverables`, `/app/projects/${ids.project}/footage`, `/app/projects/${ids.project}/requests`, "/app/calendar", "/app/post-production", "/app/requests"]) await go(p);
  const chip = page.getByText("Crawl Haldi").first();
  await go("/app/calendar");
  if (await chip.isVisible()) { await chip.click(); await page.waitForTimeout(500); await sweep(page, "crew calendar drawer"); }
  // the 404 page is a page too: same headers, no violation
  for (const p of ["/app/enquiries", "/app/finances", `/app/quotes/${ids.qSent}`, "/app/team", "/app/settings/studio", "/app/projects/new"]) await go(p, { status: 404 });
  await ctx.close();
});

test("onboarding: the slug check (a fetch to the Supabase origin) and the form", async ({ browser }) => {
  const ctx = await context(browser, "fresh");
  const page = await ctx.newPage();
  const where = "/onboarding";
  watchConsole(page, () => where);
  const res = await page.goto("/onboarding", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle");
  expect(res?.status()).toBe(200);
  expect(res!.headers()["content-security-policy-report-only"]).toMatch(/script-src \'self\' \'unsafe-inline\'/);
  await sweep(page, "/onboarding");
  const slugBox = page.locator("input[name='slug'], #slug").first();
  if (await slugBox.count()) {
    const check = page.waitForResponse((r) => r.url().includes("is_slug_available"), { timeout: 10_000 }).catch(() => null);
    await slugBox.fill(`crawl-${run}`);
    await check;
    await sweep(page, "onboarding slug check");
  }
  await ctx.close();
});
