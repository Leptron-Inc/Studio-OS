import "server-only";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { getCurrentStudio } from "@/features/studio/queries";
import { rangeBounds, type FinanceRange, type RangeBounds } from "./ranges";
import { categoryTotals, ringSegments, type RingSegment } from "./ring";

export const PAGE_SIZE = 15;

export type ReceiptTx = {
  id: string;
  amount: number;
  received_on: string;
  method: string;
  reference: string | null;
  payment_name: string;
  project_id: string;
  project_name: string;
};

export type FinancesData = {
  bounds: RangeBounds;
  received: number;
  expenses: number;
  paidOut: number;
  net: number;
  balanceDue: number;
  overdue: number;
  ring: RingSegment[];
  receipts: ReceiptTx[];
  receiptCount: number;
  page: number;
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
const n = (v: number | string | null | undefined) => Number(v ?? 0);

/**
 * Finances page numbers. Read-only. Owner/manager only: crew get a 404 here (the nav hides it too,
 * and RLS returns them no money rows anyway).
 * Net is on a cash basis for the chosen period: received - expenses - crew payouts marked paid.
 * Balance due and overdue are "right now" figures for active projects (they do not depend on the period).
 */
export async function loadFinances(range: FinanceRange, page: number): Promise<FinancesData> {
  const { studio, role } = await getCurrentStudio();
  if (role === "crew") notFound();
  const supabase = await createClient();
  const sid = studio.id;
  const bounds = rangeBounds(range, todayIST());

  const receiptBase = () => {
    let q = supabase.from("payment_receipts").select("id, amount, received_on, method, reference, payments!inner(name, project_id, projects(name))", { count: "exact" }).eq("studio_id", sid).is("voided_at", null);
    if (bounds.from) q = q.gte("received_on", bounds.from);
    if (bounds.to) q = q.lte("received_on", bounds.to);
    return q;
  };
  let sums = supabase.from("payment_receipts").select("amount").eq("studio_id", sid).is("voided_at", null).limit(10000);
  let exp = supabase.from("expenses").select("category, amount").eq("studio_id", sid).limit(10000);
  let pay = supabase.from("crew_payouts").select("amount, paid_at").eq("studio_id", sid).eq("status", "paid").limit(10000);
  if (bounds.from) {
    sums = sums.gte("received_on", bounds.from);
    exp = exp.gte("spent_on", bounds.from);
    pay = pay.gte("paid_at", `${bounds.from}T00:00:00+05:30`);
  }
  if (bounds.to) {
    sums = sums.lte("received_on", bounds.to);
    exp = exp.lte("spent_on", bounds.to);
    pay = pay.lte("paid_at", `${bounds.to}T23:59:59+05:30`);
  }

  const from = (page - 1) * PAGE_SIZE;
  const [list, sumRes, expRes, payRes, fin] = await Promise.all([
    receiptBase().order("received_on", { ascending: false }).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1),
    sums,
    exp,
    pay,
    supabase.from("v_project_finance").select("balance_due, overdue").eq("studio_id", sid).eq("status", "active"),
  ]);
  for (const r of [list, sumRes, expRes, payRes, fin]) if (r.error) throw new Error(r.error.message);

  const received = (sumRes.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  const expenses = (expRes.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  const paidOut = (payRes.data ?? []).reduce((a, r) => a + n(r.amount), 0);
  return {
    bounds,
    received,
    expenses,
    paidOut,
    net: received - expenses - paidOut,
    balanceDue: (fin.data ?? []).reduce((a, r) => a + n(r.balance_due), 0),
    overdue: (fin.data ?? []).reduce((a, r) => a + n(r.overdue), 0),
    ring: ringSegments(categoryTotals((expRes.data ?? []).map((e) => ({ category: e.category, amount: e.amount })))),
    receipts: (list.data ?? []).flatMap((r) => {
      const p = one(r.payments);
      if (!p) return [];
      return [{ id: r.id, amount: n(r.amount), received_on: r.received_on, method: r.method, reference: r.reference, payment_name: p.name, project_id: p.project_id, project_name: one(p.projects)?.name ?? "Project" }];
    }),
    receiptCount: list.count ?? 0,
    page,
  };
}
