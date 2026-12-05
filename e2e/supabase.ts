import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv } from "./env";

/**
 * Admin client for test setup and assertions, LOCAL STACK ONLY (loadTestEnv()
 * throws unless the URL is 127.0.0.1/localhost). The app itself never uses
 * the service-role key for studio actions.
 */
export function localAdmin() {
  const env = loadTestEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
