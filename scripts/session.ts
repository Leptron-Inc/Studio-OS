import { createServerClient } from "@supabase/ssr";
import type { Database } from "../src/lib/database.types.ts";
import { assertLocalSupabase, type LocalEnv } from "./localGuard.ts";

export type Cookie = { name: string; value: string; domain: string; path: string; expires: number; httpOnly: boolean; secure: boolean; sameSite: "Lax" };

/**
 * Signs in with email + password against the LOCAL stack and returns the browser cookies the app
 * reads (same format as e2e/global-setup.ts). The app itself is Google-only, so this is how the
 * demo logins are used in a browser.
 */
export async function localSessionCookies(env: LocalEnv, email: string, password: string): Promise<Cookie[]> {
  assertLocalSupabase(env.NEXT_PUBLIC_SUPABASE_URL);
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`Sign-in failed for ${email}: ${error?.message ?? "no session"}`);
  return [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const }));
}
