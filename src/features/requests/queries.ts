import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentStudio } from "@/features/studio/queries";
import { REQUEST_PAGE_SIZE } from "./constants";
import type { RequestFilters } from "./schemas";

export type RequestRow = {
  id: string;
  project_id: string;
  project_name: string;
  category: string;
  description: string;
  source: string;
  status: "pending" | "done";
  assigned_to: string | null;
  created_at: string;
  completed_at: string | null;
};

/** Requests for the Pending / Done tabs. Crew receive only requests assigned to them (row-level security). */
export async function listRequests(filters: RequestFilters, opts: { projectId?: string } = {}): Promise<{ rows: RequestRow[]; total: number }> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  let q = supabase
    .from("client_requests")
    .select("id, project_id, category, description, source, status, assigned_to, created_at, completed_at, projects(name)", { count: "exact" })
    .eq("studio_id", studio.id)
    .eq("status", filters.tab);
  if (opts.projectId) q = q.eq("project_id", opts.projectId);
  q = filters.tab === "done" ? q.order("completed_at", { ascending: false, nullsFirst: false }) : q.order("created_at", { ascending: false });
  const from = (filters.page - 1) * REQUEST_PAGE_SIZE;
  const { data, count } = await q.order("id").range(from, from + REQUEST_PAGE_SIZE - 1);
  const rows = (data ?? []).map((r) => {
    const p = Array.isArray(r.projects) ? r.projects[0] : r.projects;
    return {
      id: r.id,
      project_id: r.project_id,
      project_name: p?.name ?? "Project",
      category: r.category,
      description: r.description,
      source: r.source,
      status: r.status,
      assigned_to: r.assigned_to,
      created_at: r.created_at,
      completed_at: r.completed_at,
    };
  });
  return { rows, total: count ?? 0 };
}

export async function countRequestsByTab(opts: { projectId?: string } = {}): Promise<{ pending: number; done: number }> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const count = async (status: "pending" | "done") => {
    let q = supabase.from("client_requests").select("id", { count: "exact", head: true }).eq("studio_id", studio.id).eq("status", status);
    if (opts.projectId) q = q.eq("project_id", opts.projectId);
    return (await q).count ?? 0;
  };
  const [pending, done] = await Promise.all([count("pending"), count("done")]);
  return { pending, done };
}

/** Sidebar badge: pending requests the caller can see (everything for owner/manager, only their own for crew). */
export async function pendingRequestCount(studioId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("client_requests").select("id", { count: "exact", head: true }).eq("studio_id", studioId).eq("status", "pending");
  return count ?? 0;
}

export async function listProjectOptions(): Promise<{ id: string; name: string }[]> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("id, name").eq("studio_id", studio.id).in("status", ["active", "completed"]).order("created_at", { ascending: false }).limit(200);
  return data ?? [];
}
