import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";
import { DEMO_PORT, LOGINS, type DemoRole } from "./demoConfig.ts";
import { PROJECTS } from "./demoData.ts";
import { loadLocalEnv } from "./localGuard.ts";
import { localSessionCookies } from "./session.ts";

/**
 * npm run demo:shots [outDir]
 * Signs in as each demo role (LOCAL stack only), visits the main pages with the dev server from
 * `npm run demo:dev`, saves a screenshot per page and writes report.json: HTTP status, page errors,
 * console errors, and whether a page shows money (a rupee sign) so crew access can be checked.
 */
const BASE = `http://localhost:${DEMO_PORT}`;
const OUT = path.resolve(process.argv[2] ?? "demo-shots");
const MONEY = /₹|\bRs\.?\s?\d|\bINR\b/;

type Target = { name: string; url: string };

async function targets(): Promise<{ money: Target[]; other: Target[]; projectId: string }> {
  const env = loadLocalEnv();
  const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data } = await db.from("projects").select("id, name").eq("name", "Lata & Nikhil Example Wedding").single();
  if (!data) throw new Error("Demo project not found: run npm run demo:seed first");
  const pid = data.id;
  const lead = await db.from("leads").select("id").eq("name", "Kavya Example").single();
  const wonLead = await db.from("leads").select("id").eq("name", "Asha Sample").single();
  const quote = await db.from("quotes").select("id").eq("title", "Kavya Example & Lakshay Example - wedding coverage").single();
  const pkg = await db.from("packages").select("id").eq("name", "Gold").single();
  const demoIds = { lead: lead.data?.id, wonLead: wonLead.data?.id, quote: quote.data?.id, pkg: pkg.data?.id };
  if (!demoIds.lead || !demoIds.quote || !demoIds.pkg || !demoIds.wonLead) throw new Error("Demo rows missing: run npm run demo:reset");
  const money: Target[] = [
    { name: "finances-month", url: "/app/finances" },
    { name: "finances-quarter", url: "/app/finances?range=quarter" },
    { name: "finances-fy", url: "/app/finances?range=fy" },
    { name: "finances-all", url: "/app/finances?range=all" },
    { name: "finances-company", url: "/app/finances?tab=company&range=all" },
    { name: "finances-transactions", url: "/app/finances?tab=transactions&range=fy" },
    { name: "finances-last-fy", url: "/app/finances?range=last_fy" },
    { name: "finances-custom", url: "/app/finances?range=custom" },
    { name: "project-payments", url: `/app/projects/${pid}/payments` },
    { name: "project-expenses", url: `/app/projects/${pid}/expenses` },
    { name: "enquiries", url: "/app/enquiries" },
    { name: "enquiry-detail", url: `/app/enquiries/${demoIds.lead}` },
    { name: "enquiry-detail-won", url: `/app/enquiries/${demoIds.wonLead}` },
    { name: "quote-editor", url: `/app/quotes/${demoIds.quote}` },
    { name: "project-payouts", url: `/app/projects/${pid}/expenses` },
  ];
  const other: Target[] = [
    { name: "dashboard", url: "/app" },
    { name: "calendar-month", url: "/app/calendar" },
    { name: "calendar-week", url: "/app/calendar?view=week" },
    { name: "projects", url: "/app/projects" },
    { name: "project-overview", url: `/app/projects/${pid}` },
    { name: "project-events", url: `/app/projects/${pid}/events` },
    { name: "project-crew", url: `/app/projects/${pid}/crew` },
    { name: "project-deliverables", url: `/app/projects/${pid}/deliverables` },
    { name: "project-requests", url: `/app/projects/${pid}/requests` },
    { name: "team", url: "/app/team" },
    { name: "settings", url: "/app/settings" },
    { name: "project-footage", url: `/app/projects/${pid}/footage` },
    { name: "project-notes", url: `/app/projects/${pid}/notes` },
    { name: "project-new", url: "/app/projects/new" },
    { name: "settings-team", url: "/app/settings/team" },
    { name: "settings-services", url: "/app/settings/services" },
    { name: "settings-deliverables", url: "/app/settings/deliverables" },
    { name: "settings-packages", url: "/app/settings/packages" },
    { name: "settings-package-detail", url: `/app/settings/packages/${demoIds.pkg}` },
    { name: "settings-payments", url: "/app/settings/payments" },
    { name: "post-production", url: "/app/post-production" },
    { name: "client-requests", url: "/app/requests" },
  ];
  return { money, other, projectId: pid };
}

type Row = { role: string; name: string; url: string; status: number | null; finalUrl: string; showsMoney: boolean; notFoundPage: boolean; pageErrors: string[]; consoleErrors: string[]; shot: string };

