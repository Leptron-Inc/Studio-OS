import "server-only";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import type { Database } from "@/lib/database.types";
import { rateLimitKey } from "@/features/enquiry-form/clientKey";

/**
 * The SECOND narrow use of the service-role key (the first is portalRpc.ts). The six public
 * functions (get_public_studio, submit_enquiry, get_public_quote, mark_quote_viewed, accept_quote,
 * request_quote_changes) are NOT executable by anon or authenticated. Only the server can call them,
 * and only through the named wrappers below, each of which first asks _public_allow() for a
 * per-IP and per-token/slug rate-limit slot. The IP key is derived here from the request headers,
 * never taken from the browser. This module exports six wrapper functions and no client.
 */
function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Public RPC: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

type Kind = "studio_read" | "enquiry_submit" | "quote_read" | "quote_viewed" | "quote_accept" | "quote_changes";
type Db = ReturnType<typeof admin>;

/** ok = the function ran; limited = over a rate limit (nothing was run); error = the function or the gate failed. */
export type PublicCall = { status: "ok"; data: unknown } | { status: "limited" } | { status: "error"; message: string };

async function gated(
  kind: Kind,
  subject: string,
  run: (db: Db, clientKey: string | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<PublicCall> {
  const db = admin();
  const clientKey = rateLimitKey(await headers());
  const gate = await db.rpc("_public_allow", { p_kind: kind, p_subject: subject, p_key: clientKey ?? "" });
  if (gate.error) return { status: "error", message: `rate-limit check failed: ${gate.error.message}` };
  if (gate.data !== true) return { status: "limited" };
  const { data, error } = await run(db, clientKey);
  return error ? { status: "error", message: error.message } : { status: "ok", data };
}

export const rpcGetPublicStudio = (slug: string) =>
  gated("studio_read", slug, (db) => db.rpc("get_public_studio", { p_slug: slug }));

export const rpcSubmitEnquiry = (a: {
  slug: string;
  name: string;
  phone: string;
  email?: string;
  weddingDate?: string;
  city?: string;
  message?: string;
}) =>
  gated("enquiry_submit", a.slug, (db, clientKey) =>
    db.rpc("submit_enquiry", {
      p_slug: a.slug,
      p_name: a.name,
      p_phone: a.phone,
      p_email: a.email,
      p_wedding_date: a.weddingDate,
      p_city: a.city,
      p_message: a.message,
      p_client_key: clientKey ?? undefined,
    }),
  );

export const rpcGetPublicQuote = (token: string) =>
  gated("quote_read", token, (db) => db.rpc("get_public_quote", { p_token: token }));

export const rpcMarkQuoteViewed = (token: string) =>
  gated("quote_viewed", token, (db) => db.rpc("mark_quote_viewed", { p_token: token }));

export const rpcAcceptQuote = (token: string, name: string, expectedTotal: number) =>
  gated("quote_accept", token, (db) => db.rpc("accept_quote", { p_token: token, p_name: name, p_expected_total: expectedTotal }));

export const rpcRequestQuoteChanges = (token: string, message: string) =>
  gated("quote_changes", token, (db) => db.rpc("request_quote_changes", { p_token: token, p_message: message }));
