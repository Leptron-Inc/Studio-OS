/**
 * Derived project facts for badges and the overview. Pure (no I/O) so they are
 * unit tested. Dates are "YYYY-MM-DD" strings compared against today in IST.
 */

export type PaymentLite = {
  name: string;
  amount: number;
  paid_amount: number;
  status: "due" | "partially_paid" | "paid" | "waived";
  due_date: string | null;
};
export type EventLite = { id: string; name: string; date: string | null; start_time?: string | null; venue?: string | null; city?: string | null };
export type SlotLite = { team_member_id: string | null };

/** "paid" when nothing is left to collect, "overdue" if anything unpaid is past due, else "due". null = no schedule. */
export function paymentState(payments: PaymentLite[], today: string): "paid" | "due" | "overdue" | null {
  if (payments.length === 0) return null;
  const open = payments.filter((p) => p.status === "due" || p.status === "partially_paid");
  if (open.length === 0) return "paid";
  return open.some((p) => p.due_date !== null && p.due_date < today) ? "overdue" : "due";
}

/** The earliest unpaid instalment and what is still owed on it. */
export function nextPayment(payments: PaymentLite[], today: string) {
  const open = payments
    .filter((p) => p.status === "due" || p.status === "partially_paid")
    .sort((a, b) => (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"));
  const p = open[0];
  if (!p) return null;
  return {
    name: p.name,
    owed: Math.max(0, Number(p.amount) - Number(p.paid_amount)),
    due_date: p.due_date,
    overdue: p.due_date !== null && p.due_date < today,
  };
}

/** Crew slots filled, e.g. 3 of 5. */
export function crewCompleteness(slots: SlotLite[]) {
  return { assigned: slots.filter((s) => s.team_member_id !== null).length, total: slots.length };
}

/** First dated event (for the list column and sort). */
export function firstEventDate(events: EventLite[]): string | null {
  return events.reduce<string | null>((min, e) => (e.date && (!min || e.date < min) ? e.date : min), null);
}

/** Next event on or after today (IST); events without a date don't count. */
export function nextEvent<E extends EventLite>(events: E[], today: string): E | null {
  return (
    events
      .filter((e) => e.date !== null && e.date >= today)
      .sort((a, b) => a.date!.localeCompare(b.date!) || (a.start_time ?? "").localeCompare(b.start_time ?? ""))[0] ?? null
  );
}

/** Events in running order: dated first by date and time, undated at the end in their saved order. */
export function sortEvents<E extends EventLite & { sort_order: number }>(events: E[]): E[] {
  return [...events].sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date) || (a.start_time ?? "").localeCompare(b.start_time ?? "") || a.sort_order - b.sort_order;
    if (a.date) return -1;
    if (b.date) return 1;
    return a.sort_order - b.sort_order;
  });
}
