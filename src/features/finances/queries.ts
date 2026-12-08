import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio } from "@/features/studio/queries";
import { getDemoProjectId } from "@/features/demo/queries";
import { notDemoProjectOr } from "@/features/demo/rule";
import { rangeBounds, type CustomRange, type FinanceRange, type RangeBounds } from "./ranges";
import { categoryTotals, ringSegments, type RingSegment } from "./ring";
import { mergeTxPage, type Tx } from "./transactions";
import type { ExpenseCsvRow, ProjectCsvRow } from "./csv";

export const PAGE_SIZE = 15;
/** Most rows one CSV export or one tab query reads. The export says so when it hits this. */
export const EXPORT_LIMIT = 10_000;

export type FinanceFilter = { range: FinanceRange; custom: CustomRange | null };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
const n = (v: number | string | null | undefined) => Number(v ?? 0);

/** Owner/manager only (crew: 404; the proxy already stops them earlier, RLS returns them no money rows anyway). */
async function context(filter: FinanceFilter) {
  const { studio, role } = await getCurrentStudio();
  if (role === "crew") notFound();
  const supabase = await createClient();
  // Demo-wedding money never reaches Finances, the CSV exports or the receipts list (features/demo/rule.ts)
  const demoId = await getDemoProjectId(supabase, studio.id);
  return { supabase, sid: studio.id, demoId, bounds: rangeBounds(filter.range, todayIST(), filter.custom) };
}
type Ctx = Awaited<ReturnType<typeof context>>;

/** Range filters for the three money-out/in sources. Payout times are compared in IST. */
function withBounds<Q extends { gte: (c: string, v: string) => Q; lte: (c: string, v: string) => Q }>(q: Q, col: string, b: RangeBounds, ts = false): Q {
  let r = q;
  if (b.from) r = r.gte(col, ts ? `${b.from}T00:00:00+05:30` : b.from);
  if (b.to) r = r.lte(col, ts ? `${b.to}T23:59:59.999+05:30` : b.to);
  return r;
}

/** Leave the demo project's expenses and payouts out. Company expenses (no project) stay. */
function notDemoProject<Q extends { or: (filters: string) => Q }>(q: Q, demoId: string | null): Q {
  const f = notDemoProjectOr(demoId);
  return f ? q.or(f) : q;
}
/** Same for receipts, which reach their project through the instalment (needs the `payments!inner` join). */
function notDemoReceipts<Q extends { neq: (column: string, value: string) => Q }>(q: Q, demoId: string | null): Q {
  return demoId ? q.neq("payments.project_id", demoId) : q;
}

// ---------- summary cards (every tab) ----------

export type FinanceSummary = {
  bounds: RangeBounds;
  received: number;
  expenses: number;
  companyExpenses: number;
  paidOut: number;
  net: number;
  balanceDue: number;
  overdue: number;
  ring: RingSegment[];
};

/**
 * Net is on a cash basis for the chosen period: received - expenses (project and company) - crew
 * payouts marked paid. Balance due and overdue are "right now" figures for active projects.
 */
