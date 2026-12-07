export const RANGES = ["month", "last_month", "quarter", "fy", "last_fy", "custom", "all"] as const;
export type FinanceRange = (typeof RANGES)[number];
export const RANGE_LABELS: Record<FinanceRange, string> = {
  month: "This month",
  last_month: "Last month",
  quarter: "This quarter",
  fy: "This FY",
  last_fy: "Last FY",
  custom: "Custom",
  all: "All time",
};

/** A custom range, already validated by parseCustom. */
export type CustomRange = { from: string; to: string };
const MAX_CUSTOM_DAYS = 366 * 5;

export type RangeBounds = { from: string | null; to: string | null; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const lastDayOfMonth = (y: number, m: number) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;

/** Bounds as inclusive "YYYY-MM-DD" dates. Quarters and the year follow the Indian financial year (1 Apr – 31 Mar). */
export function rangeBounds(range: FinanceRange, today: string, custom?: CustomRange | null): RangeBounds {
  const [y, m] = today.split("-").map(Number) as [number, number];
  if (range === "all") return { from: null, to: null, label: "All time" };
  if (range === "custom") {
    // A custom range that isn't valid falls back to this month (parseCustom never lets one through).
    if (custom) return { from: custom.from, to: custom.to, label: `${custom.from} to ${custom.to}` };
    return rangeBounds("month", today);
  }
  if (range === "month") return { from: `${y}-${pad(m)}-01`, to: lastDayOfMonth(y, m), label: "This month" };
  if (range === "last_month") {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: `${py}-${pad(pm)}-01`, to: lastDayOfMonth(py, pm), label: "Last month" };
  }
  const fyStartYear = m >= 4 ? y : y - 1;
  if (range === "fy" || range === "last_fy") {
    const start = range === "fy" ? fyStartYear : fyStartYear - 1;
    return { from: `${start}-04-01`, to: `${start + 1}-03-31`, label: `FY ${start}–${String(start + 1).slice(2)}` };
  }
  // FY quarters: Apr–Jun, Jul–Sep, Oct–Dec, Jan–Mar
  const monthsIntoFy = (m - 4 + 12) % 12;
  const qStartIdx = Math.floor(monthsIntoFy / 3) * 3; // months after April
  const startAbs = fyStartYear * 12 + 3 + qStartIdx; // 0-based month index of the quarter start
  const sy = Math.floor(startAbs / 12);
  const sm = (startAbs % 12) + 1;
  const endAbs = startAbs + 2;
  const ey = Math.floor(endAbs / 12);
  const em = (endAbs % 12) + 1;
  return { from: `${sy}-${pad(sm)}-01`, to: lastDayOfMonth(ey, em), label: "This quarter" };
}

export function parseRange(v: string | string[] | undefined): FinanceRange {
  const s = Array.isArray(v) ? v[0] : v;
  return (RANGES as readonly string[]).includes(s ?? "") ? (s as FinanceRange) : "month";
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
/** Real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
export function isRealDate(v: string): boolean {
  if (!ISO.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** from/to from the URL: both real dates, from <= to, at most 5 years. Null otherwise. */
export function parseCustom(from: string | string[] | undefined, to: string | string[] | undefined): CustomRange | null {
  const f = Array.isArray(from) ? from[0] : from;
  const t = Array.isArray(to) ? to[0] : to;
  if (!f || !t || !isRealDate(f) || !isRealDate(t) || f > t) return null;
  const days = (Date.parse(`${t}T00:00:00Z`) - Date.parse(`${f}T00:00:00Z`)) / 86_400_000;
  return days > MAX_CUSTOM_DAYS ? null : { from: f, to: t };
}

/** True when `date` is inside the (inclusive) bounds. Open ends match everything. */
export function inBounds(date: string, b: RangeBounds): boolean {
  return (b.from === null || date >= b.from) && (b.to === null || date <= b.to);
}
