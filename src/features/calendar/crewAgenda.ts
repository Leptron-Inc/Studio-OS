import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { todayIST } from "@/lib/dates";

/**
 * A crew member's own upcoming events. The filter is done IN THE QUERY, server-side, by the
 * team_members row linked to the signed-in user (team_members.user_id = auth user): it is never
 * a filter applied to a bigger list in the browser.
 *
 * Columns read (and nothing else is selected):
 *   team_members : id, name            (only to find the linked member; filtered by user_id + studio_id)
 *   event_crew   : slot_label          (filtered by team_member_id = the linked member)
 *   events       : name, date, start_time, end_time, venue
 *   projects     : name                (filtered to active/completed)
 * No rates, payments, phones, client details, other crew, clashes or ids of other people.
 *
 * NOTE: today the database lets any studio member read all events and slots (members_all policy),
 * so this filter is the only thing limiting crew to their own rows. Restricting crew at RLS level
 * is a blocker before crew logins are enabled (CLAUDE.md Known gaps, Day 14 list).
 */
export type AgendaItem = { slot_label: string; event: string; project: string; date: string; start_time: string | null; end_time: string | null; venue: string | null };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export async function getCrewAgenda(): Promise<{ linked: false } | { linked: true; name: string; items: AgendaItem[] }> {
  const { user, studio } = await getCurrentStudio();
  const supabase = await createClient();

  const { data: me } = await supabase.from("team_members").select("id, name").eq("studio_id", studio.id).eq("user_id", user.id).maybeSingle();
  if (!me) return { linked: false };

  const { data } = await supabase
    .from("event_crew")
    .select("slot_label, events!inner(name, date, start_time, end_time, venue, projects!inner(name, status))")
    .eq("studio_id", studio.id)
    .eq("team_member_id", me.id)
    .gte("events.date", todayIST())
    .in("events.projects.status", ["active", "completed"])
    .order("date", { referencedTable: "events", ascending: true })
    .limit(200);

  const items = (data ?? [])
    .flatMap((r) => {
      const ev = one(r.events);
      const project = one(ev?.projects);
      if (!ev || !ev.date || !project) return [];
      return [{ slot_label: r.slot_label, event: ev.name, project: project.name, date: ev.date, start_time: ev.start_time, end_time: ev.end_time, venue: ev.venue }];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start_time ?? "").localeCompare(b.start_time ?? ""));
  return { linked: true, name: me.name, items };
}
