/** Pure helpers for the expenses-by-category ring chart. */

export type CategoryTotal = { key: string; amount: number };
export type RingSegment = { key: string; amount: number; share: number };

/** Sum per category, biggest first. Zero or invalid amounts are dropped. */
export function categoryTotals(rows: readonly { category: string; amount: number | string }[]): CategoryTotal[] {
  const map = new Map<string, number>();
  for (const r of rows) {
    const n = Number(r.amount);
    if (Number.isFinite(n) && n > 0) map.set(r.category, (map.get(r.category) ?? 0) + n);
  }
  return [...map.entries()].map(([key, amount]) => ({ key, amount })).sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key));
}

/** At most `rings` segments: the biggest ones, with the rest merged into one "other" segment. share = amount / total (0..1). */
export function ringSegments(totals: readonly CategoryTotal[], rings = 4): RingSegment[] {
  const total = totals.reduce((a, t) => a + t.amount, 0);
  if (total <= 0) return [];
  const head = totals.length > rings ? totals.slice(0, rings - 1) : [...totals];
  const rest = totals.length > rings ? totals.slice(rings - 1) : [];
  const segs = head.map((t) => ({ key: t.key, amount: t.amount, share: t.amount / total }));
  if (rest.length) {
    const amount = rest.reduce((a, t) => a + t.amount, 0);
    segs.push({ key: "everything_else", amount, share: amount / total });
  }
  return segs;
}

/** Stroke dash for an arc covering `share` of a circle of radius r: [visible length, gap]. */
export function arcDash(share: number, r: number): [number, number] {
  const c = 2 * Math.PI * r;
  const visible = Math.max(0, Math.min(1, share)) * c;
  return [visible, c - visible];
}
