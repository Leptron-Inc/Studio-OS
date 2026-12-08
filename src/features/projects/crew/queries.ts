import "server-only";
import { createClient } from "@/lib/supabase/server";
import { formatPhone } from "@/lib/phone";
import { callSheet } from "@/lib/whatsapp";
import { getCurrentStudio } from "@/features/studio/queries";
import { getProject } from "../queries";
import { sortEvents } from "../status";
import { groupByMember, type Conflict, type ConflictsByMember } from "./clash";

export type CrewSlot = {
  id: string;
  slot_label: string;
  crew_role_id: string | null;
  team_member_id: string | null;
  call_time: string | null;
  day_type: "full" | "half";
  /** Owner/manager only; null for crew and for slots without a rate. */
  rate: number | null;
  /** WhatsApp call sheet for the assigned member (owner/manager only). */
  callSheetHref: string | null;
};
export type CrewEvent = {
  id: string;
  name: string;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  venue: string | null;
  city: string | null;
  slots: CrewSlot[];
  /** Who is already booked that date, per member (owner/manager only). */
  conflicts: ConflictsByMember;
};
export type CrewMember = {
  id: string;
  name: string;
  member_type: "in_house" | "freelancer";
  priority: number;
  default_crew_role_id: string | null;
  active: boolean;
};
export type CrewRoleOption = { id: string; name: string; full_day_rate: number; half_day_rate: number };

/**
 * Everything the Crew tab needs. Crew get names only: no rates, phones, clashes or
 * call sheets (the database refuses those reads for crew anyway).
 */
export async function getCrewBoard(projectId: string) {
  const { studio, role } = await getCurrentStudio();
  const manager = role === "owner" || role === "manager";
  const supabase = await createClient();

  // The project, its events and the roster are independent: fetch them together (each await is a trip to Mumbai).
  const [data, eventsRes, membersRes] = await Promise.all([
    getProject(projectId),
    supabase
      .from("events")
      .select("id, name, date, start_time, end_time, venue, city, sort_order, event_crew(id, slot_label, crew_role_id, team_member_id, call_time, day_type, created_at)")
      .eq("studio_id", studio.id)
      .eq("project_id", projectId)
      .order("created_at", { referencedTable: "event_crew", ascending: true }),
    supabase
      .from("team_members")
      .select("id, name, member_type, priority, default_crew_role_id, active, is_demo")
      .eq("studio_id", studio.id),
  ]);
  if (!data) return null;
  // Demo crew belong to the demo wedding: they are never offered on a real project
  const members: CrewMember[] = (membersRes.data ?? []).filter((m) => !m.is_demo || data.project.is_demo);
  const memberById = new Map(members.map((m) => [m.id, m]));
  const events = sortEvents(eventsRes.data ?? []);

  const phones = new Map<string, string | null>();
  const rates = new Map<string, number>();
  let roles: CrewRoleOption[] = [];
  const conflictsByEvent = new Map<string, ConflictsByMember>();

  if (manager) {
    const slotIds = events.flatMap((e) => (e.event_crew ?? []).map((s) => s.id));
    const [roster, rateRows, roleRows, ...conflictRows] = await Promise.all([
      supabase.rpc("list_roster"),
      slotIds.length
        ? supabase.from("event_crew_private").select("event_crew_id, rate").eq("studio_id", studio.id).in("event_crew_id", slotIds)
        : Promise.resolve({ data: [] as { event_crew_id: string; rate: number }[] }),
      supabase.from("crew_roles").select("id, name, full_day_rate, half_day_rate").eq("studio_id", studio.id).order("sort_order"),
      ...events.map((e) => (e.date ? supabase.rpc("crew_conflicts", { p_event_id: e.id }) : Promise.resolve({ data: [] as Conflict[] }))),
    ]);
    for (const m of roster.data ?? []) phones.set(m.id, m.phone);
    for (const r of rateRows.data ?? []) rates.set(r.event_crew_id, Number(r.rate));
    roles = (roleRows.data ?? []).map((r) => ({ ...r, full_day_rate: Number(r.full_day_rate), half_day_rate: Number(r.half_day_rate) }));
    events.forEach((e, i) => conflictsByEvent.set(e.id, groupByMember((conflictRows[i]?.data ?? []) as Conflict[])));
  }

  const contact = studio.whatsapp ? formatPhone(studio.whatsapp) : null;
  const board: CrewEvent[] = events.map((e) => ({
    id: e.id,
    name: e.name,
    date: e.date,
    start_time: e.start_time,
    end_time: e.end_time,
    venue: e.venue,
    city: e.city,
    conflicts: conflictsByEvent.get(e.id) ?? {},
    slots: (e.event_crew ?? []).map((s) => {
      const member = s.team_member_id ? memberById.get(s.team_member_id) : undefined;
      return {
        id: s.id,
        slot_label: s.slot_label,
        crew_role_id: s.crew_role_id,
        team_member_id: s.team_member_id,
        call_time: s.call_time,
        day_type: s.day_type === "half" ? "half" : "full",
        rate: rates.get(s.id) ?? null,
        callSheetHref:
          manager && member
            ? callSheet(
                { name: member.name, phone: phones.get(member.id) ?? null },
                { name: e.name, date: e.date, call_time: s.call_time ?? e.start_time, venue: e.venue, city: e.city },
                { name: data.project.name, contact },
                { name: studio.name },
              )
            : null,
      };
    }),
  }));

  return { projectId, projectName: data.project.name, manager, events: board, members, roles };
}
export type CrewBoardData = NonNullable<Awaited<ReturnType<typeof getCrewBoard>>>;
