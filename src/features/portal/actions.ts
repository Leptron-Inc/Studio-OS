"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { rateLimitKey } from "@/features/enquiry-form/clientKey";
import { honeypotTripped } from "@/lib/honeypot";
import { rpcSubmitPortalRequest } from "@/lib/supabase/portalRpc";
import { firstIssue, type ActionResult } from "@/features/studio/auth";
import { PORTAL_TOKEN, requestFormSchema, type RequestFormValues } from "./schemas";

/**
 * "Ask for a change" from the portal. No login: the link is the credential. Validates, drops
 * bots that fill the hidden field (they get a normal-looking success and nothing is saved), then
 * calls the server-only RPC with an HMAC of the visitor's IP.
 */
export async function submitPortalRequest(token: string, input: RequestFormValues): Promise<ActionResult> {
  if (!PORTAL_TOKEN.test(token)) return { ok: false, error: "This link doesn't work any more. Please ask your studio for a new one." };
  const parsed = requestFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  if (honeypotTripped(v)) return { ok: true };

  const { data, error } = await rpcSubmitPortalRequest(token, v.category, v.description, rateLimitKey(await headers()));
  if (error) {
    console.error("submit_portal_request failed", error);
    return { ok: false, error: "Something went wrong. Please try again, or message the studio on WhatsApp." };
  }
  switch (data) {
    case "sent":
      revalidatePath("/app/requests");
      revalidatePath(`/p/${token}`);
      return { ok: true };
    case "rate_limited":
      return { ok: false, error: "You've sent a few requests already. Please wait a while, or message the studio on WhatsApp." };
    case "too_many_open":
      return { ok: false, error: "The studio still has several of your requests open. They'll get to them soon, or you can message them on WhatsApp." };
    case "invalid":
      return { ok: false, error: "Please describe what you need in up to 1000 characters." };
    default:
      return { ok: false, error: "This link doesn't work any more. Please ask your studio for a new one." };
  }
}
