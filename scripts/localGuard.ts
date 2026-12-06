import fs from "node:fs";
import path from "node:path";

/**
 * Safety guard for every demo script (seed, reset, dev server).
 * They run ONLY against the local Supabase stack (`supabase start`, Docker) and read their
 * settings ONLY from .env.test, never from .env.local (production) or the shell environment.
 */

export class NotLocalError extends Error {}

/** True only for http(s) URLs whose real hostname is 127.0.0.1 or localhost (not a look-alike). */
export function isLocalSupabaseUrl(url: string | undefined | null): boolean {
  let u: URL;
  try {
    u = new URL(url ?? "");
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  return u.hostname === "127.0.0.1" || u.hostname === "localhost";
}

/** Throws unless the URL is local. Call before any read or write. */
export function assertLocalSupabase(url: string | undefined | null): void {
  if (!isLocalSupabaseUrl(url)) {
    throw new NotLocalError(
      `Refusing to run: Supabase URL "${url ?? "(unset)"}" is not 127.0.0.1 or localhost. ` +
        "Demo scripts only run against the local stack (npm run demo:start).",
    );
  }
}

export type LocalEnv = {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  NEXT_PUBLIC_APP_URL: string;
  RATE_LIMIT_SECRET: string;
};

const REQUIRED: (keyof LocalEnv)[] = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_APP_URL",
  "RATE_LIMIT_SECRET",
];

/** Parses KEY=value lines (comments and blank lines ignored, quotes stripped). */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

/** Validates a parsed env: all keys present, URL local. Pure, so it can be unit tested. */
export function validateLocalEnv(values: Record<string, string>): LocalEnv {
  for (const k of REQUIRED) {
    if (!values[k] || values[k].startsWith("<")) throw new Error(`.env.test: ${k} is not set`);
  }
  assertLocalSupabase(values.NEXT_PUBLIC_SUPABASE_URL);
  return values as LocalEnv;
}

export const ENV_FILE = path.join(import.meta.dirname, "..", ".env.test");

/** Reads .env.test and refuses unless it points at this machine. */
export function loadLocalEnv(file = ENV_FILE): LocalEnv {
  if (!fs.existsSync(file)) {
    throw new Error("Missing .env.test. Run `npm run demo:start` (it creates it from `supabase status`).");
  }
  return validateLocalEnv(parseEnv(fs.readFileSync(file, "utf8")));
}

/** Flags that would point the Supabase CLI at the linked (production) project instead of Docker. */
const REMOTE_FLAGS = ["--remote", "--linked", "--db-url", "--project-ref"];

/** Throws if a Supabase CLI argument list could touch anything but the local stack. */
export function assertLocalCliArgs(args: readonly string[]): void {
  const bad = args.find((a) => REMOTE_FLAGS.some((f) => a === f || a.startsWith(`${f}=`)));
  if (bad) throw new NotLocalError(`Refusing to run the Supabase CLI with "${bad}": demo scripts are local-only.`);
}
