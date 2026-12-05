import fs from "node:fs";
import path from "node:path";

/**
 * Test settings come ONLY from .env.test (local Supabase in Docker), never from
 * .env.local (production). Every entry point calls loadTestEnv(), which refuses to
 * run unless the Supabase URL points at this machine.
 */
export type TestEnv = {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  NEXT_PUBLIC_APP_URL: string;
  RATE_LIMIT_SECRET: string;
};

const KEYS: (keyof TestEnv)[] = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_APP_URL",
  "RATE_LIMIT_SECRET",
];

export function assertLocalSupabase(url: string | undefined): void {
  let host = "";
  try {
    host = new URL(url ?? "").hostname;
  } catch {
    /* fall through */
  }
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(
      `Refusing to run Playwright: Supabase URL "${url ?? "(unset)"}" is not local. ` +
        "Tests only run against the local stack (npx supabase start) via .env.test.",
    );
  }
}

export function loadTestEnv(): TestEnv {
  const file = path.join(__dirname, "..", ".env.test");
  if (!fs.existsSync(file)) {
    throw new Error("Missing .env.test. Copy .env.test.example and fill it from `npx supabase status`.");
  }
  const values: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) values[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  for (const k of KEYS) {
    if (!values[k] || values[k].startsWith("<")) throw new Error(`.env.test: ${k} is not set`);
  }
  assertLocalSupabase(values.NEXT_PUBLIC_SUPABASE_URL);
  return values as TestEnv;
}

export const AUTH_DIR = path.join(__dirname, ".auth");
export const OWNER_STATE = path.join(AUTH_DIR, "owner.json");
export const STUDIO_FILE = path.join(AUTH_DIR, "studio.json");

/** Written by global-setup: the throwaway local studio the tests use. */
export type TestStudio = { slug: string; studioId: string; name: string; packageName: string; ownerEmail: string };

export function readTestStudio(): TestStudio {
  return JSON.parse(fs.readFileSync(STUDIO_FILE, "utf8")) as TestStudio;
}
