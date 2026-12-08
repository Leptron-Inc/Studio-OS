"use server";

import { revalidatePath } from "next/cache";
import { getActionContext, type ActionResult } from "@/features/studio/auth";

function friendly(message: string, code?: string): string {
  if (code === "22023" && /empty studio/.test(message)) return "The demo wedding can only be loaded into an empty studio.";
  if (code === "22023" && /assigned on a real project/.test(message)) return "A demo crew member is assigned on one of your real projects. Unassign them there first, then remove the demo.";
  if (code === "42501") return "You don't have permission to do that.";
  return "Something went wrong. Please try again.";
}

/** One click: the whole sample wedding, built by the database in one transaction. Owner/manager only. */
export async function loadDemoWedding(): Promise<ActionResult & { projectId?: string }> {
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.rpc("load_demo_wedding", { p_studio_id: auth.ctx.studioId });
  if (error) return { ok: false, error: friendly(error.message, error.code) };
  revalidatePath("/app", "layout");
  return { ok: true, projectId: data };
}

/** One click: every demo row and everything under it goes. Real rows are never touched. */
export async function removeDemoWedding(): Promise<ActionResult> {
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("remove_demo_wedding", { p_studio_id: auth.ctx.studioId });
  if (error) return { ok: false, error: friendly(error.message, error.code) };
  revalidatePath("/app", "layout");
  return { ok: true };
}
