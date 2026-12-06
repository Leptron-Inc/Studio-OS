/**
 * Calendar date maths. Pure: dates are "YYYY-MM-DD" strings (event dates have no time zone) and
 * "today" is passed in (the IST date), so nothing here reads the clock or the machine's zone.
 */
import { addDays } from "../quotes/paymentPlan.ts";

export { addDays };
export type CalendarView = "month" | "week";
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const utc = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};
const iso = (dt: Date) => dt.toISOString().slice(0, 10);

/** True for a real calendar date ("2027-02-30" is not). */
export function isValidDate(d: string): boolean {
  return ISO_DATE.test(d) && iso(utc(d)) === d;
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayMon(d: string): number {
  return (utc(d).getUTCDay() + 6) % 7;
}

export const startOfWeek = (d: string) => addDays(d, -weekdayMon(d));
export const startOfMonth = (d: string) => `${d.slice(0, 7)}-01`;
export function endOfMonth(d: string): string {
  const [y, m] = d.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m, 0)));
}

/** First of the month, n months away (n may be negative). */
export function addMonths(d: string, n: number): string {
  const [y, m] = d.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m - 1 + n, 1)));
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export type DateRange = { from: string; to: string };

/** Month view: whole weeks (Mon–Sun) that cover the month, 4 to 6 rows. */
export function monthGrid(anchor: string): { month: string; from: string; to: string; weeks: string[][] } {
  const first = startOfMonth(anchor);
  const from = startOfWeek(first);
  const to = addDays(startOfWeek(endOfMonth(anchor)), 6);
  const days = daysBetween(from, to);
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return { month: first.slice(0, 7), from, to, weeks };
}

export function weekRange(anchor: string): DateRange & { days: string[] } {
  const from = startOfWeek(anchor);
  return { from, to: addDays(from, 6), days: daysBetween(from, addDays(from, 6)) };
}

export function rangeFor(view: CalendarView, anchor: string): DateRange {
  if (view === "week") {
    const { from, to } = weekRange(anchor);
    return { from, to };
  }
  const { from, to } = monthGrid(anchor);
  return { from, to };
}

/** Previous / next page of the calendar; Today is just `today`. Month moves land on the 1st. */
export function shiftAnchor(view: CalendarView, anchor: string, dir: -1 | 1): string {
  return view === "week" ? addDays(anchor, 7 * dir) : addMonths(anchor, dir);
}

/** Anchor from the URL: anything that isn't a real date falls back to today. */
export function parseAnchor(raw: string | undefined, today: string): string {
  return raw && isValidDate(raw) ? raw : today;
}

/** Is `d` inside the month of `anchor`? (greys out the leading/trailing days of the grid) */
export const inMonth = (d: string, anchor: string) => d.slice(0, 7) === anchor.slice(0, 7);

/** Earliest date strictly after `after`, or null. */
export function nextDateAfter(dates: readonly string[], after: string): string | null {
  return dates.filter((d) => d > after).sort()[0] ?? null;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const monthTitle = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
export const dayNumber = (d: string) => Number(d.slice(8, 10));
export const shortDay = (d: string) => `${WEEKDAYS[weekdayMon(d)]}, ${dayNumber(d)} ${SHORT[Number(d.slice(5, 7)) - 1]}`;

export function weekTitle(anchor: string): string {
  const { from, to } = weekRange(anchor);
  const a = `${dayNumber(from)} ${SHORT[Number(from.slice(5, 7)) - 1]}`;
  const b = `${dayNumber(to)} ${SHORT[Number(to.slice(5, 7)) - 1]} ${to.slice(0, 4)}`;
  return `${a} – ${b}`;
}

/** What the CSV covers: the month's own days (no grey spill-over days from the grid), or the week. */
export function exportRange(view: CalendarView, anchor: string): DateRange {
  return view === "week" ? { from: weekRange(anchor).from, to: weekRange(anchor).to } : { from: startOfMonth(anchor), to: endOfMonth(anchor) };
}

/** calendar-2027-03.csv for a month; calendar-2027-03-08-week.csv (the Monday) for a week. */
export function exportFilename(view: CalendarView, anchor: string): string {
  return view === "week" ? `calendar-${weekRange(anchor).from}-week.csv` : `calendar-${anchor.slice(0, 7)}.csv`;
}
