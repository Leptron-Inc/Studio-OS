import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio } from "@/features/studio/queries";
import { getDemoState } from "@/features/demo/queries";
import { dashboardExcludesDemo, notDemoProjectOr, type DemoState } from "@/features/demo/rule";
import { upiLink } from "@/lib/upi";
import { portalUrl } from "@/lib/urls";
import { paymentReminder } from "@/lib/whatsapp";
import { conversionPercent, crewFill, dueSoon, overdueTotal, postProductionCounts, type CrewFill, type PostCounts } from "./cards";
import { nextDelivery } from "./pulse";
import { addDays, heatmapGrid, monthlyTotals, monthsAgoStart, startOfWeek, type MonthTotal } from "./stats";

/**
 * Everything the owner/manager dashboard shows. Read-only. Callers must be owner/manager:
 * crew never reach this (the page does not call it for crew, and RLS hides money from them anyway).
 *
 * Demo rows: counted only while the studio has no real lead and no real project (see features/demo/rule.ts).
 * Once anything real exists they are left out of every number below.
 */
export type DashboardLead = { id: string; name: string; partner_name: string | null; city: string | null; wedding_date: string | null; status: string; created_at: string };
export type WeekEvent = { id: string; name: string; date: string; start_time: string | null; venue: string | null; project_id: string; project_name: string; crew: CrewFill; crew_member_ids: string[] };
export type OverdueItem = { payment_id: string; project_id: string; project_name: string; instalment: string; balance: number; due_date: string; whatsapp: string | null };

export type DashboardData =
  | { kind: "empty"; demo: DemoState }
  | {
      kind: "data";
      today: string;
      demo: DemoState;
      enquiries: { newThisWeek: number; followUpsDue: number; conversion: number | null; won30: number; created30: number; recent: DashboardLead[] };
      week: WeekEvent[];
      payments: { overdueTotal: number; overdueCount: number; top: OverdueItem[]; dueSoon: { count: number; total: number } };
      post: PostCounts;
      requests: { pending: number };
      month: { received: number; receivedPrev: number; balanceDue: number; profit: number };
      months: MonthTotal[];
      heatDates: string[];
      /** Studio Pulse: the soonest not-done deliverable due from today on (from the post-production rows already loaded) */
      nextDelivery: { name: string; project: string; due_date: string } | null;
    };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
const n = (v: number | string | null | undefined) => Number(v ?? 0);

