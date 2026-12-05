"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import type { Database } from "@/lib/database.types";
import { toE164 } from "@/lib/phone";
import { todayIST } from "@/lib/dates";
import { firstIssue, getActionContext, type ActionResult, type ActionResultWith } from "@/features/studio/auth";
import { idSchema, memberSchema, reorderSchema, type MemberInput } from "./schemas";

const MANAGERS = ["owner", "manager"] as const;
const refresh = () => {
  revalidatePath("/app/team");
  revalidatePath("/app/projects", "layout");
};

/** Next place on a crew role's freelancer bench (call-last). */
async function nextPriority(
  supabase: SupabaseClient<Database>,
  studioId: string,
  roleId: string | null,
): Promise<number> {
  let q = supabase
    .from("team_members")
    .select("priority")
    .eq("studio_id", studioId)
    .eq("member_type", "freelancer")
    .order("priority", { ascending: false })
    .limit(1);
  q = roleId ? q.eq("default_crew_role_id", roleId) : q.is("default_crew_role_id", null);
  const { data } = await q.maybeSingle();
  return data ? data.priority + 1 : 0;
}

/** Add (id null) or edit a team member. New freelancers go to the end of their crew role's bench. */
export async function saveMember(id: string | null, input: MemberInput): Promise<ActionResult> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  if (id !== null && !idSchema.safeParse(id).success) return { ok: false, error: "Team member not found." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;

  const roleId = v.default_crew_role_id === "" ? null : v.default_crew_role_id;
  if (roleId) {
    const { data: role } = await supabase.from("crew_roles").select("id").eq("id", roleId).eq("studio_id", studioId).maybeSingle();
    if (!role) return { ok: false, error: "That crew role no longer exists." };
  }
  const phone = v.phone === "" ? null : toE164(v.phone);

  const fields = {
    name: v.name,
    role_title: v.role_title === "" ? null : v.role_title,
    phone,
    show_phone_to_client: v.show_phone_to_client && phone !== null,
    member_type: v.member_type,
    default_crew_role_id: roleId,
    day_rate: v.day_rate,
  };

  if (id === null) {
    const priority = v.member_type === "freelancer" ? await nextPriority(supabase, studioId, roleId) : 0;
    const { error } = await supabase.from("team_members").insert({ ...fields, studio_id: studioId, priority });
    if (error) return { ok: false, error: "Couldn't add the team member. Please try again." };
  } else {
    const { data: current } = await supabase
      .from("team_members")
      .select("member_type, default_crew_role_id, priority")
      .eq("id", id)
      .eq("studio_id", studioId)
      .maybeSingle();
    if (!current) return { ok: false, error: "Team member not found." };
    const moved = v.member_type === "freelancer" && (current.member_type !== "freelancer" || current.default_crew_role_id !== roleId);
    const priority = moved ? await nextPriority(supabase, studioId, roleId) : current.priority;
    const { error } = await supabase.from("team_members").update({ ...fields, priority }).eq("id", id).eq("studio_id", studioId);
    if (error) return { ok: false, error: "Couldn't save the team member. Please try again." };
  }
  refresh();
  return { ok: true };
}

/** The eye toggle: show this person's phone in the client portal (needs a phone number). */
export async function setPhoneVisibility(id: string, visible: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Team member not found." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { error } = await supabase
    .from("team_members")
    .update({ show_phone_to_client: visible })
    .eq("id", id)
    .eq("studio_id", studioId);
  if (error) return { ok: false, error: "Couldn't update that. Please try again." };
  refresh();
  return { ok: true };
}

export type UpcomingAssignment = { slotId: string; eventName: string; date: string; projectId: string; projectName: string };

/** Future (today or later, IST) slots a member is assigned to: shown before deactivating. */
export async function listUpcomingAssignments(memberId: string): Promise<ActionResultWith<UpcomingAssignment[]>> {
  if (!idSchema.safeParse(memberId).success) return { ok: false, error: "Team member not found." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { data, error } = await supabase
    .from("event_crew")
    .select("id, events!inner(name, date, project_id, projects!inner(name, status))")
    .eq("studio_id", studioId)
    .eq("team_member_id", memberId)
    .gte("events.date", todayIST())
    .neq("events.projects.status", "cancelled");
  if (error) return { ok: false, error: "Couldn't check upcoming assignments." };
  const rows = (data ?? []).flatMap((r) => {
    const ev = Array.isArray(r.events) ? r.events[0] : r.events;
    const pr = ev ? (Array.isArray(ev.projects) ? ev.projects[0] : ev.projects) : null;
    return ev && pr && ev.date ? [{ slotId: r.id, eventName: ev.name, date: ev.date, projectId: ev.project_id, projectName: pr.name }] : [];
  });
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return { ok: true, data: rows };
}

/** Deactivate or reactivate. Existing assignments stay (the UI warns first); inactive people can't be newly assigned. */
export async function setMemberActive(id: string, active: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Team member not found." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { error } = await supabase.from("team_members").update({ active }).eq("id", id).eq("studio_id", studioId);
  if (error) return { ok: false, error: "Couldn't update that. Please try again." };
  refresh();
  return { ok: true };
}

/** Freelancer call order for one crew role (first = call first). */
export async function reorderFreelancers(crewRoleId: string, ids: string[]): Promise<ActionResult> {
  const parsed = reorderSchema.safeParse({ crewRoleId, ids });
  if (!parsed.success) return { ok: false, error: "Couldn't save the new order." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("reorder_freelancers", {
    p_crew_role_id: parsed.data.crewRoleId,
    p_ids: parsed.data.ids,
  });
  if (error) return { ok: false, error: "Couldn't save the new order. Refresh and try again." };
  refresh();
  return { ok: true };
}
