"use server";

import { revalidatePath } from "next/cache";
import { rpcAcceptQuote, rpcMarkQuoteViewed, rpcRequestQuoteChanges } from "@/lib/supabase/publicRpc";
import { acceptSchema, changesSchema, tokenSchema, type AcceptInput, type ChangesInput } from "./schemas";

type Result<E extends string = never> = { ok: true } | { ok: false; error: string; reason?: E };

const TOO_MANY = "Too many attempts. Please wait a few minutes and try again, or message the studio.";

const first = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "Please check and try again.";

/** Called once from the browser after the page loads (bots that only fetch HTML never call it). */
export async function markQuoteViewed(token: string): Promise<void> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return;
  await rpcMarkQuoteViewed(parsed.data); // over the limit or failing: skipped silently
}

/**
 * Accept with the total the couple saw. If the studio changed the quote since,
 * the database refuses with "quote changed" and the page reloads to show the new one.
 */
export async function acceptQuote(input: AcceptInput): Promise<Result<"changed" | "expired" | "closed">> {
  const parsed = acceptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: first(parsed.error) };
  const { token, name, expectedTotal } = parsed.data;

  const res = await rpcAcceptQuote(token, name, expectedTotal);
  if (res.status === "limited") return { ok: false, error: TOO_MANY };
  revalidatePath(`/q/${token}`);
  if (res.status === "ok") return { ok: true };

  switch (res.message) {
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

  const res = await rpcRequestQuoteChanges(parsed.data.token, parsed.data.message);
  if (res.status === "limited") return { ok: false, error: TOO_MANY };
  revalidatePath(`/q/${parsed.data.token}`);
  if (res.status === "error") return { ok: false, error: "Something went wrong. Please try again." };
  if (!res.data) return { ok: false, reason: "closed", error: "This quote can no longer be changed. Please message the studio." };
  return { ok: true };
}
