"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { recordFootageSchema, type RecordFootageInput } from "./schemas";

/** Storage location, remark and recorded tick for one slot. The database lets crew change only their own slot. */
export async function recordFootage(input: RecordFootageInput): Promise<ActionResult> {
  const parsed = recordFootageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager", "crew"]);
  if (!auth.ok) return auth;
  const v = parsed.data;
  const { error } = await auth.ctx.supabase.rpc("record_footage", {
    p_id: v.id,
    p_storage_location: v.storage_location,
    p_remark: v.remark,
    p_recorded: v.recorded,
  });
  if (error) return { ok: false, error: error.message === "footage slot not found" ? "That slot no longer exists." : error.message.includes("too long") ? error.message : "Couldn't save. Please try again." };
  revalidatePath("/app/post-production");
  revalidatePath("/app/projects", "layout");
  return { ok: true };
}
