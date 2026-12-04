"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { toE164 } from "@/lib/phone";
import { SLUG_PATTERN } from "@/lib/slug";
import { firstIssue, type ActionResultWith } from "@/features/studio/auth";
import { rateLimitKey } from "./clientKey";
import { enquirySchema, type EnquiryInput, type EnquiryOutcome } from "./schemas";

/** Faster than this from form shown to submit = a bot. */
const MIN_FILL_MS = 2000;

/**
 * Public, no login: anyone can call this. Talks to the database only through
 * the submit_enquiry RPC as `anon`. Bots caught by the honeypot or the timing
 * check get a normal-looking success and nothing is saved or counted.
 */
export async function submitEnquiry(
  slug: string,
  input: EnquiryInput,
): Promise<ActionResultWith<{ outcome: EnquiryOutcome }> & { field?: keyof EnquiryInput }> {
  if (!z.string().regex(SLUG_PATTERN).safeParse(slug).success) {
    return { ok: false, error: "This enquiry form doesn't exist." };
  }
  const parsed = enquirySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;

  if (v.company !== "" || v.elapsed_ms < MIN_FILL_MS) {
    return { ok: true, data: { outcome: "sent" } };
  }

  const { data, error } = await createPublicClient().rpc("submit_enquiry", {
    p_slug: slug,
    p_name: v.name,
    p_phone: toE164(v.phone) ?? v.phone,
    p_email: v.email || undefined,
    p_wedding_date: v.wedding_date || undefined,
    p_city: v.city || undefined,
    p_message: v.message || undefined,
    p_client_key: rateLimitKey(await headers()) ?? undefined,
  });

  if (error) {
    if (error.message === "invalid phone") {
      return { ok: false, error: "Please enter a valid mobile number", field: "phone" };
    }
    if (error.message === "studio not found") {
      return { ok: false, error: "This enquiry form doesn't exist any more." };
    }
    console.error("submit_enquiry failed", error.code, error.message);
    return { ok: false, error: "Something went wrong. Please try again, or message the studio on WhatsApp." };
  }

  return { ok: true, data: { outcome: data === "rate_limited" ? "rate_limited" : "sent" } };
}
