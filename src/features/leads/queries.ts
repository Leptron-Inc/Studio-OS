import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { requireRole } from "@/features/studio/queries";
import { LEADS_PAGE_SIZE } from "./constants";
import type { LeadFilters } from "./schemas";
import { searchFilter } from "./search";

const LIST_COLUMNS =
  "id, created_at, name, partner_name, phone, email, wedding_date, city, source, status, follow_up_on" as const;

/** Filtered leads for this studio, newest first. Shared by the list and CSV export. */
function filteredLeads<T extends string>(
  supabase: SupabaseClient<Database>,
  studioId: string,
  f: LeadFilters,
  columns: T,
  withCount = false,
) {
  let q = supabase
    .from("leads")
    .select(columns, withCount ? { count: "exact" } : undefined)
    .eq("studio_id", studioId);
  const search = searchFilter(f.q);
  if (search) q = q.or(search);
  if (f.status) q = q.eq("status", f.status);
  if (f.source) q = q.eq("source", f.source);
  // Received date range, in India time
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00+05:30`);
  if (f.to) q = q.lte("created_at", `${f.to}T23:59:59.999+05:30`);
  return q.order("created_at", { ascending: false }).order("id");
}

export async function listLeads(f: LeadFilters) {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const from = (f.page - 1) * LEADS_PAGE_SIZE;
  const { data, count, error } = await filteredLeads(supabase, studio.id, f, LIST_COLUMNS, true).range(
    from,
    from + LEADS_PAGE_SIZE - 1,
  );
  if (error) throw new Error(`listLeads failed: ${error.message}`);
  return { rows: data ?? [], total: count ?? 0 };
}
export type LeadRow = Awaited<ReturnType<typeof listLeads>>["rows"][number];

/** Has this studio got any leads at all? (empty state vs "no matches") */
export async function hasAnyLeads(): Promise<boolean> {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("studio_id", studio.id)
    .limit(1);
  return (count ?? 0) > 0;
}

export const EXPORT_COLUMNS =
  "created_at, name, partner_name, phone, email, wedding_date, city, budget, source, status, events_note, follow_up_on, lost_reason, notes" as const;
export const EXPORT_LIMIT = 5000;

export async function exportLeadRows(supabase: SupabaseClient<Database>, studioId: string, f: LeadFilters) {
  const { data, error } = await filteredLeads(supabase, studioId, f, EXPORT_COLUMNS).limit(EXPORT_LIMIT);
  if (error) throw new Error(`exportLeadRows failed: ${error.message}`);
  return data ?? [];
}

export async function getLead(id: string) {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();

  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("studio_id", studio.id)
    .eq("id", id)
    .maybeSingle();
  if (!lead) return null;

  const [events, quotes, samePhone, projects] = await Promise.all([
    supabase
      .from("lead_events")
      .select("id, kind, from_status, to_status, note, actor_id, created_at")
      .eq("studio_id", studio.id)
      .eq("lead_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("quotes")
      .select("id, title, status, total, viewed_at, valid_until, created_at")
      .eq("studio_id", studio.id)
      .eq("lead_id", id)
      .order("created_at", { ascending: false }),
    lead.phone
      ? supabase
          .from("leads")
          .select("id, name, created_at")
          .eq("studio_id", studio.id)
          .eq("phone", lead.phone)
          .neq("id", id)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] as { id: string; name: string; created_at: string }[] }),
    supabase.from("projects").select("id, name, status").eq("studio_id", studio.id).eq("lead_id", id).order("created_at"),
  ]);

  const actorIds = [...new Set((events.data ?? []).flatMap((e) => (e.actor_id ? [e.actor_id] : [])))];
  const { data: actors } = actorIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds)
    : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name ?? a.email ?? "Someone"]));

  return {
    lead,
    studioName: studio.name,
    events: (events.data ?? []).map((e) => ({
      ...e,
      actor: e.actor_id ? (actorName.get(e.actor_id) ?? "Someone") : null,
    })),
    quotes: quotes.data ?? [],
    samePhone: samePhone.data ?? [],
    projects: projects.data ?? [],
  };
}
export type LeadDetailData = NonNullable<Awaited<ReturnType<typeof getLead>>>;
