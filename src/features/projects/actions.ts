"use server";

import { revalidatePath } from "next/cache";
import { toE164 } from "@/lib/phone";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import {
  deleteProjectSchema,
  editProjectSchema,
  eventSchema,
  idSchema,
  newProjectSchema,
  projectStatusSchema,
  type EditProjectInput,
  type EventInput,
  type NewProjectInput,
} from "./schemas";

const MANAGERS = ["owner", "manager"] as const;
const orNull = (v: string) => (v === "" ? null : v);
const revalidateProject = (id: string) => {
  revalidatePath("/app/projects");
  revalidatePath(`/app/projects/${id}`, "layout");
};

/** Database messages we raise on purpose are already readable; anything else gets a generic line. */
function friendly(message: string, fallback: string): string {
  const known = [
    "type the project name exactly to delete it",
    "money is recorded on this project: archive it instead",
    "client not found",
    "project not found",
  ];
  const hit = known.find((k) => message.includes(k));
  if (!hit) return fallback;
  return hit.charAt(0).toUpperCase() + hit.slice(1) + ".";
}

/** New project without a quote: client (new or existing), project, total, starting events. */
export async function createProject(input: NewProjectInput): Promise<ActionResultWith<{ id: string }>> {
  const parsed = newProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;

  const client =
    v.client_mode === "existing"
      ? { id: v.client_id }
      : { name: v.client_name, partner_name: v.partner_name, phone: v.phone ? toE164(v.phone) : null, email: v.email, city: v.city };
  const { data, error } = await supabase.rpc("create_project", {
    p_studio_id: studioId,
    p_project: { name: v.name, type: v.type, total_amount: v.total_amount ?? 0 },
    p_client: client,
    p_events: v.events,
  });
  if (error || !data) return { ok: false, error: friendly(error?.message ?? "", "Couldn't create the project. Please try again.") };

  revalidatePath("/app/projects");
  return { ok: true, data: { id: data } };
}

/** Name, type and total (total lives in the manager-only project_private table). */
export async function updateProject(id: string, input: EditProjectInput): Promise<ActionResult> {
  const parsed = editProjectSchema.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return { ok: false, error: parsed.success ? "Project not found." : firstIssue(parsed.error) };
  }
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { data: updated, error } = await supabase
    .from("projects")
    .update({ name: parsed.data.name, type: parsed.data.type })
    .eq("studio_id", studioId)
    .eq("id", id)
    .select("id");
  if (error) return { ok: false, error: "Couldn't save the project. Please try again." };
  if (!updated?.length) return { ok: false, error: "Project not found." };

  const { error: privError } = await supabase
    .from("project_private")
    .update({ total_amount: parsed.data.total_amount })
    .eq("studio_id", studioId)
    .eq("project_id", id);
  if (privError) return { ok: false, error: "Saved the name, but couldn't save the total. Please try again." };

  revalidateProject(id);
  return { ok: true };
}

export async function setProjectStatus(id: string, status: "active" | "completed" | "archived"): Promise<ActionResult> {
  const parsed = projectStatusSchema.safeParse({ id, status });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { data, error } = await supabase
    .from("projects")
    .update({ status: parsed.data.status })
    .eq("studio_id", studioId)
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return { ok: false, error: "Couldn't change the status. Please try again." };
  if (!data?.length) return { ok: false, error: "Project not found." };

  revalidateProject(id);
  return { ok: true };
}

/** Typed-name delete through the RPC (it refuses once money is recorded, and undoes a quote booking). */
export async function deleteProject(id: string, confirm: string): Promise<ActionResult> {
  const parsed = deleteProjectSchema.safeParse({ id, confirm });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase } = auth.ctx;

  const { error } = await supabase.rpc("delete_project", { p_project_id: parsed.data.id, p_confirm_name: parsed.data.confirm });
  if (error) return { ok: false, error: friendly(error.message, "Couldn't delete the project. Please try again.") };

  revalidatePath("/app/projects");
  revalidatePath("/app/enquiries", "layout");
  revalidatePath("/app/quotes", "layout");
  return { ok: true };
}

/** Add (eventId null) or edit an event. RLS limits writes to owner/manager of this studio. */
export async function saveEvent(projectId: string, eventId: string | null, input: EventInput): Promise<ActionResult> {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  if (!idSchema.safeParse(projectId).success || (eventId !== null && !idSchema.safeParse(eventId).success)) {
    return { ok: false, error: "Event not found." };
  }
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;
  const row = {
    name: v.name,
    date: orNull(v.date),
    start_time: orNull(v.start_time),
    end_time: orNull(v.end_time),
    venue: orNull(v.venue),
    city: orNull(v.city),
    notes: orNull(v.notes),
  };

  if (eventId) {
    const { data, error } = await supabase
      .from("events")
      .update(row)
      .eq("studio_id", studioId)
      .eq("project_id", projectId)
      .eq("id", eventId)
      .select("id");
    if (error) return { ok: false, error: "Couldn't save the event. Please try again." };
    if (!data?.length) return { ok: false, error: "Event not found." };
  } else {
    const { data: last } = await supabase
      .from("events")
      .select("sort_order")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabase
      .from("events")
      .insert({ ...row, studio_id: studioId, project_id: projectId, sort_order: (last?.sort_order ?? -1) + 1 });
    // A project id from another studio fails the (project_id, studio_id) foreign key.
    if (error) return { ok: false, error: "Couldn't add the event. Please try again." };
  }

  revalidateProject(projectId);
  return { ok: true };
}

export async function deleteEvent(projectId: string, eventId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success || !idSchema.safeParse(eventId).success) {
    return { ok: false, error: "Event not found." };
  }
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { data, error } = await supabase
    .from("events")
    .delete()
    .eq("studio_id", studioId)
    .eq("project_id", projectId)
    .eq("id", eventId)
    .select("id");
  if (error) return { ok: false, error: "Couldn't delete the event. Please try again." };
  if (!data?.length) return { ok: false, error: "Event not found." };

  revalidateProject(projectId);
  return { ok: true };
}
