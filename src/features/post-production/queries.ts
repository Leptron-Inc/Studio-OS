import "server-only";
import { cache } from "react";
import { todayIST } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { DELIVERABLE_PAGE_SIZE } from "./constants";
import type { DeliverableStatus } from "./constants";
import type { DeliverableFilters } from "./schemas";

export type DeliverableRow = {
  id: string;
  name: string;
  spec: string | null;
  status: DeliverableStatus;
  due_date: string | null;
  gallery_url: string | null;
  visible_to_client: boolean;
  assigned_to: string | null;
  project_id: string;
  project_name: string;
  project_status: string;
  first_event: string | null;
  type_id: string | null;
  created_at: string;
};

export type Stats = { total: number; not_started: number; in_progress: number; review: number; done: number; overdue: number };
export type MemberOption = { id: string; name: string; active: boolean };

const SELECT =
  "id, name, spec, status, due_date, gallery_url, visible_to_client, assigned_to, project_id, deliverable_type_id, created_at, projects!inner(name, status)";

/** Words typed in the search box become an ilike on the name; characters with meaning in the filter syntax are removed. */
function cleanSearch(raw: string): string {
  return raw.replace(/[,()"\\:.%_*]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Deliverables, newest scope first. Row-level security decides what the caller can see:
 * owner/manager get the studio, crew only the deliverables assigned to them.
 */
export async function listDeliverables(
  filters: DeliverableFilters,
  opts: { projectId?: string } = {},
): Promise<{ rows: DeliverableRow[]; total: number }> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  let q = supabase.from("deliverables").select(SELECT, { count: "exact" }).eq("studio_id", studio.id);

  const projectId = opts.projectId ?? filters.project;
  if (projectId) q = q.eq("project_id", projectId);
  else if (filters.scope === "active") q = q.eq("projects.status", "active");
  else if (filters.scope === "completed") q = q.in("projects.status", ["active", "completed"]);
  // scope "all": archived and cancelled projects too

  if (filters.status) q = q.eq("status", filters.status);
  if (filters.assignee === "none") q = q.is("assigned_to", null);
  else if (filters.assignee) q = q.eq("assigned_to", filters.assignee);
  if (filters.type) q = q.eq("deliverable_type_id", filters.type);
  if (filters.overdue) q = q.neq("status", "done").lt("due_date", todayIST());
  const text = cleanSearch(filters.q);
  if (text) q = q.ilike("name", `%${text}%`);

  q = filters.sort === "added"
    ? q.order("created_at", { ascending: false })
    : q.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
  const from = (filters.page - 1) * DELIVERABLE_PAGE_SIZE;
  const { data, count } = await q.order("id").range(from, from + DELIVERABLE_PAGE_SIZE - 1);

  const base = (data ?? []).map((d) => {
    const p = Array.isArray(d.projects) ? d.projects[0] : d.projects;
    return {
      id: d.id,
      name: d.name,
      spec: d.spec,
      status: d.status,
      due_date: d.due_date,
      gallery_url: d.gallery_url,
      visible_to_client: d.visible_to_client,
      assigned_to: d.assigned_to,
      project_id: d.project_id,
      project_name: p?.name ?? "Project",
      project_status: p?.status ?? "active",
      type_id: d.deliverable_type_id,
      created_at: d.created_at,
    };
  });

  const ids = [...new Set(base.map((d) => d.project_id))];
  const firstEvent = new Map<string, string>();
  if (ids.length > 0) {
    const { data: events } = await supabase.from("events").select("project_id, date").in("project_id", ids).not("date", "is", null);
    for (const e of events ?? []) {
      if (e.date && (!firstEvent.has(e.project_id) || e.date < firstEvent.get(e.project_id)!)) firstEvent.set(e.project_id, e.date);
    }
  }
  return { rows: base.map((d) => ({ ...d, first_event: firstEvent.get(d.project_id) ?? null })), total: count ?? 0 };
}

/** The six stat tiles. Counted in the database with the same IST rule as isOverdue(). */
export async function getDeliverableStats(scope: DeliverableFilters["scope"]): Promise<Stats> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("deliverable_stats", { p_scope: scope });
  const r = data?.[0];
  const n = (v: number | null | undefined) => Number(v ?? 0);
  return { total: n(r?.total), not_started: n(r?.not_started), in_progress: n(r?.in_progress), review: n(r?.review), done: n(r?.done), overdue: n(r?.overdue) };
}

/** Names for the assignee dropdowns. Names only (no phone, no rate), so every role may read them. */
export const listMemberOptions = cache(async (): Promise<MemberOption[]> => {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { data } = await supabase.from("team_members").select("id, name, active").eq("studio_id", studio.id).order("name");
  return data ?? [];
});

export async function listFilterOptions() {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const [projects, types] = await Promise.all([
    supabase.from("projects").select("id, name, status").eq("studio_id", studio.id).in("status", ["active", "completed", "archived"]).order("created_at", { ascending: false }).limit(200),
    supabase.from("deliverable_types").select("id, name").eq("studio_id", studio.id).order("sort_order"),
  ]);
  return { projects: projects.data ?? [], types: types.data ?? [] };
}
