"use server";

import { revalidatePath } from "next/cache";
import { todayIST } from "@/lib/dates";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { friendlyMoneyError } from "./errors";
import { receiptInputSchema, scheduleInputSchema, voidInputSchema, type ReceiptInput, type ScheduleInput, type VoidInput } from "./schemas";
import { validateReceipt, validateSchedule } from "./schedule";

const MANAGERS = ["owner", "manager"] as const;
const revalidateProject = (id: string) => {
  revalidatePath("/app/projects");
  revalidatePath(`/app/projects/${id}`, "layout");
};

/**
 * Mark money received. Same key + same details = the same receipt (a double-click or a retry
 * after a lost response never records it twice). The balance check happens in the database
 * under a row lock; here we re-check the shape and the date.
 */
export async function recordReceipt(input: ReceiptInput): Promise<ActionResultWith<{ replayed: boolean }>> {
  const parsed = receiptInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  // balance is unknown here (the database holds the lock); pass a huge one to check amount + date only
  const shape = validateReceipt({ amount: v.amount, balance: Number.MAX_SAFE_INTEGER, receivedOn: v.received_on, today: todayIST() });
  if (!shape.ok) return { ok: false, error: shape.error };

  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.rpc("record_receipt", {
    p_payment_id: v.payment_id,
    p_amount: v.amount,
    p_received_on: v.received_on,
    p_method: v.method,
    p_reference: v.reference,
    p_idempotency_key: v.idempotency_key,
  });
  if (error) return { ok: false, error: friendlyMoneyError(error.message, "Couldn't save the receipt. Please try again.") };

  revalidateProject(v.project_id);
  const replayed = typeof data === "object" && data !== null && !Array.isArray(data) && data.replayed === true;
  return { ok: true, data: { replayed } };
}

/** Correct a mistake: the receipt stays in the history, struck through, and the balance comes back. */
export async function voidReceipt(input: VoidInput): Promise<ActionResult> {
  const parsed = voidInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("void_receipt", {
    p_receipt_id: parsed.data.receipt_id,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, error: friendlyMoneyError(error.message, "Couldn't void the receipt. Please try again.") };
  revalidateProject(parsed.data.project_id);
  return { ok: true };
}

/** Replace the schedule. Must total the project amount; can't drop or shrink instalments with money received. */
export async function savePaymentSchedule(input: ScheduleInput): Promise<ActionResult> {
  const parsed = scheduleInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  // re-validate on the server against the stored total and what is already received
  const [{ data: priv }, { data: existing }] = await Promise.all([
    supabase.from("project_private").select("total_amount").eq("project_id", v.project_id).eq("studio_id", studioId).maybeSingle(),
    supabase.from("payments").select("id, paid_amount").eq("project_id", v.project_id).eq("studio_id", studioId),
  ]);
  if (!priv) return { ok: false, error: "Couldn't find that project. Refresh the page and try again." };
  const paidById = new Map((existing ?? []).map((p) => [p.id, Number(p.paid_amount)]));
  const check = validateSchedule(
    Number(priv.total_amount),
    v.rows.map((r) => ({ name: r.name, amount: r.amount, paid: r.id ? paidById.get(r.id) : undefined })),
  );
  if (!check.ok) return { ok: false, error: check.error };

  const { error } = await supabase.rpc("save_payment_schedule", {
    p_project_id: v.project_id,
    p_rows: v.rows.map((r) => ({ id: r.id, name: r.name, amount: r.amount, due_date: r.due_date === "" ? null : r.due_date })),
  });
  if (error) return { ok: false, error: friendlyMoneyError(error.message, "Couldn't save the schedule. Please try again.") };
  revalidateProject(v.project_id);
  return { ok: true };
}
