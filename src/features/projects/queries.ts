import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio, requireRole } from "@/features/studio/queries";
import { PROJECTS_LOAD_LIMIT, PROJECTS_PAGE_SIZE, TAB_STATUSES } from "./constants";
import { matchesSearch, paginate, sortProjects } from "./list";
import type { ProjectFilters } from "./schemas";
import { crewCompleteness, firstEventDate, paymentState, type PaymentLite } from "./status";

const canSeeMoney = (role: string) => role === "owner" || role === "manager";

/**
 * Projects list for one tab. Crew get a query that never touches clients,
 * payments or project_private (RLS would hide them anyway).
 */
export async function listProjects(f: ProjectFilters) {
  const { studio, role } = await getCurrentStudio();
  const money = canSeeMoney(role);
  const supabase = await createClient();
  const statuses = TAB_STATUSES[f.tab];

  const base = "id, name, type, status, created_at, events(date, city, venue, event_crew(team_member_id))";
  const { data, error } = money
    ? await supabase
        .from("projects")
        .select(`${base}, client:clients(name, partner_name, phone, city), payments(name, amount, paid_amount, status, due_date)`)
        .eq("studio_id", studio.id)
        .in("status", statuses)
        .order("created_at", { ascending: false })
        .limit(PROJECTS_LOAD_LIMIT)
    : await supabase
        .from("projects")
        .select(base)
        .eq("studio_id", studio.id)
        .in("status", statuses)
        .order("created_at", { ascending: false })
        .limit(PROJECTS_LOAD_LIMIT);
  if (error) throw new Error(`listProjects failed: ${error.message}`);

  const today = todayIST();
  const rows = (data ?? []).map((p) => {
    const events = p.events ?? [];
    const slots = events.flatMap((e) => e.event_crew ?? []);
    const withMoney = p as typeof p & {
      client?: { name: string; partner_name: string | null; phone: string | null; city: string | null } | null;
      payments?: PaymentLite[];
    };
    return {
      id: p.id,
      name: p.name,
      type: p.type,
      status: p.status,
      created_at: p.created_at,
      first_event: firstEventDate(events.map((e, i) => ({ id: String(i), name: "", date: e.date }))),
      cities: [...new Set(events.flatMap((e) => [e.city, e.venue].filter((x): x is string => !!x)))],
      crew: crewCompleteness(slots),
      client: money ? (withMoney.client ?? null) : undefined,
      payment: money ? paymentState(withMoney.payments ?? [], today) : undefined,
    };
  });

  const found = sortProjects(rows.filter((r) => matchesSearch(r, f.q)), f.sort);
  return { ...paginate(found, f.page, PROJECTS_PAGE_SIZE), loaded: rows.length, money };
}
export type ProjectListRow = Awaited<ReturnType<typeof listProjects>>["rows"][number];

/** Does this studio have any projects at all? (first-run empty state vs "nothing in this tab") */
export async function hasAnyProjects(): Promise<boolean> {
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const { count } = await supabase.from("projects").select("id", { count: "exact", head: true }).eq("studio_id", studio.id);
  return (count ?? 0) > 0;
}

/**
 * One project for the project page (layout + tabs share it per request).
 * Money (total, payments, client) only for owner/manager.
 */
export const getProject = cache(async (id: string) => {
  const { studio, role } = await getCurrentStudio();
  const money = canSeeMoney(role);
  const supabase = await createClient();

  const { data: project } = await supabase
    .from("projects")
    .select(
      "id, name, type, status, created_at, quote_id, lead_id, is_demo, events(id, name, date, start_time, end_time, venue, city, notes, sort_order, event_crew(id, slot_label, team_member_id, call_time, crew_role:crew_roles(name), member:team_members(name)))",
    )
    .eq("studio_id", studio.id)
    .eq("id", id)
    .maybeSingle();
  if (!project) return null;

  let finance: {
    total: number;
    client: { id: string; name: string; partner_name: string | null; phone: string | null; email: string | null; city: string | null } | null;
    payments: PaymentLite[];
  } | null = null;
  if (money) {
    const [priv, client, payments] = await Promise.all([
      supabase.from("project_private").select("total_amount").eq("project_id", id).maybeSingle(),
      supabase
        .from("projects")
        .select("client:clients(id, name, partner_name, phone, email, city)")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("payments")
        .select("name, amount, paid_amount, status, due_date")
        .eq("studio_id", studio.id)
        .eq("project_id", id)
        .order("sort_order"),
    ]);
    finance = {
      total: Number(priv.data?.total_amount ?? 0),
      client: client.data?.client ?? null,
      payments: (payments.data ?? []).map((p) => ({ ...p, amount: Number(p.amount), paid_amount: Number(p.paid_amount) })),
    };
  }

  return { project, finance, role, studioName: studio.name, money };
});
export type ProjectData = NonNullable<Awaited<ReturnType<typeof getProject>>>;

/** Clients to pick from on New project (owner/manager). */
export async function listClients() {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("clients")
    .select("id, name, partner_name, phone")
    .eq("studio_id", studio.id)
    .order("created_at", { ascending: false })
    .limit(500);
  return data ?? [];
}
