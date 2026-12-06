import { format, parseISO } from "date-fns";

export const STUDIO_TZ = "Asia/Kolkata";

/**
 * Format a date as "30 Dec 2026" in Asia/Kolkata.
 * - "YYYY-MM-DD" (Postgres `date`) has no time zone, so it is formatted as-is.
 * - Timestamps (ISO strings with time / Date) are converted to IST first.
 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return format(parseISO(value), "d MMM yyyy");
  }
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: STUDIO_TZ,
  }).format(d);
}

/** Today's date as YYYY-MM-DD in Asia/Kolkata. */
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ }).format(now);
}

/** "4 Dec 2026, 6:30 pm" in Asia/Kolkata, for activity logs. */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: STUDIO_TZ,
  }).format(d);
}
