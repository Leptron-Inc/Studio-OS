import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types.ts";
import { LOGINS, type DemoRole } from "./demoConfig.ts";
import { assertLocalSupabase, type LocalEnv } from "./localGuard.ts";

export function buildDemoLinkUrl(port: number, tokenHash: string): string {
  return `http://localhost:${port}/auth/demo?token_hash=${encodeURIComponent(tokenHash)}`;
}

/** One-time sign-in URL for a demo user (LOCAL stack only). The token works once, then expires. */
export async function demoLinkFor(env: LocalEnv, role: DemoRole, port: number): Promise<string> {
  assertLocalSupabase(env.NEXT_PUBLIC_SUPABASE_URL);
  if (!(role in LOGINS)) throw new Error(`Unknown role "${role}". Use one of: ${Object.keys(LOGINS).join(", ")}`);
  const db = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: LOGINS[role].email });
  if (error || !data.properties?.hashed_token) throw new Error(`Could not create a link for ${role}: ${error?.message ?? "no token"}`);
  return buildDemoLinkUrl(port, data.properties.hashed_token);
}
