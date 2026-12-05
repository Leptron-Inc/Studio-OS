import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { publicQuoteSchema, TOKEN_PATTERN, type PublicQuote } from "./schemas";

/**
 * The quote behind /q/[token], via get_public_quote() only (anon, no cookies).
 * Null for unknown tokens and drafts. Read-only: viewed_at is set by the page's
 * JavaScript (mark_quote_viewed), so link-preview bots don't count as a view.
 * Cached per request (metadata + page).
 */
export const getPublicQuote = cache(async (token: string): Promise<PublicQuote | null> => {
  if (!TOKEN_PATTERN.test(token)) return null;
  const { data, error } = await createPublicClient().rpc("get_public_quote", { p_token: token });
  if (error) throw new Error(`get_public_quote failed: ${error.message}`);
  if (!data) return null;
  const parsed = publicQuoteSchema.safeParse(data);
  if (!parsed.success) throw new Error(`get_public_quote returned an unexpected shape: ${parsed.error.message}`);
  return parsed.data;
});