export async function loadSummary(filter: FinanceFilter): Promise<FinanceSummary> {
  const { supabase, sid, demoId, bounds } = await context(filter);
  const [rec, exp, pay, fin] = await Promise.all([
    notDemoReceipts(withBounds(supabase.from("payment_receipts").select("amount, payments!inner(project_id)").eq("studio_id", sid).is("voided_at", null).limit(EXPORT_LIMIT), "received_on", bounds), demoId),
    notDemoProject(withBounds(supabase.from("expenses").select("category, amount, project_id").eq("studio_id", sid).limit(EXPORT_LIMIT), "spent_on", bounds), demoId),
    notDemoProject(withBounds(supabase.from("crew_payouts").select("amount").eq("studio_id", sid).eq("status", "paid").limit(EXPORT_LIMIT), "paid_at", bounds, true), demoId),
    supabase.from("v_project_finance").select("balance_due, overdue").eq("studio_id", sid).eq("status", "active").eq("is_demo", false),
  ]);
  for (const r of [rec, exp, pay, fin]) if (r.error) throw new Error(r.error.message);
  const received = (rec.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  const expenses = (exp.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  const companyExpenses = (exp.data ?? []).filter((e) => e.project_id === null).reduce((a, r) => a + n(r.amount), 0);
  const paidOut = (pay.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  return {
    bounds, received, expenses, companyExpenses, paidOut,
    net: received - expenses - paidOut,
    balanceDue: (fin.data ?? []).reduce((a, r) => a + n(r.balance_due), 0),
    overdue: (fin.data ?? []).reduce((a, r) => a + n(r.overdue), 0),
    ring: ringSegments(categoryTotals((exp.data ?? []).map((e) => ({ category: e.category, amount: e.amount })))),
  };
}

// ---------- tab 1: by project ----------

export type ScheduleLine = { name: string; amount: number; paid: number; due_date: string | null; status: string };
export type ProjectFinanceRow = ProjectCsvRow & { project_id: string; schedule: ScheduleLine[] };

async function byProjectRows(c: Ctx, withSchedule: boolean): Promise<{ rows: ProjectFinanceRow[]; truncated: boolean }> {
  const { supabase, sid, demoId, bounds } = c;
  const [rec, exp, pay, fin] = await Promise.all([
    notDemoReceipts(withBounds(supabase.from("payment_receipts").select("amount, payments!inner(project_id)").eq("studio_id", sid).is("voided_at", null).limit(EXPORT_LIMIT), "received_on", bounds), demoId),
    notDemoProject(withBounds(supabase.from("expenses").select("amount, project_id").eq("studio_id", sid).not("project_id", "is", null).limit(EXPORT_LIMIT), "spent_on", bounds), demoId),
    notDemoProject(withBounds(supabase.from("crew_payouts").select("amount, project_id").eq("studio_id", sid).eq("status", "paid").limit(EXPORT_LIMIT), "paid_at", bounds, true), demoId),
    supabase.from("v_project_finance").select("project_id, name, total_amount, balance_due, overdue").eq("studio_id", sid).eq("is_demo", false).limit(EXPORT_LIMIT),
  ]);
  for (const r of [rec, exp, pay, fin]) if (r.error) throw new Error(r.error.message);
  const sum = (m: Map<string, number>, id: string | null | undefined, v: number) => id && m.set(id, (m.get(id) ?? 0) + v);
  const received = new Map<string, number>();
  const expenses = new Map<string, number>();
  const payouts = new Map<string, number>();
  for (const r of rec.data ?? []) sum(received, one(r.payments)?.project_id, n(r.amount));
  for (const r of exp.data ?? []) sum(expenses, r.project_id, n(r.amount));
  for (const r of pay.data ?? []) sum(payouts, r.project_id, n(r.amount));

  const all = bounds.from === null && bounds.to === null;
  const picked = (fin.data ?? []).filter((p) => p.project_id && (all || received.has(p.project_id) || expenses.has(p.project_id) || payouts.has(p.project_id)));
  const ids = picked.flatMap((p) => (p.project_id ? [p.project_id] : []));
  const clients = new Map<string, string>();
  const schedules = new Map<string, ScheduleLine[]>();
  if (ids.length > 0) {
    const [pr, sc] = await Promise.all([
      supabase.from("projects").select("id, clients(name)").eq("studio_id", sid).in("id", ids),
      withSchedule
        ? supabase.from("payments").select("project_id, name, amount, paid_amount, due_date, status, sort_order").eq("studio_id", sid).in("project_id", ids).order("sort_order")
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (pr.error) throw new Error(pr.error.message);
    if (sc.error) throw new Error(sc.error.message);
    for (const p of pr.data ?? []) clients.set(p.id, one(p.clients)?.name ?? "");
    for (const s of sc.data ?? []) {
      const list = schedules.get(s.project_id) ?? [];
      list.push({ name: s.name, amount: n(s.amount), paid: n(s.paid_amount), due_date: s.due_date, status: s.status });
      schedules.set(s.project_id, list);
    }
  }
  const rows = picked.map((p) => {
    const id = p.project_id as string;
    const r = received.get(id) ?? 0, e = expenses.get(id) ?? 0, o = payouts.get(id) ?? 0;
    return {
      project_id: id, project: p.name ?? "Project", client: clients.get(id) ?? "", contract: n(p.total_amount), received: r,
      balance_due: n(p.balance_due), overdue: n(p.overdue), expenses: e, payouts: o, profit: r - e - o, schedule: schedules.get(id) ?? [],
    };
  }).sort((a, b) => b.received + b.expenses - (a.received + a.expenses) || a.project.localeCompare(b.project));
  return { rows, truncated: (fin.data ?? []).length >= EXPORT_LIMIT };
}

export async function loadByProject(filter: FinanceFilter): Promise<ProjectFinanceRow[]> {
  return (await byProjectRows(await context(filter), true)).rows;
}

// ---------- tab 2: company expenses ----------

export type CompanyExpense = ExpenseCsvRow & { id: string };

export async function loadCompanyExpenses(filter: FinanceFilter, page: number): Promise<{ rows: CompanyExpense[]; count: number; total: number }> {
  const { supabase, sid, bounds } = await context(filter);
  const from = (page - 1) * PAGE_SIZE;
  const base = () => withBounds(supabase.from("expenses").select("id, category, description, amount, spent_on", { count: "exact" }).eq("studio_id", sid).is("project_id", null), "spent_on", bounds);
  const [list, sums] = await Promise.all([
    base().order("spent_on", { ascending: false }).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1),
    withBounds(supabase.from("expenses").select("amount").eq("studio_id", sid).is("project_id", null).limit(EXPORT_LIMIT), "spent_on", bounds),
  ]);
  if (list.error) throw new Error(list.error.message);
  if (sums.error) throw new Error(sums.error.message);
  return {
    rows: (list.data ?? []).map((e) => ({ id: e.id, date: e.spent_on, category: e.category, description: e.description, amount: n(e.amount) })),
    count: list.count ?? 0,
    total: (sums.data ?? []).reduce((a, r) => a + n(r.amount), 0),
  };
}

// ---------- tab 3: all transactions ----------

type TxSources = { received: Tx[]; expense: Tx[]; payout: Tx[]; counts: [number, number, number] };

async function txSources(c: Ctx, limit: number): Promise<TxSources> {
  const { supabase, sid, demoId, bounds } = c;
  const [rec, exp, pay] = await Promise.all([
    notDemoReceipts(withBounds(supabase.from("payment_receipts").select("id, amount, received_on, method, reference, created_at, payments!inner(name, project_id, projects(name))", { count: "exact" }).eq("studio_id", sid).is("voided_at", null), "received_on", bounds), demoId)
      .order("received_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit),
    notDemoProject(withBounds(supabase.from("expenses").select("id, amount, spent_on, category, description, project_id, created_at, projects(name)", { count: "exact" }).eq("studio_id", sid), "spent_on", bounds), demoId)
      .order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(limit),
    notDemoProject(withBounds(supabase.from("crew_payouts").select("id, amount, paid_at, description, project_id, projects(name), team_members(name)", { count: "exact" }).eq("studio_id", sid).eq("status", "paid"), "paid_at", bounds, true), demoId)
      .order("paid_at", { ascending: false }).limit(limit),
  ]);
  for (const r of [rec, exp, pay]) if (r.error) throw new Error(r.error.message);
  return {
    received: (rec.data ?? []).flatMap((r): Tx[] => {
      const p = one(r.payments);
      if (!p) return [];
      return [{ id: r.id, type: "received", date: r.received_on, sortKey: r.created_at, amount: n(r.amount), project_id: p.project_id, project_name: one(p.projects)?.name ?? "Project", description: p.name, method: r.method, reference: r.reference }];
    }),
    expense: (exp.data ?? []).map((r): Tx => ({ id: r.id, type: "expense", date: r.spent_on, sortKey: r.created_at, amount: n(r.amount), project_id: r.project_id, project_name: one(r.projects)?.name ?? null, description: [r.category, r.description].filter(Boolean).join(": "), method: null, reference: null })),
    payout: (pay.data ?? []).map((r): Tx => {
      const at = r.paid_at ?? "";
      return { id: r.id, type: "payout", date: istDate(at), sortKey: at, amount: n(r.amount), project_id: r.project_id, project_name: one(r.projects)?.name ?? null, description: [one(r.team_members)?.name, r.description].filter(Boolean).join(": ") || "Crew payout", method: null, reference: null };
    }),
    counts: [rec.count ?? 0, exp.count ?? 0, pay.count ?? 0],
  };
}

/** The IST calendar date of a timestamp. */
function istDate(ts: string): string {
  if (!ts) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ts));
}

export async function loadTransactions(filter: FinanceFilter, page: number): Promise<{ rows: Tx[]; count: number }> {
  const s = await txSources(await context(filter), page * PAGE_SIZE);
  return { rows: mergeTxPage([s.received, s.expense, s.payout], page, PAGE_SIZE), count: s.counts[0] + s.counts[1] + s.counts[2] };
}

// ---------- CSV export (all rows, up to EXPORT_LIMIT) ----------

export type ExportTab = "projects" | "company" | "transactions";
export async function loadExport(tab: ExportTab, filter: FinanceFilter) {
  const c = await context(filter);
  if (tab === "projects") {
    const { rows, truncated } = await byProjectRows(c, false);
    return { tab, rows, truncated } as const;
  }
  if (tab === "company") {
    const { supabase, sid, bounds } = c;
    const r = await withBounds(supabase.from("expenses").select("category, description, amount, spent_on").eq("studio_id", sid).is("project_id", null), "spent_on", bounds)
      .order("spent_on", { ascending: false }).limit(EXPORT_LIMIT);
    if (r.error) throw new Error(r.error.message);
    const rows: ExpenseCsvRow[] = (r.data ?? []).map((e) => ({ date: e.spent_on, category: e.category, description: e.description, amount: n(e.amount) }));
    return { tab, rows, truncated: rows.length >= EXPORT_LIMIT } as const;
  }
  const s = await txSources(c, EXPORT_LIMIT);
  const rows = mergeTxPage([s.received, s.expense, s.payout], 1, EXPORT_LIMIT);
  return { tab, rows, truncated: s.counts.some((x) => x > EXPORT_LIMIT) } as const;
}
