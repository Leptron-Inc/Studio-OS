"use server";

import { revalidatePath } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { acceptSchema, changesSchema, tokenSchema, type AcceptInput, type ChangesInput } from "./schemas";

type Result<E extends string = never> = { ok: true } | { ok: false; error: string; reason?: E };

const first = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Please check and try again.";

/** Called once from the browser after the page loads (bots that only fetch HTML never call it). */
export async function markQuoteViewed(token: string): Promise<void> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return;
  await createPublicClient().rpc("mark_quote_viewed", { p_token: parsed.data });
}

/**
 * Accept with the total the couple saw. If the studio changed the quote since,
 * the database refuses with "quote changed" and the page reloads to show the new one.
 */
export async function acceptQuote(input: AcceptInput): Promise<Result<"changed" | "expired" | "closed">> {
  const parsed = acceptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: first(parsed.error) };
  const { token, name, expectedTotal } = parsed.data;

  const { error } = await createPublicClient().rpc("accept_quote", {
    p_token: token,
    p_name: name,
    p_expected_total: expectedTotal,
  });
  revalidatePath(`/q/${token}`);
  if (!error) return { ok: true };

  switch (error.message) {
    case "quote changed":
      return { ok: false, reason: "changed", error: "The studio updated this quote. Please review it." };
    case "quote has expired":
      return { ok: false, reason: "expired", error: "This quote has expired. Please ask the studio for a new one." };
    case "quote is not open for acceptance":
      return { ok: false, reason: "closed", error: "This quote can no longer be accepted." };
    case "please type your full name to accept":
      return { ok: false, error: "Please type your full name" };
    default:
      return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function requestQuoteChanges(input: ChangesInput): Promise<Result<"closed">> {
  const parsed = changesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: first(parsed.error) };

  const { data, error } = await createPublicClient().rpc("request_quote_changes", {
    p_token: parsed.data.token,
    p_message: parsed.data.message,
  });
  revalidatePath(`/q/${parsed.data.token}`);
  if (error) return { ok: false, error: "Something went wrong. Please try again." };
  if (!data) return { ok: false, reason: "closed", error: "This quote can no longer be changed. Please message the studio." };
  return { ok: true };
}
