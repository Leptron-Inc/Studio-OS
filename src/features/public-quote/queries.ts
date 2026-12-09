import "server-only";
import { cache } from "react";
import { rpcGetPublicQuote } from "@/lib/supabase/publicRpc";
import { publicQuoteSchema, TOKEN_PATTERN, type PublicQuote } from "./schemas";

export type QuoteLookup = { kind: "ok"; data: PublicQuote } | { kind: "missing" } | { kind: "limited" };

/**
 * The quote behind /q/[token], via get_public_quote() through the server-only wrapper (rate limited).
 * Missing for unknown tokens and drafts. Read-only: viewed_at is set by the page's
 * JavaScript (mark_quote_viewed), so link-preview bots don't count as a view.
 * Cached per request (metadata + page), so one page load is one rate-limit slot.
 */
export const getPublicQuote = cache(async (token: string): Promise<QuoteLookup> => {
  if (!TOKEN_PATTERN.test(token)) return { kind: "missing" };
  const res = await rpcGetPublicQuote(token);
  if (res.status === "limited") return { kind: "limited" };
  if (res.status === "error") throw new Error(`get_public_quote failed: ${res.message}`);
  if (!res.data) return { kind: "missing" };
  const parsed = publicQuoteSchema.safeParse(res.data);
  if (!parsed.success) throw new Error(`get_public_quote returned an unexpected shape: ${parsed.error.message}`);
  return { kind: "ok", data: parsed.data };
});
