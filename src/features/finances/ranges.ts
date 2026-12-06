export const RANGES = ["month", "quarter", "fy", "all"] as const;
export type FinanceRange = (typeof RANGES)[number];
export const RANGE_LABELS: Record<FinanceRange, string> = { month: "This month", quarter: "This quarter", fy: "This FY", all: "All time" };

export type RangeBounds = { from: string | null; to: string | null; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const lastDayOfMonth = (y: number, m: number) => `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;

/** Bounds as inclusive "YYYY-MM-DD" dates. Quarters and the year follow the Indian financial year (1 Apr – 31 Mar). */
export function rangeBounds(range: FinanceRange, today: string): RangeBounds {
  const [y, m] = today.split("-").map(Number) as [number, number];
  if (range === "all") return { from: null, to: null, label: "All time" };
  if (range === "month") return { from: `${y}-${pad(m)}-01`, to: lastDayOfMonth(y, m), label: "This month" };
  const fyStartYear = m >= 4 ? y : y - 1;
  if (range === "fy") {
    return { from: `${fyStartYear}-04-01`, to: `${fyStartYear + 1}-03-31`, label: `FY ${fyStartYear}–${String(fyStartYear + 1).slice(2)}` };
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

/** True when `date` is inside the (inclusive) bounds. Open ends match everything. */
export function inBounds(date: string, b: RangeBounds): boolean {
  return (b.from === null || date >= b.from) && (b.to === null || date <= b.to);
}
