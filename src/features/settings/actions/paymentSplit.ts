"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { paymentSplitSchema, type PaymentSplitInput } from "../schemas";

/** Replaces the split atomically; save_payment_split() rejects anything not totalling 100%. */
export async function savePaymentSplit(input: PaymentSplitInput): Promise<ActionResult> {
  const parsed = paymentSplitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const items = parsed.data.rows.map((r) => ({
    name: r.name,
    percent: r.percent,
    anchor: r.anchor,
    offset_days: r.anchor === "on_booking" ? 0 : r.offset_days,
  }));

  const { error } = await supabase.rpc("save_payment_split", {
    p_studio_id: studioId,
    p_items: items,
  });
  if (error) {
    return {
      ok: false,
      error: error.code === "22023" ? "The split must add up to 100%." : "Couldn't save. Please try again.",
    };
  }

  revalidatePath("/app/settings", "layout");
  return { ok: true };
}
