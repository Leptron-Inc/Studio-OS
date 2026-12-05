/**
 * Form values -> ordered quote lines (crew by event, then services, then
 * deliverables), the totals input, and the save_quote() payload.
 * Type-only imports, so `node --test` runs it as is.
 */
import type { QuoteFormValues } from "./schemas";
import type { QuoteTotals, TotalsInput } from "./totals.ts";

export type FlatLine =
  | { kind: "crew"; event_key: string; ref_id: string; description: string; spec: null; qty: number; day: "full" | "half"; unit_price: number }
  | { kind: "service"; event_key: null; ref_id: string; description: string; spec: null; qty: number; day: null; unit_price: number }
  | { kind: "deliverable"; event_key: null; ref_id: string; description: string; spec: string | null; qty: 1; day: null; unit_price: number };

type LineSource = Pick<QuoteFormValues, "events" | "services" | "deliverables">;

export function flattenLines(v: LineSource): FlatLine[] {
  const out: FlatLine[] = [];
  for (const e of v.events) {
    for (const c of e.crew) {
      out.push({ kind: "crew", event_key: e.key, ref_id: c.role_id, description: c.description, spec: null, qty: c.qty, day: c.day, unit_price: c.unit_price });
    }
  }
  for (const s of v.services) {
    out.push({ kind: "service", event_key: null, ref_id: s.service_id, description: s.description, spec: null, qty: s.qty, day: null, unit_price: s.unit_price });
  }
  for (const d of v.deliverables) {
    out.push({ kind: "deliverable", event_key: null, ref_id: d.deliverable_type_id, description: d.description, spec: d.spec.trim() || null, qty: 1, day: null, unit_price: d.unit_price });
  }
  return out;
}

export function totalsInput(v: LineSource & Pick<QuoteFormValues, "discount" | "tax_percent" | "total_override">): TotalsInput {
  return {
    lines: flattenLines(v).map((l) => ({ qty: l.qty, unitPrice: l.unit_price })),
    discount: v.discount,
    taxPercent: v.tax_percent,
    totalOverride: v.total_override,
  };
}

const orNull = (s: string) => (s.trim() === "" ? null : s.trim());

/** Arguments for save_quote(). Totals come from computeQuoteTotals(), never the browser. */
export function savePayload(v: QuoteFormValues, t: QuoteTotals) {
  const lines = flattenLines(v);
  return {
    p_quote: {
      title: v.title,
      valid_until: v.valid_until,
      notes: v.notes,
      terms: v.terms,
      subtotal: t.subtotal,
      discount: t.discount,
      tax_percent: t.taxPercent,
      tax_amount: t.taxAmount,
      total: t.total,
      total_override: t.totalOverride,
    },
    p_events: v.events.map((e) => ({
      key: e.key,
      name: e.name,
      date: orNull(e.date),
      start_time: orNull(e.start_time),
      end_time: orNull(e.end_time),
      venue: orNull(e.venue),
      city: orNull(e.city),
    })),
    p_lines: lines.map((l, i) => ({ ...l, amount: t.lineAmounts[i] })),
  };
}
