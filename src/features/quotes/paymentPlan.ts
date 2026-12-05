/**
 * Payment plan preview from the studio's split. Mirrors _convert_quote() in the
 * database so the preview matches the payments created on acceptance:
 * each instalment = round-half-up(total x % / 100); the last one takes the rest.
 * Dates are YYYY-MM-DD (event dates have no time zone). No imports (node --test).
 */
import { percentOf } from "./totals.ts";

export type DueAnchor = "on_booking" | "before_first_event" | "after_last_event";
export type SplitItem = { name: string; percent: number; anchor: DueAnchor; offset_days: number };
export type PlannedPayment = {
  name: string;
  percent: number;
  amount: number;
  anchor: DueAnchor;
  offsetDays: number;
  /** null when it depends on event dates that aren't set yet. */
  dueDate: string | null;
};

/** "2026-12-30" + 7 -> "2027-01-06" (calendar arithmetic, no time zone). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function paymentPlan(
  total: number,
  split: SplitItem[],
  eventDates: (string | null | undefined)[],
  bookingDate: string,
): PlannedPayment[] {
  const dates = eventDates.filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const first = dates[0] ?? null;
  const last = dates[dates.length - 1] ?? null;

  let running = 0;
  return split.map((s, i) => {
    let amount: number;
    if (i === split.length - 1) {
      amount = total - running;
    } else {
      amount = percentOf(total, Math.round(s.percent * 100));
      running += amount;
    }
    const offset = s.anchor === "on_booking" ? 0 : s.offset_days;
    const dueDate =
      s.anchor === "on_booking"
        ? bookingDate
        : s.anchor === "before_first_event"
          ? first && addDays(first, -offset)
          : last && addDays(last, offset);
    return { name: s.name, percent: s.percent, amount, anchor: s.anchor, offsetDays: offset, dueDate };
  });
}

/** "On booking", "7 days before the first event", "45 days after the last event". */
export function anchorLabel(anchor: DueAnchor, days: number): string {
  if (anchor === "on_booking") return "On booking";
  const which = anchor === "before_first_event" ? "the first event" : "the last event";
  if (days === 0) return `On the day of ${which}`;
  const dir = anchor === "before_first_event" ? "before" : "after";
  return `${days} day${days === 1 ? "" : "s"} ${dir} ${which}`;
}
