import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio } from "@/features/studio/queries";
import { byDayOrder, chipState, type ChipState } from "./chips";
import { rangeFor, type CalendarView } from "./range";
import type { CalendarParams } from "./schemas";

/**
 * What the calendar knows about an event. There is deliberately NO money here: no slot rates,
 * payments or amounts, for any role (a test checks this feature's source for money tables).
 */
export type CalendarSlot = { id: string; slot_label: string; crew_role_id: string | null; team_member_id: string | null; call_time: string | null; day_type: "full" | "half" };
export type CalendarEvent = {
  id: string;
  name: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  venue: string | null;
  city: string | null;
  project: { id: string; name: string; status: "active" | "completed" | "archived" };
  slots: CalendarSlot[];
  assigned: number;
  total: number;
  clash: boolean;
  state: ChipState;
};
export type CalendarMember = {
  id: string;
  name: string;
  member_type: "in_house" | "freelancer";
  priority: number;
  default_crew_role_id: string | null;
  active: boolean;
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
/** Cancelled projects never show; archived ones only when asked. */
const visibleStatuses = (archived: boolean): ("active" | "completed" | "archived")[] =>
  archived ? ["active", "completed", "archived"] : ["active", "completed"];

type Db = SupabaseClient<Database>;
type Filters = { archived: boolean; member?: string | undefined };

/**
 * Events in a date range with crew state: the one query behind both the calendar page and the CSV
 * export. Same studio only (filtered here and by RLS). Cancelled projects never show; archived only
 * when asked. Clash flags come from v_crew_clashes (the one clash rule).
 */
export async function loadCalendarEvents(supabase: Db, studioId: string, range: { from: string; to: string }, f: Filters): Promise<CalendarEvent[]> {
  const [eventsRes, clashRes] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, name, date, start_time, end_time, venue, city, projects!inner(id, name, status), event_crew(id, slot_label, crew_role_id, team_member_id, call_time, day_type, created_at)",
      )
      .eq("studio_id", studioId)
      .gte("date", range.from)
      .lte("date", range.to)
      .in("projects.status", visibleStatuses(f.archived))
      .order("date")
      .order("start_time", { nullsFirst: false })
      .order("created_at", { referencedTable: "event_crew", ascending: true }),
    // the one clash rule (events_conflict) as exposed by v_crew_clashes; cancelled projects are already excluded
    supabase.from("v_crew_clashes").select("event_id").eq("studio_id", studioId).gte("date", range.from).lte("date", range.to),
  ]);
  const clashing = new Set((clashRes.data ?? []).map((r) => r.event_id).filter((id): id is string => !!id));

  return (eventsRes.data ?? [])
    .flatMap((e) => {
      const project = one(e.projects);
      if (!e.date || !project) return [];
      const slots: CalendarSlot[] = (e.event_crew ?? []).map((s) => ({
        id: s.id,
        slot_label: s.slot_label,
        crew_role_id: s.crew_role_id,
        team_member_id: s.team_member_id,
        call_time: s.call_time,
        day_type: s.day_type === "half" ? "half" : "full",
      }));
      const assigned = slots.filter((s) => s.team_member_id).length;
      const clash = clashing.has(e.id);
      return [
        {
          id: e.id,
          name: e.name,
          date: e.date,
          start_time: e.start_time,
          end_time: e.end_time,
          venue: e.venue,
          city: e.city,
          project: { id: project.id, name: project.name, status: project.status as CalendarEvent["project"]["status"] },
          slots,
          assigned,
          total: slots.length,
          clash,
          state: chipState({ assigned, total: slots.length, clash }),
        },
      ];
    })
    .filter((e) => !f.member || e.slots.some((s) => s.team_member_id === f.member))
    .sort(byDayOrder);
}

/** Owner/manager calendar for one month or week. */
export async function getCalendar(params: CalendarParams) {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const today = todayIST();
  const range = rangeFor(params.view as CalendarView, params.date);

  const [events, membersRes] = await Promise.all([
    loadCalendarEvents(supabase, studio.id, range, params),
    supabase.from("team_members").select("id, name, member_type, priority, default_crew_role_id, active").eq("studio_id", studio.id).order("name"),
  ]);
  const members: CalendarMember[] = membersRes.data ?? [];

  // "jump to next event" when this page is empty
  let nextDate: string | null = null;
  if (events.length === 0) {
    let q = supabase
      .from("events")
      .select(params.member ? "date, projects!inner(status), event_crew!inner(team_member_id)" : "date, projects!inner(status)")
      .eq("studio_id", studio.id)
      .gt("date", range.to)
      .in("projects.status", visibleStatuses(params.archived))
      .order("date")
      .limit(1);
    if (params.member) q = q.eq("event_crew.team_member_id", params.member);
    const { data } = await q;
    nextDate = (data as { date: string | null }[] | null)?.[0]?.date ?? null;
  }

  return { today, range, events, members, nextDate, studioName: studio.name };
}
export type CalendarData = Awaited<ReturnType<typeof getCalendar>>;
