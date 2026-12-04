"use server";

import { revalidatePath } from "next/cache";
import { toE164 } from "@/lib/phone";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { studioDetailsSchema, type StudioDetailsInput } from "../schemas";

const orNull = (v: string) => (v === "" ? null : v);

export async function updateStudioDetails(input: StudioDetailsInput): Promise<ActionResult> {
  const parsed = studioDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const v = parsed.data;
  const { error } = await supabase
    .from("studios")
    .update({
      name: v.name,
      whatsapp: toE164(v.whatsapp),
      email: orNull(v.email),
      address: orNull(v.address),
      city: v.city,
      gstin: orNull(v.gstin),
      upi_id: orNull(v.upi_id),
      upi_payee_name: orNull(v.upi_payee_name),
      default_terms: orNull(v.default_terms),
    })
    .eq("id", studioId);
  if (error) return { ok: false, error: "Couldn't save. Please try again." };

  revalidatePath("/app", "layout");
  return { ok: true };
}
