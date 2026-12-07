import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * The ONLY use of the service-role key in studio-facing code, and it is deliberately narrow:
 * get_portal() and submit_portal_request() are server-only functions (anon and authenticated
 * cannot execute them), because their per-IP rate limit trusts the key passed in. The key
 * must be derived on the server (see rateLimitKey), never taken from the browser.
 * This module exports two wrapper functions and no client, so nothing else can use the key.
 */
function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Portal: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

export async function rpcGetPortal(token: string, clientKey: string | null): Promise<{ data: unknown; error: string | null }> {
  const { data, error } = await admin().rpc("get_portal", { p_token: token, p_client_key: clientKey ?? undefined });
  return { data, error: error?.message ?? null };
}

export async function rpcSubmitPortalRequest(
  token: string,
  category: string,
  description: string,
  clientKey: string | null,
): Promise<{ data: string | null; error: string | null }> {
  const { data, error } = await admin().rpc("submit_portal_request", {
    p_token: token,
    p_category: category,
    p_description: description,
    p_client_key: clientKey ?? undefined,
  });
  return { data: typeof data === "string" ? data : null, error: error?.message ?? null };
}
