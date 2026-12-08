// Local only: screenshots of the Day 12 dashboard states. Run with the demo server up: node scripts/dash-shots.ts
import { chromium } from "@playwright/test";
import path from "node:path";
import { DEMO_PORT, LOGINS, type DemoRole } from "./demoConfig.ts";
import { loadLocalEnv } from "./localGuard.ts";
import { localSessionCookies } from "./session.ts";

const BASE = `http://localhost:${DEMO_PORT}`;
const OUT = path.join(import.meta.dirname, "..", "demo-shots");
const env = loadLocalEnv(); // refuses anything that is not the local stack

const browser = await chromium.launch();
async function shoot(role: DemoRole, widths: number[], name: string, act?: (p: import("@playwright/test").Page) => Promise<void>) {
  const cookies = await localSessionCookies(env, LOGINS[role].email, LOGINS[role].password);
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 500, hasTouch: w < 500 });
    await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/app`, { waitUntil: "networkidle", timeout: 120_000 });
    if (act) await act(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: path.join(OUT, `dash-${name}-${w}.png`), fullPage: true });
    console.log(`${name} ${w}px overflow=${overflow}`);
    await ctx.close();
  }
}
const mode = process.argv[2] ?? "all";
if (mode === "empty" || mode === "all") await shoot("fresh", [390, 1440], "fresh-empty");
if (mode === "demo" || mode === "all") await shoot("fresh", [390, 1024, 1440], "fresh-demo", async (p) => {
  const load = p.getByRole("button", { name: "Load demo wedding" });
  if (await load.count()) { await load.click(); await p.getByText("You're looking at a demo wedding").waitFor(); await p.waitForLoadState("networkidle"); }
});
if (mode === "real" || mode === "all") await shoot("owner", [390, 1024, 1440], "owner");
if (mode === "crew" || mode === "all") await shoot("crew1", [390, 1440], "crew1");
await browser.close();
