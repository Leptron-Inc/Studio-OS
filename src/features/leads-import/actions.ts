"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { undoSchema } from "./schemas";

/**
 * Undo of an import: a Server Action (its body is one id). The CSV steps (analyze, preview, confirm) carry the file and live in
 * the upload route handler, so no Server Action takes a CSV and the framework's default body limit applies to all of them.
 */
export async function undoImport(input: { batchId: string }): Promise<ActionResultWith<{ deleted: number }>> {
  const parsed = undoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.rpc("undo_import", { p_batch: parsed.data.batchId });
  if (error) return { ok: false, error: error.code === "22023" ? error.message : "Couldn't undo this import. Please try again." };
  revalidatePath("/app/enquiries");
  revalidatePath("/app/enquiries/import");
  revalidatePath("/app");
  return { ok: true, data: { deleted: (data as { deleted: number }).deleted } };
}

export type { ActionResult };
