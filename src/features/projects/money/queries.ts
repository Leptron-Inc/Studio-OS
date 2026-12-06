import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayIST } from "@/lib/dates";
import { upiLink } from "@/lib/upi";
import { paymentReminder } from "@/lib/whatsapp";
import { getCurrentStudio } from "@/features/studio/queries";
import { getProject } from "@/features/projects/queries";
import { payoutFlag, suggestPayouts, type PayoutFlag, type PayoutLite, type SlotLite } from "./payouts";
import { balanceOf, isOverdue, type PaymentStatus } from "./schedule";

export type ReceiptRow = {
  id: string;
  amount: number;
  received_on: string;
  method: string;
  reference: string | null;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
};

export type PaymentRowView = {
  id: string;
  name: string;
  amount: number;
  paid_amount: number;
  balance: number;
  status: PaymentStatus;
  due_date: string | null;
  overdue: boolean;
  receipts: ReceiptRow[];
  /** wa.me link with the balance and UPI link, or null (no phone / nothing owed). */
  reminderHref: string | null;
  reminderDisabledReason: string;
};

/** What v_project_finance says (the database does the sums). */
export type FinanceSummary = {
  total: number;
  received: number;
  balance_due: number;
  overdue: number;
  expenses: number;
  crew_payouts: number;
  paid_out: number;
  profit: number;
};

const n = (v: number | string | null | undefined) => Number(v ?? 0);

export const EMPTY_FINANCE: FinanceSummary = {
  total: 0, received: 0, balance_due: 0, overdue: 0, expenses: 0, crew_payouts: 0, paid_out: 0, profit: 0,
};

/** Finance numbers for the project: owner/manager only (the view returns nothing to anyone else). */
export async function getFinanceSummary(projectId: string): Promise<FinanceSummary> {
  const supabase = await createClient();
  const { data } = await supabase.from("v_project_finance").select("*").eq("project_id", projectId).maybeSingle();
  if (!data) return EMPTY_FINANCE;
  return {
    total: n(data.total_amount),
    received: n(data.received),
    balance_due: n(data.balance_due),
    overdue: n(data.overdue),
    expenses: n(data.expenses),
    crew_payouts: n(data.crew_payouts),
    paid_out: n(data.paid_out),
    profit: n(data.profit),
  };
}

/** The Payments tab: instalments with their receipts, WhatsApp reminders, and the finance card. */
export async function getPaymentsTab(projectId: string) {
  const data = await getProject(projectId);
  if (!data?.money || !data.finance) return null;
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();
  const today = todayIST();

  const [{ data: rows }, finance] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, name, amount, paid_amount, status, due_date, sort_order, payment_receipts(id, amount, received_on, method, reference, created_at, voided_at, void_reason)",
      )
      .eq("studio_id", studio.id)
      .eq("project_id", projectId)
      .order("sort_order")
      .order("created_at", { referencedTable: "payment_receipts", ascending: true }),
    getFinanceSummary(projectId),
  ]);

  const client = data.finance.client;
  const payments: PaymentRowView[] = (rows ?? []).map((p) => {
    const amount = n(p.amount);
    const paid = n(p.paid_amount);
    const balance = balanceOf(amount, paid);
    const open = p.status === "due" || p.status === "partially_paid";
    const upi = balance > 0 ? upiLink(studio, balance, `${data.project.name} ${p.name}`) : null;
    const href =
      open && balance > 0 && client
        ? paymentReminder(client, { name: p.name, balance, due_date: p.due_date }, upi, null)
        : null;
    return {
      id: p.id,
      name: p.name,
      amount,
      paid_amount: paid,
      balance,
      status: p.status,
      due_date: p.due_date,
      overdue: isOverdue(p.due_date, p.status, today),
      receipts: (p.payment_receipts ?? []).map((r) => ({ ...r, amount: n(r.amount) })),
      reminderHref: href,
      reminderDisabledReason: !client?.phone ? "No phone number for this client" : "Nothing to remind",
    };
  });

  return {
    projectId,
    projectName: data.project.name,
    total: data.finance.total,
    payments,
    finance,
    today,
    hasUpi: !!upiLink(studio, 1, "x"),
  };
}
export type PaymentsTabData = NonNullable<Awaited<ReturnType<typeof getPaymentsTab>>>;

// ---------- Expenses & payouts tab ----------
export type ExpenseRowView = { id: string; category: string; description: string | null; amount: number; spent_on: string };
export type PayoutRowView = {
  id: string;
  memberId: string | null;
  memberName: string;
  description: string | null;
  amount: number;
  status: "pending" | "paid";
  paid_at: string | null;
  flag: PayoutFlag | null;
  /** name of whoever holds the slot now, for the "reassigned" flag */
  nowMemberName: string | null;
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

export async function getExpensesTab(projectId: string) {
  const data = await getProject(projectId);
  if (!data?.money) return null;
  const { studio } = await getCurrentStudio();
  const supabase = await createClient();

  const [expenses, payouts, slotRows, members, finance] = await Promise.all([
    supabase
      .from("expenses")
      .select("id, category, description, amount, spent_on")
      .eq("studio_id", studio.id)
      .eq("project_id", projectId)
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("crew_payouts")
      .select("id, team_member_id, event_crew_id, amount, status, paid_at, description")
      .eq("studio_id", studio.id)
      .eq("project_id", projectId)
      .order("created_at"),
    supabase
      .from("event_crew")
      .select("id, slot_label, team_member_id, events!inner(project_id, name), event_crew_private(rate)")
      .eq("studio_id", studio.id)
      .eq("events.project_id", projectId),
    supabase.from("team_members").select("id, name").eq("studio_id", studio.id),
    getFinanceSummary(projectId),
  ]);

  const names = new Map((members.data ?? []).map((m) => [m.id, m.name]));
  const slots: SlotLite[] = (slotRows.data ?? []).map((s) => {
    const ev = one(s.events);
    const rate = one(s.event_crew_private)?.rate;
    return { id: s.id, team_member_id: s.team_member_id, rate: rate === undefined ? null : n(rate), label: `${s.slot_label}${ev ? ` - ${ev.name}` : ""}` };
  });
  const slotsById = new Map(slots.map((s) => [s.id, s]));

  const payoutRows: PayoutRowView[] = (payouts.data ?? []).map((p) => {
    const lite: PayoutLite = { id: p.id, team_member_id: p.team_member_id, event_crew_id: p.event_crew_id, amount: n(p.amount), status: p.status };
    const flag = payoutFlag(lite, slotsById);
    return {
      id: p.id,
      memberId: p.team_member_id,
      memberName: (p.team_member_id && names.get(p.team_member_id)) || "Unassigned",
      description: p.description,
      amount: lite.amount,
      status: p.status,
      paid_at: p.paid_at,
      flag,
      nowMemberName: flag?.kind === "reassigned" ? ((flag.nowMemberId && names.get(flag.nowMemberId)) || null) : null,
    };
  });
  const suggestions = suggestPayouts(slots, (payouts.data ?? []).map((p) => ({ id: p.id, team_member_id: p.team_member_id, event_crew_id: p.event_crew_id, amount: n(p.amount), status: p.status })))
    .map((s) => ({ ...s, memberName: names.get(s.team_member_id) ?? "Crew member" }));

  return {
    projectId,
    today: todayIST(),
    expenses: (expenses.data ?? []).map((e) => ({ ...e, amount: n(e.amount) })) as ExpenseRowView[],
    payouts: payoutRows,
    suggestions,
    finance,
  };
}
export type ExpensesTabData = NonNullable<Awaited<ReturnType<typeof getExpensesTab>>>;
