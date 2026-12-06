import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";
import { DEMO_PORT, LOGINS, type DemoRole } from "./demoConfig.ts";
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
  const money: Target[] = [
    { name: "finances-month", url: "/app/finances" },
    { name: "finances-quarter", url: "/app/finances?range=quarter" },
    { name: "finances-fy", url: "/app/finances?range=fy" },
    { name: "finances-all", url: "/app/finances?range=all" },
    { name: "project-payments", url: `/app/projects/${pid}/payments` },
    { name: "project-expenses", url: `/app/projects/${pid}/expenses` },
    { name: "enquiries", url: "/app/enquiries" },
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
    const shot = `${role}-${width}-${t.name}.png`;
    await page.screenshot({ path: path.join(OUT, shot), fullPage: true });
    const text = await page.locator("body").innerText().catch(() => "");
    rows.push({ role, name: t.name, url: t.url, status, finalUrl: page.url().replace(BASE, ""), showsMoney: MONEY.test(text), notFoundPage: /This page could not be found/.test(text), pageErrors, consoleErrors, shot });
    await page.close();
  }
  await context.close();
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const { money, other } = await targets();
  const all = [...other, ...money];
  const rows: Row[] = [];
  const browser = await chromium.launch();
  await run(browser, "owner", all, 1440, rows);
  await run(browser, "owner", [other[0], other[1], other[3]], 390, rows);
  await run(browser, "manager", [other[0], money[0], other[3]], 1440, rows);
  await run(browser, "crew1", all, 1440, rows);
  await run(browser, "crew2", [other[0], other[1], money[0]], 1440, rows);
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
