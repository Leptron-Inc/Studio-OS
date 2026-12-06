"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { friendlyMoneyError } from "./errors";
import { payoutAmountFormSchema } from "./schemas";

const MANAGERS = ["owner", "manager"] as const;
const refresh = (projectId: string) => {
  revalidatePath("/app/projects");
  revalidatePath(`/app/projects/${projectId}`, "layout");
};
const idsSchema = z.object({ project_id: z.uuid(), id: z.uuid() });

/** One payout per assigned slot at its rate, copied now (a snapshot). Safe to run twice: existing ones are skipped. */
export async function createSuggestedPayouts(input: { project_id: string }): Promise<ActionResultWith<{ created: number }>> {
  const parsed = z.object({ project_id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.rpc("create_suggested_payouts", { p_project_id: parsed.data.project_id });
  if (error) return { ok: false, error: friendlyMoneyError(error.message, "Couldn't create the payouts. Please try again.") };
  refresh(parsed.data.project_id);
  return { ok: true, data: { created: data ?? 0 } };
}

/** Mark paid or back to pending. The database stamps paid_at. */
export async function setPayoutPaid(input: { project_id: string; id: string; paid: boolean }): Promise<ActionResult> {
  const parsed = idsSchema.extend({ paid: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase
    .from("crew_payouts")
    .update({ status: parsed.data.paid ? "paid" : "pending" })
    .eq("id", parsed.data.id).eq("studio_id", auth.ctx.studioId).eq("project_id", parsed.data.project_id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: "Couldn't update the payout. Please try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}

/** Change a pending payout's amount (a paid one must be marked unpaid first). */
export async function updatePayoutAmount(input: { project_id: string; id: string; amount: number }): Promise<ActionResult> {
  const parsed = idsSchema.extend({ amount: payoutAmountFormSchema.shape.amount }).safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase
    .from("crew_payouts")
    .update({ amount: parsed.data.amount })
    .eq("id", parsed.data.id).eq("studio_id", auth.ctx.studioId).eq("project_id", parsed.data.project_id)
    .select("id");
  if (error) return { ok: false, error: /mark it unpaid first/.test(error.message) ? "A paid payout can't be changed. Mark it unpaid first." : "Couldn't update the payout. Please try again." };
  if (!data?.length) return { ok: false, error: "Couldn't find that payout. Refresh and try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}

export async function deletePayout(input: { project_id: string; id: string }): Promise<ActionResult> {
  const parsed = idsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase
    .from("crew_payouts").delete().eq("id", parsed.data.id).eq("studio_id", auth.ctx.studioId).eq("project_id", parsed.data.project_id);
  if (error) return { ok: false, error: /mark it unpaid first/.test(error.message) ? "A paid payout can't be deleted. Mark it unpaid first." : "Couldn't delete the payout. Please try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}
