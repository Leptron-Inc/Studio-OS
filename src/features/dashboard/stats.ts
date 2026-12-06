/** Pure helpers behind the dashboard charts. Dates are "YYYY-MM-DD" (IST calendar dates), no time zones involved. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const toUTC = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
};
const fromUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(iso: string, n: number): string {
  return fromUTC(toUTC(iso) + n * 86_400_000);
}

/** Monday of the week containing `iso`. */
export function startOfWeek(iso: string): string {
  const dow = (new Date(toUTC(iso)).getUTCDay() + 6) % 7; // Mon = 0 … Sun = 6
  return addDays(iso, -dow);
}

export type HeatDay = { date: string; count: number; future: boolean };

/** `weeks` columns of 7 days (Mon…Sun), ending with the week that contains `today`. */
export function heatmapGrid(dates: readonly string[], today: string, weeks = 12): { columns: HeatDay[][]; from: string; to: string; max: number; total: number } {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(d, (counts.get(d) ?? 0) + 1);
  const from = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const columns: HeatDay[][] = [];
  let max = 0;
  let total = 0;
  for (let w = 0; w < weeks; w++) {
    const col: HeatDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(from, w * 7 + d);
      const count = counts.get(date) ?? 0;
      max = Math.max(max, count);
      total += count;
      col.push({ date, count, future: date > today });
    }
    columns.push(col);
  }
  return { columns, from, to: addDays(from, weeks * 7 - 1), max, total };
}

/** 0 = none, 1…4 = least to most, relative to the busiest day. */
export function heatLevel(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as 1 | 2 | 3 | 4;
}

export type MonthTotal = { key: string; label: string; total: number };

/** Sum of receipts per calendar month for the `months` months ending with the month of `today`. */
export function monthlyTotals(receipts: readonly { received_on: string; amount: number | string }[], today: string, months = 12): MonthTotal[] {
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const out: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const idx = ty * 12 + (tm - 1) - i;
    const y = Math.floor(idx / 12);
    const m = idx % 12;
    out.push({ key: `${y}-${String(m + 1).padStart(2, "0")}`, label: MONTHS[m]!, total: 0 });
  }
  const byKey = new Map(out.map((o) => [o.key, o]));
  for (const r of receipts) {
    const slot = byKey.get(r.received_on.slice(0, 7));
    const n = Number(r.amount);
    if (slot && Number.isFinite(n)) slot.total += n;
  }
  return out;
}

/** Whole-number percentage change, or null when there is nothing to compare against. */
export function deltaPercent(current: number, previous: number): number | null {
  if (!(previous > 0)) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** First day of the month `months - 1` months before `today`'s month. */
export function monthsAgoStart(today: string, months = 12): string {
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const idx = ty * 12 + (tm - 1) - (months - 1);
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}
