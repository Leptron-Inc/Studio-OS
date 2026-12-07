import "server-only";
import { todayIST } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { listMemberOptions } from "@/features/post-production/queries";

export type FootageSlot = {
  id: string;
  label: string;
  storage_location: string | null;
  remark: string | null;
  recorded: boolean;
  event_id: string;
  member_name: string | null;
};
export type FootageEvent = { id: string; name: string; date: string | null; slots: FootageSlot[] };

async function withMembers(logs: { id: string; label: string; storage_location: string | null; remark: string | null; recorded: boolean; event_id: string; event_crew_id: string | null }[]): Promise<FootageSlot[]> {
  const supabase = await createClient();
  const slotIds = logs.flatMap((l) => (l.event_crew_id ? [l.event_crew_id] : []));
  const memberOf = new Map<string, string | null>();
  if (slotIds.length > 0) {
    const { data } = await supabase.from("event_crew").select("id, team_member_id").in("id", slotIds);
    for (const s of data ?? []) memberOf.set(s.id, s.team_member_id);
  }
  const names = new Map((await listMemberOptions()).map((m) => [m.id, m.name]));
  return logs.map((l) => ({
    id: l.id,
    label: l.label,
    storage_location: l.storage_location,
    remark: l.remark,
    recorded: l.recorded,
    event_id: l.event_id,
    member_name: (l.event_crew_id && names.get(memberOf.get(l.event_crew_id) ?? "")) || null,
  }));
}

/** One project's footage log, grouped by event. Crew only receive their own slots (row-level security). */
export async function getProjectFootage(projectId: string): Promise<FootageEvent[]> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("events")
    .select("id, name, date, sort_order")
    .eq("project_id", projectId)
    .eq("studio_id", studio.id)
    .order("date", { ascending: true, nullsFirst: false })
    .order("sort_order");
  const ids = (events ?? []).map((e) => e.id);
  if (ids.length === 0) return [];
  const { data: logs } = await supabase
    .from("footage_logs")
    .select("id, label, storage_location, remark, recorded, event_id, event_crew_id")
    .eq("studio_id", studio.id)
    .in("event_id", ids)
    .order("label");
  const slots = await withMembers(logs ?? []);
  return (events ?? []).map((e) => ({ id: e.id, name: e.name, date: e.date, slots: slots.filter((s) => s.event_id === e.id) }));
}

export type OpenFootage = FootageSlot & { event_name: string; event_date: string | null; project_id: string; project_name: string };

/** Slots not yet marked recorded, for events that have started (today or earlier). Crew get their own only (row-level security). */
export async function listOpenFootage(): Promise<OpenFootage[]> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { data: logs } = await supabase
    .from("footage_logs")
    .select("id, label, storage_location, remark, recorded, event_id, event_crew_id")
    .eq("studio_id", studio.id)
    .eq("recorded", false)
    .limit(100);
  if (!logs?.length) return [];
  const { data: events } = await supabase.from("events").select("id, name, date, project_id").in("id", [...new Set(logs.map((l) => l.event_id))]);
  const { data: projects } = await supabase.from("projects").select("id, name").in("id", [...new Set((events ?? []).map((e) => e.project_id))]);
  const ev = new Map((events ?? []).map((e) => [e.id, e]));
  const pr = new Map((projects ?? []).map((p) => [p.id, p.name]));
  const slots = await withMembers(logs);
  return slots
    .flatMap((s) => {
      const e = ev.get(s.event_id);
      return e && e.date !== null && e.date <= todayIST() ? [{ ...s, event_name: e.name, event_date: e.date, project_id: e.project_id, project_name: pr.get(e.project_id) ?? "Project" }] : [];
    })
    .sort((a, b) => (a.event_date ?? "9999").localeCompare(b.event_date ?? "9999"));
}
