"use server";

import { z } from "zod";
import { rpcSubmitEnquiry } from "@/lib/supabase/publicRpc";
import { honeypotTripped } from "@/lib/honeypot";
import { toE164 } from "@/lib/phone";
import { SLUG_PATTERN } from "@/lib/slug";
import { firstIssue, type ActionResultWith } from "@/features/studio/auth";
import { enquirySchema, type EnquiryInput, type EnquiryOutcome } from "./schemas";

/** Faster than this from form shown to submit = a bot. */
const MIN_FILL_MS = 2000;

/**
 * Public, no login: anyone can call this. Talks to the database only through
 * the server-only, rate-limited submit_enquiry wrapper. Bots caught by the honeypot or the timing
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

  if (honeypotTripped(v) || v.elapsed_ms < MIN_FILL_MS) {
    return { ok: true, data: { outcome: "sent" } };
  }

  const res = await rpcSubmitEnquiry({
    slug,
    name: v.name,
    phone: toE164(v.phone) ?? v.phone,
    email: v.email || undefined,
    weddingDate: v.wedding_date || undefined,
    city: v.city || undefined,
    message: v.message || undefined,
  });

  // Over the per-IP / per-studio limit: the same friendly "try again later" outcome as before
  if (res.status === "limited") return { ok: true, data: { outcome: "rate_limited" } };
  if (res.status === "error") {
    if (res.message === "invalid phone") {
      return { ok: false, error: "Please enter a valid mobile number", field: "phone" };
    }
    if (res.message === "studio not found") {
      return { ok: false, error: "This enquiry form doesn't exist any more." };
    }
    console.error("submit_enquiry failed", res.message);
    return { ok: false, error: "Something went wrong. Please try again, or message the studio on WhatsApp." };
  }
  const data = res.data;

  return { ok: true, data: { outcome: data === "rate_limited" ? "rate_limited" : "sent" } };
}
