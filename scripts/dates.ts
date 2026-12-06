/** Date helpers for the demo seed. All dates are "YYYY-MM-DD" strings in Asia/Kolkata. */

export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Adds (or subtracts) whole days to a "YYYY-MM-DD" string. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** A timestamptz string for a given IST date and clock time. */
export function istStamp(date: string, time = "12:00:00"): string {
  return `${date}T${time}+05:30`;
}

/** "HH:MM:SS" minus minutes, clamped at midnight. */
export function minusMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = Math.max(0, h * 60 + m - minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}:00`;
}
