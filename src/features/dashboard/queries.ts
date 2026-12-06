import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio } from "@/features/studio/queries";
import { addDays, heatmapGrid, monthlyTotals, monthsAgoStart, type MonthTotal } from "./stats";

/**
 * Everything the owner/manager dashboard shows. Read-only. Callers must be owner/manager:
 * crew never reach this (the page does not call it for crew, and RLS hides money from them anyway).
 */
export type DashboardData = {
  today: string;
  openEnquiries: number;
  activeProjects: number;
  upcomingEvents30: number;
  outstanding: number;
  receivedThisMonth: number;
  receivedPrevMonth: number;
  months: MonthTotal[];
  recentLeads: { id: string; name: string; partner_name: string | null; city: string | null; wedding_date: string | null; status: string; created_at: string }[];
  upcoming: { id: string; name: string; date: string; venue: string | null; city: string | null; project_id: string; project_name: string }[];
  overdue: { project_id: string; name: string; overdue: number; next_due_date: string | null }[];
  heatDates: string[];
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export async function loadDashboard(): Promise<DashboardData> {
  const { studio, role } = await getCurrentStudio();
  if (role === "crew") throw new Error("The dashboard money cards are for owners and managers.");
  const supabase = await createClient();
  const studioId = studio.id;
  const today = todayIST();
  const heat = heatmapGrid([], today);
  const in30 = addDays(today, 30);

  const [open, active, up30, recent, upcoming, heatEvents, finance, receipts] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", studioId).in("status", ["new", "contacted", "quoted"]),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("studio_id", studioId).eq("status", "active"),
    supabase
      .from("events")
      .select("id, projects!inner(status)", { count: "exact", head: true })
      .eq("studio_id", studioId)
      .eq("projects.status", "active")
      .gte("date", today)
      .lte("date", in30),
    supabase
      .from("leads")
      .select("id, name, partner_name, city, wedding_date, status, created_at")
      .eq("studio_id", studioId)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("events")
      .select("id, name, date, venue, city, projects!inner(id, name, status)")
      .eq("studio_id", studioId)
      .eq("projects.status", "active")
      .gte("date", today)
      .order("date", { ascending: true })
      .limit(6),
    supabase
      .from("events")
      .select("date, projects!inner(status)")
      .eq("studio_id", studioId)
      .in("projects.status", ["active", "completed"])
      .gte("date", heat.from)
      .lte("date", heat.to),
    supabase.from("v_project_finance").select("project_id, name, balance_due, overdue, next_due_date, status").eq("studio_id", studioId).eq("status", "active"),
    supabase
      .from("payment_receipts")
      .select("received_on, amount")
      .eq("studio_id", studioId)
      .is("voided_at", null)
      .gte("received_on", monthsAgoStart(today))
      .limit(5000),
  ]);

  for (const r of [open, active, up30, recent, upcoming, heatEvents, finance, receipts]) {
    if (r.error) throw new Error(r.error.message);
  }

  const months = monthlyTotals(receipts.data ?? [], today);
  const fin = finance.data ?? [];
  return {
    today,
    openEnquiries: open.count ?? 0,
    activeProjects: active.count ?? 0,
    upcomingEvents30: up30.count ?? 0,
    outstanding: fin.reduce((a, f) => a + Number(f.balance_due ?? 0), 0),
    receivedThisMonth: months.at(-1)?.total ?? 0,
    receivedPrevMonth: months.at(-2)?.total ?? 0,
    months,
    recentLeads: recent.data ?? [],
    upcoming: (upcoming.data ?? []).flatMap((e) => {
      const p = one(e.projects);
      return e.date && p ? [{ id: e.id, name: e.name, date: e.date, venue: e.venue, city: e.city, project_id: p.id, project_name: p.name }] : [];
    }),
    overdue: fin
      .filter((f) => Number(f.overdue ?? 0) > 0 && f.project_id)
      .sort((a, b) => Number(b.overdue) - Number(a.overdue))
      .slice(0, 6)
      .map((f) => ({ project_id: f.project_id!, name: f.name ?? "Project", overdue: Number(f.overdue), next_due_date: f.next_due_date })),
    heatDates: (heatEvents.data ?? []).flatMap((e) => (e.date ? [e.date] : [])),
  };
}

