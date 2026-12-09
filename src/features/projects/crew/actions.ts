"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { clashMessage, type Conflict } from "./clash";
import {
  addSlotSchema,
  assignSchema,
  callTimeSchema,
  slotIdSchema,
  updateSlotSchema,
  type SlotFormInput,
} from "./schemas";

const MANAGERS = ["owner", "manager"] as const;
/** `clash: true` means "assignable, but ask the user to confirm first". */
export type AssignResult = ActionResult | { ok: false; error: string; clash: true };

const refresh = (projectId: string) => {
  revalidatePath(`/app/projects/${projectId}`, "layout");
  revalidatePath("/app/projects");
  revalidatePath("/app/calendar");
};
const one = <T>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

/**
 * Assign (or clear, memberId null) a crew slot. A clash is a warning, never a block:
 * without confirmClash the action returns clash: true and writes nothing.
 */
export async function assignCrew(input: { slotId: string; memberId: string | null; confirmClash: boolean }): Promise<AssignResult> {
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { slotId, memberId, confirmClash } = parsed.data;

  const { data: slot } = await supabase
    .from("event_crew")
    .select("id, event_id, events(project_id, projects(is_demo))")
    .eq("id", slotId)
    .eq("studio_id", studioId)
    .maybeSingle();
  const projectId = one(slot?.events ?? null)?.project_id;
  if (!slot || !projectId) return { ok: false, error: "That crew slot no longer exists." };

  if (memberId) {
    const { data: member } = await supabase
      .from("team_members")
      .select("id, name, active, is_demo")
      .eq("id", memberId)
      .eq("studio_id", studioId)
      .maybeSingle();
    if (!member) return { ok: false, error: "That person isn't on your team. Add them in Team first." };
    if (member.is_demo && !one(one(slot.events)?.projects)?.is_demo) return { ok: false, error: "Demo crew can only work on the demo wedding." };
    if (!member.active) return { ok: false, error: `${member.name} is inactive. Reactivate them in Team to assign them.` };

    if (!confirmClash) {
      const { data: rows } = await supabase.rpc("crew_conflicts", { p_event_id: slot.event_id });
      const mine = ((rows ?? []) as Conflict[]).filter((c) => c.member_id === memberId);
      if (mine.length > 0) return { ok: false, clash: true, error: clashMessage(member.name, mine) };
    }
  }

  const { error } = await supabase.from("event_crew").update({ team_member_id: memberId }).eq("id", slotId).eq("studio_id", studioId);
  if (error) {
    const inactive = error.message.includes("inactive");
    return { ok: false, error: inactive ? "That person is inactive or isn't on your team." : "Couldn't assign. Please try again." };
  }
  refresh(projectId);
  return { ok: true };
}

/** Call time for one slot ("" clears it; the call sheet then falls back to the event's start time). */
export async function setCallTime(input: { slotId: string; time: string }): Promise<ActionResult> {
  const parsed = callTimeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { data, error } = await supabase
    .from("event_crew")
    .update({ call_time: parsed.data.time === "" ? null : parsed.data.time })
    .eq("id", parsed.data.slotId)
    .eq("studio_id", studioId)
    .select("events(project_id)")
    .maybeSingle();
  const projectId = one(data?.events ?? null)?.project_id;
  if (error || !projectId) return { ok: false, error: "Couldn't save the call time." };
  refresh(projectId);
  return { ok: true };
}

/** New slot on an event (role, full/half day, rate; blank rate = the role's rate). */
export async function addSlot(eventId: string, input: SlotFormInput): Promise<ActionResult> {
  const parsed = addSlotSchema.safeParse({ ...input, eventId });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;
  const { data: ev } = await supabase.from("events").select("project_id").eq("id", v.eventId).eq("studio_id", studioId).maybeSingle();
  if (!ev) return { ok: false, error: "That event no longer exists." };
  const { error } = await supabase.rpc("add_crew_slot", {
    p_event_id: v.eventId,
    p_crew_role_id: v.crew_role_id,
    p_day_type: v.day_type,
    p_rate: v.rate ?? undefined,
    p_label: v.label === "" ? undefined : v.label,
  });
  if (error) {
    if (error.message.includes("rate missing")) {
      console.error("add_crew_slot: crew_role_rates row missing", { crew_role_id: v.crew_role_id });
      return { ok: false, error: "This crew role has no rate. Set it in Settings, or type a rate for this slot." };
    }
    const full = error.message.includes("too many");
    return { ok: false, error: full ? "This event already has the maximum of 50 crew slots." : "Couldn't add the slot. Please try again." };
  }
  refresh(ev.project_id);
  return { ok: true };
}

/** Edit a slot's label, full/half day and rate (the rate lives in the manager-only table). */
export async function updateSlot(slotId: string, input: Omit<SlotFormInput, "crew_role_id">): Promise<ActionResult> {
  const parsed = updateSlotSchema.safeParse({ ...input, slotId });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const v = parsed.data;

  const { data: slot } = await supabase
    .from("event_crew")
    .select("slot_label, events(project_id)")
    .eq("id", v.slotId)
    .eq("studio_id", studioId)
    .maybeSingle();
  const projectId = one(slot?.events ?? null)?.project_id;
  if (!slot || !projectId) return { ok: false, error: "That crew slot no longer exists." };

  const { error } = await supabase
    .from("event_crew")
    .update({ slot_label: v.label === "" ? slot.slot_label : v.label, day_type: v.day_type })
    .eq("id", v.slotId)
    .eq("studio_id", studioId);
  if (error) return { ok: false, error: "Couldn't save the slot." };

  if (v.rate === null) {
    const { error: delError } = await supabase.from("event_crew_private").delete().eq("event_crew_id", v.slotId).eq("studio_id", studioId);
    if (delError) return { ok: false, error: "Saved the slot, but couldn't clear the rate." };
  } else {
    // Not an upsert: ON CONFLICT DO UPDATE also "updates" event_crew_id and studio_id, and only
    // `rate` is grantable for UPDATE on this table. So: update the rate, and insert it if the slot had none.
    const setRate = () =>
      supabase.from("event_crew_private").update({ rate: v.rate! }).eq("event_crew_id", v.slotId).eq("studio_id", studioId).select("event_crew_id");
    let failed = false;
    const first = await setRate();
    if (first.error) failed = true;
    else if (!first.data?.length) {
      const ins = await supabase.from("event_crew_private").insert({ event_crew_id: v.slotId, studio_id: studioId, rate: v.rate });
      if (ins.error?.code === "23505") {
        // someone added the rate between our update and insert: update it instead
        const again = await setRate();
        failed = !!again.error || !again.data?.length;
      } else {
        failed = !!ins.error;
      }
    }
    if (failed) return { ok: false, error: "Saved the slot, but couldn't save the rate." };
  }
  refresh(projectId);
  return { ok: true };
}

/** Remove a slot (the UI confirms first). */
export async function removeSlot(slotId: string): Promise<ActionResult> {
  if (!slotIdSchema.safeParse(slotId).success) return { ok: false, error: "That crew slot no longer exists." };
  const auth = await getActionContext([...MANAGERS]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { data: slot } = await supabase.from("event_crew").select("events(project_id)").eq("id", slotId).eq("studio_id", studioId).maybeSingle();
  const projectId = one(slot?.events ?? null)?.project_id;
  if (!projectId) return { ok: false, error: "That crew slot no longer exists." };
  const { error } = await supabase.from("event_crew").delete().eq("id", slotId).eq("studio_id", studioId);
  if (error) return { ok: false, error: "Couldn't remove the slot. Please try again." };
  refresh(projectId);
  return { ok: true };
}
