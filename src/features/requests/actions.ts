"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { assignRequestSchema, createRequestSchema, resolveRequestSchema, type CreateRequestInput } from "./schemas";

function refresh(projectId?: string) {
  revalidatePath("/app/requests");
  revalidatePath("/app", "layout"); // the sidebar badge
  if (projectId) revalidatePath(`/app/projects/${projectId}`, "layout");
}

/** "Log a request": owner/manager add one by hand (source stays "studio"). The client portal will reuse the same categories. */
export async function createRequest(input: CreateRequestInput): Promise<ActionResult> {
  const parsed = createRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;
  const { data: project } = await supabase.from("projects").select("id").eq("id", v.project_id).eq("studio_id", studioId).maybeSingle();
  if (!project) return { ok: false, error: "That project no longer exists." };
  const { error } = await supabase.from("client_requests").insert({
    studio_id: studioId,
    project_id: v.project_id,
    category: v.category,
    description: v.description,
    assigned_to: v.assigned_to,
  });
  if (error) return { ok: false, error: error.message.includes("assignee") ? "That team member isn't available." : "Couldn't save the request. Please try again." };
  refresh(v.project_id);
  return { ok: true };
}

/** Mark done / reopen. Owner/manager: any request, both ways. Crew: only their own, done only (enforced in the database). */
export async function resolveRequest(id: string, done: boolean): Promise<ActionResult> {
  const parsed = resolveRequestSchema.safeParse({ id, done });
  if (!parsed.success) return { ok: false, error: "That request no longer exists." };
  const auth = await getActionContext(["owner", "manager", "crew"]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("resolve_client_request", { p_id: parsed.data.id, p_done: parsed.data.done });
  if (error) {
    if (error.message === "request not found") return { ok: false, error: "That request no longer exists." };
    if (error.message.includes("reopen")) return { ok: false, error: "Only the studio can reopen a request." };
    return { ok: false, error: "Couldn't update the request. Please try again." };
  }
  refresh();
  return { ok: true };
}

export async function assignRequest(id: string, assignedTo: string | null): Promise<ActionResult> {
  const parsed = assignRequestSchema.safeParse({ id, assigned_to: assignedTo });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase
    .from("client_requests")
    .update({ assigned_to: parsed.data.assigned_to })
    .eq("id", parsed.data.id)
    .eq("studio_id", auth.ctx.studioId)
    .select("id");
  if (error) return { ok: false, error: error.message.includes("assignee") ? "That team member isn't available." : "Couldn't assign. Please try again." };
  if (!data?.length) return { ok: false, error: "That request no longer exists." };
  refresh();
  return { ok: true };
}
