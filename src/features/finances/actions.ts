"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { expenseFormSchema } from "@/features/projects/money/schemas";

const MANAGERS = ["owner", "manager"] as const;
const companyExpenseSchema = expenseFormSchema.extend({ expense_id: z.uuid().nullable() });
export type CompanyExpenseInput = z.input<typeof companyExpenseSchema>;
const refresh = () => revalidatePath("/app/finances");

/** Add or edit a company-level expense (rent, software, equipment): project_id stays null. */
export async function saveCompanyExpense(input: CompanyExpenseInput): Promise<ActionResult> {
  const parsed = companyExpenseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const v = parsed.data;
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const fields = { category: v.category, description: v.description === "" ? null : v.description, amount: v.amount, spent_on: v.spent_on };
  if (v.expense_id) {
    const { data, error } = await supabase.from("expenses").update(fields).eq("id", v.expense_id).eq("studio_id", studioId).is("project_id", null).select("id");
    if (error || !data?.length) return { ok: false, error: "Couldn't save the expense. Please try again." };
  } else {
    const { error } = await supabase.from("expenses").insert({ studio_id: studioId, project_id: null, ...fields });
    if (error) return { ok: false, error: "Couldn't add the expense. Please try again." };
  }
  refresh();
  return { ok: true };
}

export async function deleteCompanyExpense(input: { id: string }): Promise<ActionResult> {
  const parsed = z.object({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That expense doesn't exist." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.from("expenses").delete().eq("id", parsed.data.id).eq("studio_id", auth.ctx.studioId).is("project_id", null);
  if (error) return { ok: false, error: "Couldn't delete the expense. Please try again." };
  refresh();
  return { ok: true };
}
