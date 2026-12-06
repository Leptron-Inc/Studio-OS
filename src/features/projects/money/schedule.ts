/**
 * Money rules for the payment schedule and receipts. Pure (no I/O), so they are unit
 * tested and shared by the forms AND the Server Actions (the server re-validates; the
 * database RPCs check once more). Whole rupees only. Dates are "YYYY-MM-DD" strings;
 * "today" is always the IST date.
 */
import { formatMoney } from "../../../lib/money.ts";

export type PaymentStatus = "due" | "partially_paid" | "paid" | "waived";
export const MAX_INSTALMENTS = 20;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isRupees = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n);

/** The one sum used everywhere. Throws on fractions, NaN or unsafe totals. */
export function sumRupees(values: readonly number[]): number {
  let total = 0;
  for (const v of values) {
    if (!isRupees(v)) throw new RangeError(`Not whole rupees: ${v}`);
    total += v;
  }
  if (!Number.isSafeInteger(total)) throw new RangeError("Total is too large");
  return total;
}

/** Project amount minus the schedule: positive = schedule is short, negative = over. */
export const scheduleDifference = (total: number, amounts: readonly number[]) => total - sumRupees(amounts);

/** What is still unpaid on an instalment. */
export const balanceOf = (amount: number, paid: number) => Math.max(0, amount - paid);

/** Unpaid and due before today (IST). Due today is not overdue. */
export function isOverdue(dueDate: string | null, status: PaymentStatus, today: string): boolean {
  return (status === "due" || status === "partially_paid") && dueDate !== null && dueDate < today;
}

/** Mirror of the database trigger: status follows the money; waived is left alone. */
export function statusFor(amount: number, paid: number, current: PaymentStatus): PaymentStatus {
  if (current === "waived") return "waived";
  if (paid >= amount) return "paid";
  return paid > 0 ? "partially_paid" : "due";
}

export type ScheduleRow = { name: string; amount: number; paid?: number };
export type ScheduleCheck = { ok: true } | { ok: false; error: string };

export function validateSchedule(total: number, rows: readonly ScheduleRow[]): ScheduleCheck {
  if (rows.length < 1) return { ok: false, error: "Add at least one instalment" };
  if (rows.length > MAX_INSTALMENTS) return { ok: false, error: `At most ${MAX_INSTALMENTS} instalments` };
  for (const r of rows) {
    const name = r.name.trim();
    if (name.length < 1) return { ok: false, error: "Name every instalment" };
    if (name.length > 60) return { ok: false, error: "Instalment names can be 60 characters at most" };
    if (!isRupees(r.amount)) return { ok: false, error: "Enter every amount in whole rupees" };
    if (r.amount < 1) return { ok: false, error: `"${name}" must be above ₹0` };
    if (r.paid !== undefined && r.amount < r.paid) {
      return { ok: false, error: `"${name}" has ${formatMoney(r.paid)} received, so it can't be less than that` };
    }
  }
  const diff = scheduleDifference(total, rows.map((r) => r.amount));
  if (diff > 0) return { ok: false, error: `${formatMoney(diff)} short of the project amount ${formatMoney(total)}` };
  if (diff < 0) return { ok: false, error: `${formatMoney(-diff)} over the project amount ${formatMoney(total)}` };
  return { ok: true };
}

export type ReceiptCheck = { ok: true } | { ok: false; field: "amount" | "received_on"; error: string };

export function validateReceipt(input: { amount: number; balance: number; receivedOn: string; today: string }): ReceiptCheck {
  const { amount, balance, receivedOn, today } = input;
  if (!isRupees(amount) || amount < 1) return { ok: false, field: "amount", error: "Enter a whole-rupee amount above ₹0" };
  if (amount > balance) return { ok: false, field: "amount", error: `Only ${formatMoney(balance)} is left on this instalment` };
  if (!ISO_DATE.test(receivedOn)) return { ok: false, field: "received_on", error: "Pick the date you received it" };
  if (receivedOn > today) return { ok: false, field: "received_on", error: "The date can't be in the future" };
  return { ok: true };
}

/** A starting schedule for a project that has none: half now, half later. */
export function defaultSchedule(total: number): { name: string; amount: number }[] {
  if (!isRupees(total) || total < 1) return [];
  if (total < 2) return [{ name: "Full payment", amount: total }];
  const advance = Math.round(total / 2);
  return [
    { name: "Advance", amount: advance },
    { name: "Balance", amount: total - advance },
  ];
}
