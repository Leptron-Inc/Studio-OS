// Local only: screenshots of the FAKE demo studio for the marketing content pack (docs/marketing/screenshots).
// Run with the demo server up (npm run demo:dev):  node scripts/marketing-shots.ts
import { createClient } from "@supabase/supabase-js";
import { chromium, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import type { Database } from "../src/lib/database.types.ts";
import { DEMO_PORT, DEMO_SLUG, LOGINS } from "./demoConfig.ts";
import { loadLocalEnv } from "./localGuard.ts";
import { localSessionCookies } from "./session.ts";

const BASE = `http://localhost:${DEMO_PORT}`;
const OUT = path.join(import.meta.dirname, "..", "docs", "marketing", "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const env = loadLocalEnv(); // throws unless Supabase is the local stack: only fake demo data can ever be captured
const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const studio = (await db.from("studios").select("id").eq("slug", DEMO_SLUG).single()).data;
if (!studio) throw new Error("Demo Studio not found: run npm run demo:reset first");
const quote = (await db.from("quotes").select("public_token").eq("studio_id", studio.id).eq("status", "sent").limit(1).maybeSingle()).data;
const projects = (await db.from("projects").select("id, project_private(portal_token, portal_enabled)").eq("studio_id", studio.id).eq("status", "active").limit(20)).data ?? [];
const portal = projects.map((p) => (Array.isArray(p.project_private) ? p.project_private[0] : p.project_private)).find((pp) => pp?.portal_enabled);
if (!quote || !portal) throw new Error("Demo data missing a sent quote or an enabled portal");

type Shot = { name: string; url: string; signedIn: boolean; wait?: (p: Page) => Promise<void> };
const shots: Shot[] = [
  { name: "dashboard", url: "/app", signedIn: true },
  { name: "enquiries-board", url: "/app/enquiries?view=board", signedIn: true },
  { name: "quote-link", url: `/q/${quote.public_token}`, signedIn: false },
  { name: "crew-calendar", url: "/app/calendar", signedIn: true },
  { name: "client-portal", url: `/p/${portal.portal_token}`, signedIn: false },
];

const browser = await chromium.launch();
const cookies = await localSessionCookies(env, LOGINS.owner.email, LOGINS.owner.password);
for (const [width, height, suffix] of [[1440, 900, "1440"], [390, 844, "390"]] as const) {
  for (const s of shots) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500, deviceScaleFactor: 1 });
    if (s.signedIn) await ctx.addCookies(cookies);
    const page = await ctx.newPage();
    await page.goto(BASE + s.url, { waitUntil: "networkidle", timeout: 120_000 });
    // no dev-only overlays in marketing images
    await page.addStyleTag({ content: "nextjs-portal, [data-nextjs-toast], [data-sonner-toaster] { display: none !important; }" });
    const file = path.join(OUT, `${s.name}-${suffix}.png`);
    await page.screenshot({ path: file });
    console.log(`${s.name}-${suffix}.png ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
    await ctx.close();
  }
}
await browser.close();
