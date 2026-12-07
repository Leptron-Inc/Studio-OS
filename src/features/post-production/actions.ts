"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { bulkOutcome } from "./bulk";
import {
  bulkSchema,
  createDeliverableSchema,
  deliverablePatchSchema,
  idSchema,
  type BulkInput,
  type CreateDeliverableInput,
  type DeliverablePatch,
} from "./schemas";
import { DELIVERABLE_STATUSES } from "./constants";

const MANAGERS = ["owner", "manager"] as const;
const ALL = ["owner", "manager", "crew"] as const;

function refresh(projectId?: string) {
  revalidatePath("/app/post-production");
  revalidatePath("/app", "layout");
  if (projectId) revalidatePath(`/app/projects/${projectId}`, "layout");
}

/** Status change. Everyone goes through the database function, which lets crew change only their own. */
export async function setDeliverableStatus(id: string, status: string): Promise<ActionResult> {
  const okId = idSchema.safeParse(id);
  const okStatus = (DELIVERABLE_STATUSES as readonly string[]).includes(status);
  if (!okId.success || !okStatus) return { ok: false, error: "That deliverable no longer exists." };
  const auth = await getActionContext([...ALL]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("set_my_deliverable_status", { p_id: id, p_status: status as (typeof DELIVERABLE_STATUSES)[number] });
  if (error) return { ok: false, error: error.message === "deliverable not found" ? "That deliverable no longer exists." : "Couldn't update the status. Please try again." };
  refresh();
  return { ok: true };
}

/** Owner/manager: edit one deliverable (assignee, due date, gallery link, visibility, name, spec). */
export async function updateDeliverable(id: string, patch: DeliverablePatch): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "That deliverable no longer exists." };
  const parsed = deliverablePatchSchema.safeParse(patch);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { data, error } = await supabase.from("deliverables").update(parsed.data).eq("id", id).eq("studio_id", studioId).select("id, project_id");
  if (error) return { ok: false, error: error.message.includes("assignee") ? "That team member isn't available." : error.message.includes("gallery_url") ? "The link must start with http:// or https://" : "Couldn't save. Please try again." };
  if (!data?.length) return { ok: false, error: "That deliverable no longer exists." };
  refresh(data[0]?.project_id);
  return { ok: true };
}

/** Owner/manager: change status or assignee on several rows in one statement. Reports how many were updated. */
export async function bulkUpdateDeliverables(input: BulkInput): Promise<ActionResultWith<{ updated: number; ids: string[]; message: string; kind: "all" | "partial" | "none" }>> {
  const parsed = bulkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const ids = [...new Set(parsed.data.ids)];
  const { data, error } = await supabase.from("deliverables").update(parsed.data.change).in("id", ids).eq("studio_id", studioId).select("id");
  if (error) return { ok: false, error: error.message.includes("assignee") ? "That team member isn't available." : "Couldn't update. Nothing was changed." };
  const outcome = bulkOutcome(ids.length, data?.length ?? 0);
  refresh();
  return { ok: true, data: { updated: data?.length ?? 0, ids: (data ?? []).map((r) => r.id), message: outcome.text, kind: outcome.kind } };
}

export async function createDeliverable(input: CreateDeliverableInput): Promise<ActionResult> {
  const parsed = createDeliverableSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;
  const { data: project } = await supabase.from("projects").select("id").eq("id", v.project_id).eq("studio_id", studioId).maybeSingle();
  if (!project) return { ok: false, error: "That project no longer exists." };
  const { count } = await supabase.from("deliverables").select("id", { count: "exact", head: true }).eq("project_id", v.project_id);
  const { error } = await supabase.from("deliverables").insert({
    studio_id: studioId,
    project_id: v.project_id,
    name: v.name,
    spec: v.spec === "" ? null : v.spec,
    due_date: v.due_date,
    deliverable_type_id: v.deliverable_type_id,
    sort_order: count ?? 0,
  });
  if (error) return { ok: false, error: "Couldn't add the deliverable. Please try again." };
  refresh(v.project_id);
  return { ok: true };
}

export async function deleteDeliverable(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "That deliverable no longer exists." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase.from("deliverables").delete().eq("id", id).eq("studio_id", auth.ctx.studioId).select("project_id");
  if (error) return { ok: false, error: "Couldn't delete. Please try again." };
  if (!data?.length) return { ok: false, error: "That deliverable no longer exists." };
  refresh(data[0]?.project_id);
  return { ok: true };
}