export async function loadDashboard(): Promise<DashboardData> {
  const { studio, role } = await getCurrentStudio();
  if (role === "crew") throw new Error("The dashboard money cards are for owners and managers.");
  const supabase = await createClient();
  const sid = studio.id;
  const today = todayIST();

  const demo = await getDemoState(supabase, sid);
  const excl = dashboardExcludesDemo(demo);
  const demoId = demo.demoProjectId;
  const notDemo = notDemoProjectOr(excl ? demoId : null);

  // a brand-new studio (no lead or project at all, demo included) gets the empty state
  const [anyLead, anyProject] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", sid),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("studio_id", sid),
  ]);
  if (anyLead.error || anyProject.error) throw new Error((anyLead.error ?? anyProject.error)!.message);
  if ((anyLead.count ?? 0) === 0 && (anyProject.count ?? 0) === 0) return { kind: "empty", demo };

  const weekStart = `${startOfWeek(today)}T00:00:00+05:30`;
  const since30 = `${addDays(today, -30)}T00:00:00+05:30`;
  const monthStart = `${today.slice(0, 7)}-01`;
  const heat = heatmapGrid([], today);
  const weekEnd = addDays(today, 6);
  const openStatuses = ["new", "contacted", "quoted"] as const;

  let newWeek = supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", sid).gte("created_at", weekStart);
  let followUps = supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", sid).in("status", openStatuses).not("follow_up_on", "is", null).lte("follow_up_on", today);
  let created30 = supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", sid).gte("created_at", since30);
  let won30 = supabase.from("leads").select("id", { count: "exact", head: true }).eq("studio_id", sid).eq("status", "won").gte("created_at", since30);
  let recent = supabase.from("leads").select("id, name, partner_name, city, wedding_date, status, created_at").eq("studio_id", sid).order("created_at", { ascending: false }).limit(4);
  let weekEvents = supabase
    .from("events")
    .select("id, name, date, start_time, venue, projects!inner(id, name, status), event_crew(team_member_id)")
    .eq("studio_id", sid).eq("projects.status", "active").gte("date", today).lte("date", weekEnd)
    .order("date", { ascending: true }).order("start_time", { ascending: true }).limit(20);
  let overdueRows = supabase
    .from("payments")
    .select("id, name, amount, paid_amount, due_date, project_id, projects!inner(id, name, status, clients(name, phone), project_private(portal_token, portal_enabled))")
    .eq("studio_id", sid).in("status", ["due", "partially_paid"]).eq("projects.status", "active").lt("due_date", today)
    .order("due_date", { ascending: true }).limit(500);
  let soonRows = supabase
    .from("payments")
    .select("amount, paid_amount, due_date, projects!inner(status)")
    .eq("studio_id", sid).in("status", ["due", "partially_paid"]).eq("projects.status", "active").gte("due_date", today).lte("due_date", addDays(today, 7)).limit(500);
  let postRows = supabase.from("deliverables").select("name, status, due_date, projects!inner(name, status)").eq("studio_id", sid).eq("projects.status", "active").limit(5000);
  let reqCount = supabase.from("client_requests").select("id, projects!inner(id)", { count: "exact", head: true }).eq("studio_id", sid).eq("status", "pending");
  let finance = supabase.from("v_project_finance").select("balance_due").eq("studio_id", sid).eq("status", "active");
  let receipts = supabase.from("payment_receipts").select("received_on, amount, payments!inner(project_id)").eq("studio_id", sid).is("voided_at", null).gte("received_on", monthsAgoStart(today)).limit(5000);
  let expenses = supabase.from("expenses").select("amount").eq("studio_id", sid).gte("spent_on", monthStart).lte("spent_on", today).limit(5000);
  let payouts = supabase.from("crew_payouts").select("amount").eq("studio_id", sid).eq("status", "paid").gte("paid_at", `${monthStart}T00:00:00+05:30`).limit(5000);
  let heatEvents = supabase.from("events").select("date, projects!inner(status)").eq("studio_id", sid).in("projects.status", ["active", "completed"]).gte("date", heat.from).lte("date", heat.to);

  if (excl) {
    newWeek = newWeek.eq("is_demo", false);
    followUps = followUps.eq("is_demo", false);
    created30 = created30.eq("is_demo", false);
    won30 = won30.eq("is_demo", false);
    recent = recent.eq("is_demo", false);
    finance = finance.eq("is_demo", false);
    weekEvents = weekEvents.eq("projects.is_demo", false);
    overdueRows = overdueRows.eq("projects.is_demo", false);
    soonRows = soonRows.eq("projects.is_demo", false);
    postRows = postRows.eq("projects.is_demo", false);
    reqCount = reqCount.eq("projects.is_demo", false);
    heatEvents = heatEvents.eq("projects.is_demo", false);
    if (demoId) receipts = receipts.neq("payments.project_id", demoId);
  }
  if (notDemo) {
    expenses = expenses.or(notDemo);
    payouts = payouts.or(notDemo);
  }

  const [nw, fu, c30, w30, rec, we, od, soon, post, req, fin, rcp, exp, pay, heatRes] = await Promise.all([
    newWeek, followUps, created30, won30, recent, weekEvents, overdueRows, soonRows, postRows, reqCount, finance, receipts, expenses, payouts, heatEvents,
  ]);
  for (const r of [nw, fu, c30, w30, rec, we, od, soon, post, req, fin, rcp, exp, pay, heatRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  // crew clashes for this week's events
  const weekIds = (we.data ?? []).map((e) => e.id);
  const clashIds = new Set<string>();
  if (weekIds.length > 0) {
    const { data: clashes, error } = await supabase.from("v_crew_clashes").select("event_id").eq("studio_id", sid).in("event_id", weekIds);
    if (error) throw new Error(error.message);
    for (const c of clashes ?? []) if (c.event_id) clashIds.add(c.event_id);
  }

  const months = monthlyTotals(rcp.data ?? [], today);
  const received = months.at(-1)?.total ?? 0;
  const monthOut = (exp.data ?? []).reduce((a, r) => a + n(r.amount), 0) + (pay.data ?? []).reduce((a, r) => a + n(r.amount), 0);

  const overdueAll = (od.data ?? []).map((p) => ({ amount: p.amount, paid_amount: p.paid_amount, due_date: p.due_date }));
  const top: OverdueItem[] = (od.data ?? []).slice(0, 5).flatMap((p) => {
    const pr = one(p.projects);
    if (!pr || !p.due_date) return [];
    const client = one(pr.clients);
    const pp = one(pr.project_private);
    const balance = n(p.amount) - n(p.paid_amount);
    const upi = upiLink(studio, balance, `${pr.name} ${p.name}`);
    const portal = pp?.portal_enabled ? portalUrl(pp.portal_token) : null;
    return [{
      payment_id: p.id, project_id: pr.id, project_name: pr.name, instalment: p.name, balance, due_date: p.due_date,
      whatsapp: client ? paymentReminder({ name: client.name, phone: client.phone }, { name: p.name, balance, due_date: p.due_date }, upi, portal) : null,
    }];
  });

  return {
    kind: "data",
    today,
    demo,
    enquiries: { newThisWeek: nw.count ?? 0, followUpsDue: fu.count ?? 0, conversion: conversionPercent(w30.count ?? 0, c30.count ?? 0), won30: w30.count ?? 0, created30: c30.count ?? 0, recent: rec.data ?? [] },
    week: (we.data ?? []).flatMap((e) => {
      const pr = one(e.projects);
      return e.date && pr ? [{ id: e.id, name: e.name, date: e.date, start_time: e.start_time, venue: e.venue, project_id: pr.id, project_name: pr.name, crew: crewFill(e.event_crew ?? [], clashIds.has(e.id)), crew_member_ids: (e.event_crew ?? []).flatMap((c) => (c.team_member_id ? [c.team_member_id] : [])) }] : [];
    }),
    payments: { overdueTotal: overdueTotal(overdueAll, today), overdueCount: overdueAll.length, top, dueSoon: dueSoon((soon.data ?? []), today, addDays(today, 7)) },
    post: postProductionCounts(post.data ?? [], today),
    requests: { pending: req.count ?? 0 },
    month: { received, receivedPrev: months.at(-2)?.total ?? 0, balanceDue: (fin.data ?? []).reduce((a, r) => a + n(r.balance_due), 0), profit: received - monthOut },
    months,
    heatDates: (heatRes.data ?? []).flatMap((e) => (e.date ? [e.date] : [])),
    nextDelivery: nextDelivery(post.data ?? [], today),
  };
}
