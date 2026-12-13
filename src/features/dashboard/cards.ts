/** Pure helpers behind the dashboard cards. No imports, so `node --test` runs this file as it is. */

/** Won / created, last 30 days, as a whole percent. Null when nothing came in. */
export function conversionPercent(won: number, total: number): number | null {
  return total > 0 ? Math.round((won / total) * 100) : null;
}

/** The 30-day conversion as words: raw counts, so 1 enquiry never reads as "0%" or "100%". Nothing in the window says so plainly. */
export function conversionText(won: number, total: number): string {
  return total > 0 ? `${won} of ${total} won · 30 days` : "No enquiries yet";
}

export type CrewFill = { filled: number; total: number; flag: "clash" | "open" | null };

/** Crew assigned x/y for one event. Clash beats open: a double-booked person is the worse news. */
export function crewFill(slots: readonly { team_member_id: string | null }[], clash: boolean): CrewFill {
  const total = slots.length;
  const filled = slots.filter((s) => s.team_member_id !== null).length;
  return { filled, total, flag: clash ? "clash" : filled < total ? "open" : null };
}

export type DeliverableRow = { status: string; due_date: string | null };
export type PostCounts = { in_progress: number; review: number; overdue: number };

/** Same meaning as the Post-production page: overdue = not done and due before today. */
export function postProductionCounts(rows: readonly DeliverableRow[], today: string): PostCounts {
  return {
    in_progress: rows.filter((r) => r.status === "in_progress").length,
    review: rows.filter((r) => r.status === "review").length,
    overdue: rows.filter((r) => r.status !== "done" && r.due_date !== null && r.due_date < today).length,
  };
}

export type Instalment = { amount: number | string; paid_amount: number | string; due_date: string | null };
const bal = (p: Instalment) => Number(p.amount) - Number(p.paid_amount);

/** Unpaid part of instalments that fell due before today. */
export function overdueTotal(rows: readonly Instalment[], today: string): number {
  return rows.filter((p) => p.due_date !== null && p.due_date < today).reduce((a, p) => a + bal(p), 0);
}

/** Instalments falling due from today up to and including `to`. */
export function dueSoon(rows: readonly Instalment[], today: string, to: string): { count: number; total: number } {
  const hit = rows.filter((p) => p.due_date !== null && p.due_date >= today && p.due_date <= to);
  return { count: hit.length, total: hit.reduce((a, p) => a + bal(p), 0) };
}
