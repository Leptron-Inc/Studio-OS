import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";
import { LOGINS, DEMO_PORT, type DemoRole } from "./demoConfig.ts";
import { NO_UPI_PROJECT, PORTAL_NOTES, PROJECTS } from "./demoData.ts";
import { assertLocalCliArgs, ENV_FILE, loadLocalEnv, parseEnv, validateLocalEnv } from "./localGuard.ts";
import { printLogins, seedDemo } from "./seed-demo.ts";
import { demoLinkFor } from "./demoLink.ts";
import { localSessionCookies } from "./session.ts";

/**
 * npm run demo:start | demo:reset | demo:seed | demo:stop | demo:dev | demo:login | demo:link
 * Everything here targets the LOCAL Supabase stack (Docker). The Supabase CLI is never called
 * with --remote / --linked, and every database write goes through the 127.0.0.1 / localhost guard.
 */
const ROOT = path.join(import.meta.dirname, "..");

function supabase(args: string[], capture = false): { status: number; out: string } {
  assertLocalCliArgs(args);
  const r = spawnSync(`npx supabase ${args.join(" ")}`, { cwd: ROOT, shell: true, encoding: "utf8", stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit" });
  return { status: r.status ?? 1, out: r.stdout ?? "" };
}

/** Writes .env.test from `supabase status` (the public local demo keys) unless it already exists. */
function ensureEnvFile(): void {
  if (fs.existsSync(ENV_FILE)) {
    loadLocalEnv(); // validates: refuses a file that points anywhere but this machine
    return;
  }
  const status = supabase(["status", "-o", "env"], true);
  if (status.status !== 0) throw new Error("`supabase status` failed: is the local stack running? Try `npm run demo:start`.");
  const v = parseEnv(status.out);
  const text = [
    "# LOCAL Supabase stack only (git-ignored). Public local defaults, never production values.",
    `NEXT_PUBLIC_SUPABASE_URL=${v.API_URL}`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY=${v.ANON_KEY}`,
    `SUPABASE_SERVICE_ROLE_KEY=${v.SERVICE_ROLE_KEY}`,
    "NEXT_PUBLIC_APP_URL=http://localhost:3100",
    "RATE_LIMIT_SECRET=local-demo-only",
    "",
  ].join("\n");
  validateLocalEnv(parseEnv(text)); // refuse to write anything non-local
  fs.writeFileSync(ENV_FILE, text);
  console.log("Wrote .env.test (local keys, git-ignored).");
}

async function seed(): Promise<void> {
  ensureEnvFile();
  const env = loadLocalEnv();
  await seedDemo(env);
  printLogins(console.log, `http://localhost:${DEMO_PORT}`);
}

function reset(): void {
  ensureEnvFile();
  if (supabase(["db", "reset"]).status !== 0) throw new Error("supabase db reset failed");
}

async function main(): Promise<void> {
  const [cmd, arg] = process.argv.slice(2);
  switch (cmd) {
    case "start":
      if (supabase(["start"]).status !== 0) throw new Error("supabase start failed (is Docker running?)");
      reset();
      await seed();
      break;
    case "reset":
      reset();
      await seed();
      break;
    case "seed":
      await seed();
      break;
    case "stop":
      process.exitCode = supabase(["stop"]).status;
      break;
    case "dev": {
      const env = loadLocalEnv();
      console.log(`Starting the app on http://localhost:${DEMO_PORT} against ${env.NEXT_PUBLIC_SUPABASE_URL} (local stack).`);
      // process.env wins over .env.local in Next, so every production value is replaced.
      const child = spawn(`npx next dev -p ${DEMO_PORT}`, {
        cwd: ROOT, shell: true, stdio: "inherit", env: { ...process.env, ...env, NEXT_PUBLIC_APP_URL: `http://localhost:${DEMO_PORT}`, DEMO_LINK: "1", AI_INTAKE_ENABLED: "1", AI_INTAKE_MOCK: "1" },
      });
      child.on("exit", (code) => process.exit(code ?? 0));
      break;
    }
    case "login": {
      const role = (arg ?? "owner") as DemoRole;
      if (!(role in LOGINS)) throw new Error(`Unknown role "${arg}". Use one of: ${Object.keys(LOGINS).join(", ")}`);
      const env = loadLocalEnv();
      const { chromium } = await import("@playwright/test");
      const cookies = await localSessionCookies(env, LOGINS[role].email, LOGINS[role].password);
      const browser = await chromium.launch({ headless: false });
      const context = await browser.newContext({ viewport: null });
      await context.addCookies(cookies);
      const page = await context.newPage();
      await page.goto(`http://localhost:${DEMO_PORT}/app`);
      console.log(`Signed in as ${role} (${LOGINS[role].email}). Close the browser window to finish.`);
      await new Promise<void>((resolve) => browser.on("disconnected", () => resolve()));
      break;
    }
    case "link": {
      const role = (arg ?? "owner") as DemoRole;
      console.log(await demoLinkFor(loadLocalEnv(), role, DEMO_PORT));
      console.log("One-time link: open it once in any browser on this machine. Needs `npm run demo:dev` running.");
      break;
    }
    case "portal": {
      // Client page links for the demo weddings. Open them signed out (a private window).
      const env = loadLocalEnv();
      const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
      const { data: projects, error } = await db.from("projects").select("id, name");
      if (error) throw new Error(error.message);
      const { data: priv } = await db.from("project_private").select("project_id, portal_token, portal_enabled");
      const byId = new Map((priv ?? []).map((p) => [p.project_id, p]));
      for (const [key, note] of Object.entries(PORTAL_NOTES)) {
        const spec = PROJECTS.find((p) => p.key === key);
        const proj = (projects ?? []).find((p) => p.name === spec?.name);
        const pp = proj ? byId.get(proj.id) : undefined;
        if (pp) console.log(`${spec?.name}
  http://localhost:${DEMO_PORT}/p/${pp.portal_token}${pp.portal_enabled ? "" : "  (switched off)"}
  ${note}`);
      }
      const plain = (projects ?? []).find((p) => p.name === NO_UPI_PROJECT);
      const plainPp = plain ? byId.get(plain.id) : undefined;
      if (plainPp) console.log(`${NO_UPI_PROJECT}
  http://localhost:${DEMO_PORT}/p/${plainPp.portal_token}
  studio has NO UPI ID: shows "Ask Plain Studio (demo) how to pay"`);
      console.log("Open these in a private window, signed out. Bad link: http://localhost:" + DEMO_PORT + "/p/" + "0".repeat(32));
      break;
    }
    default:
      console.log("Usage: node scripts/demo.ts <start|reset|seed|stop|dev|login|portal|link [owner|manager|crew1|crew2|fresh]>");
      process.exitCode = 1;
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
