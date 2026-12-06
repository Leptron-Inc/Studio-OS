"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { z } from "zod";
import { expenseInputSchema, type ExpenseInput } from "./schemas";

const MANAGERS = ["owner", "manager"] as const;
const refresh = (projectId: string) => {
  revalidatePath("/app/projects");
  revalidatePath(`/app/projects/${projectId}`, "layout");
};

/** Add (expense_id null) or edit an expense on this project. */
export async function saveExpense(input: ExpenseInput): Promise<ActionResult> {
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const fields = { category: v.category, description: v.description === "" ? null : v.description, amount: v.amount, spent_on: v.spent_on };

  if (v.expense_id) {
    const { data, error } = await supabase
      .from("expenses").update(fields).eq("id", v.expense_id).eq("studio_id", studioId).eq("project_id", v.project_id).select("id");
    if (error || !data?.length) return { ok: false, error: "Couldn't save the expense. Please try again." };
  } else {
    const { error } = await supabase.from("expenses").insert({ studio_id: studioId, project_id: v.project_id, ...fields });
    if (error) return { ok: false, error: "Couldn't add the expense. Please try again." };
  }
  refresh(v.project_id);
  return { ok: true };
}

const idsSchema = z.object({ project_id: z.uuid(), id: z.uuid() });

export async function deleteExpense(input: { project_id: string; id: string }): Promise<ActionResult> {
  const parsed = idsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase
    .from("expenses").delete().eq("id", parsed.data.id).eq("studio_id", auth.ctx.studioId).eq("project_id", parsed.data.project_id);
  if (error) return { ok: false, error: "Couldn't delete the expense. Please try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}
