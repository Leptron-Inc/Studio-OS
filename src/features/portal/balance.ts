/**
 * Payment maths for the client portal. Pure and import-free, so it is unit-tested. The database
 * already keeps `paid_amount` equal to the sum of the instalment's non-voided receipts (voided
 * ones don't count) and drops waived instalments from get_portal, so this only adds things up.
 */
export type PortalPayment = {
  name: string;
  amount: number;
  paid_amount: number;
  due_date: string | null;
  status: "due" | "partially_paid" | "paid" | "waived";
  overdue: boolean;
};

const owed = (p: Pick<PortalPayment, "amount" | "paid_amount" | "status">) =>
  p.status === "waived" ? 0 : Math.max(0, p.amount - p.paid_amount);

/** What the client still has to pay across all instalments. */
export function remainingBalance(payments: readonly PortalPayment[]): number {
  return payments.reduce((sum, p) => sum + owed(p), 0);
}

/** What the client has paid so far (waived instalments never count). */
export function paidSoFar(payments: readonly PortalPayment[]): number {
  return payments.reduce((sum, p) => sum + (p.status === "waived" ? 0 : Math.min(p.paid_amount, p.amount)), 0);
}

/** The first instalment (in the studio's order) that still has something to pay, and how much of it. */
export function nextUnpaid(payments: readonly PortalPayment[]): { payment: PortalPayment; index: number; due: number } | null {
  const index = payments.findIndex((p) => owed(p) > 0);
  const payment = payments[index];
  return payment ? { payment, index, due: owed(payment) } : null;
}

/** 0-100 for the capsule bar. */
export function paidPercent(payments: readonly PortalPayment[]): number {
  const total = payments.reduce((sum, p) => sum + (p.status === "waived" ? 0 : p.amount), 0);
  if (total <= 0) return 0;
  return Math.min(100, Math.round((paidSoFar(payments) / total) * 100));
}
