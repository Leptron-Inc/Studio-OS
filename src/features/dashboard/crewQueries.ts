import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { getCrewAgenda, type AgendaItem } from "@/features/calendar/crewAgenda";

/**
 * The crew dashboard: only the signed-in person's own next events and open deliverables. No money, rates,
 * phones, client details or other people's work. Both lists are filtered in the query by the team member
 * linked to the signed-in user; RLS adds its own limit on top (crew read only deliverables assigned to them).
 * (Events: see the crew-read blocker in CLAUDE.md. That filter lives in getCrewAgenda.)
 */
export type MyDeliverable = { id: string; name: string; status: string; due_date: string | null; project: string };
export type CrewDashboardData = { linked: false } | { linked: true; name: string; events: AgendaItem[]; deliverables: MyDeliverable[] };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export async function loadCrewDashboard(): Promise<CrewDashboardData> {
  const agenda = await getCrewAgenda();
  if (!agenda.linked) return { linked: false };
  const { user, studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { data: me } = await supabase.from("team_members").select("id").eq("studio_id", studio.id).eq("user_id", user.id).maybeSingle();
  const { data } = me
    ? await supabase
        .from("deliverables")
        .select("id, name, status, due_date, projects(name)")
        .eq("studio_id", studio.id).eq("assigned_to", me.id).neq("status", "done")
        .order("due_date", { ascending: true, nullsFirst: false }).limit(8)
    : { data: [] };
  return {
    linked: true,
    name: agenda.name,
    events: agenda.items.slice(0, 5),
    deliverables: (data ?? []).map((d) => ({ id: d.id, name: d.name, status: d.status, due_date: d.due_date, project: one(d.projects)?.name ?? "" })),
  };
}