async function run(browser: Browser, role: DemoRole, list: Target[], width: number, rows: Row[]): Promise<void> {
  const env = loadLocalEnv();
  const cookies = await localSessionCookies(env, LOGINS[role].email, LOGINS[role].password);
  const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500 });
  await context.addCookies(cookies);
  for (const t of list) {
    const page = await context.newPage();
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text().slice(0, 200)));
    let status: number | null = null;
    try {
      const res = await page.goto(BASE + t.url, { waitUntil: "networkidle", timeout: 120_000 });
      status = res?.status() ?? null;
    } catch (e) {
      pageErrors.push(`navigation: ${e instanceof Error ? e.message.slice(0, 160) : e}`);
    }
    const text = await page.locator("body").innerText().catch(() => "");
    const redirected = page.url().replace(BASE, "") !== t.url && !t.url.startsWith("/app/settings");
    const gone = /This page could not be found|Page not found/.test(text);
    const shot = role.startsWith("crew") && (redirected || gone) ? "(not saved: redirect or 404)" : `${role}-${width}-${t.name}.png`;
    if (!shot.startsWith("(")) await page.screenshot({ path: path.join(OUT, shot), fullPage: true });
    rows.push({ role, name: t.name, url: t.url, status, finalUrl: page.url().replace(BASE, ""), showsMoney: MONEY.test(text), notFoundPage: /This page could not be found|Page not found/.test(text), pageErrors, consoleErrors, shot });
    await page.close();
  }
  await context.close();
}

/** Signed-out visits to the client portal (a fresh context, no cookies) at three widths, plus the not-found cases. */
async function portalShots(browser: Browser, rows: Row[]): Promise<void> {
  const env = loadLocalEnv();
  const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: projects } = await db.from("projects").select("id, name");
  const { data: priv } = await db.from("project_private").select("project_id, portal_token");
  const token = (key: string): string | undefined => {
    const name = PROJECTS.find((p) => p.key === key)?.name;
    const id = projects?.find((p) => p.name === name)?.id;
    return priv?.find((x) => x.project_id === id)?.portal_token;
  };
  const list: Target[] = [
    ...(["p1", "p5", "p6", "p7", "p8", "p9", "p11"] as const).flatMap((k) => (token(k) ? [{ name: `portal-${k}`, url: `/p/${token(k)}` }] : [])),
    { name: "portal-bad", url: `/p/${"0".repeat(32)}` },
  ];
  for (const width of [390, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500 });
    for (const t of list) {
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
      const res = await page.goto(BASE + t.url, { waitUntil: "networkidle", timeout: 120_000 });
      const text = await page.locator("body").innerText().catch(() => "");
      const shot = `anon-${width}-${t.name}.png`;
      await page.screenshot({ path: path.join(OUT, shot), fullPage: true });
      rows.push({ role: "anon", name: t.name, url: t.name.startsWith("portal-bad") ? "/p/<bad>" : "/p/<token>", status: res?.status() ?? null, finalUrl: "", showsMoney: MONEY.test(text), notFoundPage: /doesn.t work/.test(text), pageErrors, consoleErrors: [], shot });
      await page.close();
    }
    await context.close();
  }
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const { money, other } = await targets();
  const all = [...other, ...money];
  const rows: Row[] = [];
  const browser = await chromium.launch();
  const key = ["/app", "/app/enquiries", "/app/projects", "/app/calendar", "/app/team", "/app/finances", "/app/finances?tab=company&range=all", "/app/finances?tab=transactions&range=fy", "/app/settings/studio"];
  const pick = (urls: string[]) => all.filter((t) => urls.includes(t.url));
  await run(browser, "owner", all, 1440, rows);
  await run(browser, "owner", all.filter((t) => !t.name.startsWith("project-") || ["project-overview", "project-payments", "project-crew", "project-deliverables", "project-footage", "project-requests"].includes(t.name)), 390, rows);
  await run(browser, "owner", pick(key), 1024, rows);
  await run(browser, "manager", pick(["/app", "/app/finances", "/app/projects", "/app/team", "/app/post-production", "/app/requests"]), 1440, rows);
  await run(browser, "crew1", all, 1440, rows);
  await run(browser, "crew1", pick(["/app", "/app/calendar", "/app/projects", "/app/post-production", "/app/requests"]), 390, rows);
  await run(browser, "crew2", pick(["/app", "/app/calendar", "/app/finances", "/app/post-production", "/app/requests"]), 1440, rows);
  await portalShots(browser, rows);
  for (const [w, label] of [[1440, "login-1440"], [390, "login-390"]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.screenshot({ path: path.join(OUT, `anon-${label}.png`), fullPage: true });
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(rows, null, 2));
  for (const r of rows) {
    const flags = [r.status !== 200 ? `HTTP ${r.status}` : "", r.finalUrl !== r.url ? `-> ${r.finalUrl}` : "", r.showsMoney ? "MONEY" : "", r.notFoundPage ? "404 page" : "", r.pageErrors.length ? `${r.pageErrors.length} page error(s)` : "", r.consoleErrors.length ? `${r.consoleErrors.length} console error(s)` : ""].filter(Boolean);
    console.log(`${r.role.padEnd(8)} ${r.name.padEnd(22)} ${flags.join(" | ") || "ok"}`);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
