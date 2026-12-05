/**
 * Quote maths: the one place subtotal, discount, GST and total are calculated.
 * Used live in the builder and again in the Server Action before saving (the
 * browser's numbers are never stored). No imports, so `node --test` runs it as is.
 *
 * Rounding rules (whole rupees throughout):
 * - qty is a whole number >= 1; unit price is whole rupees >= 0; line = qty x price.
 * - subtotal = sum of lines. 0 <= discount <= subtotal.
 * - GST % is 0-28 with at most 2 decimals. GST = (subtotal - discount) x % / 100,
 *   rounded half-up to the rupee, in integer basis points (no floating point).
 * - total = subtotal - discount + GST.
 * - Override ("package price") is the final price incl. GST. When set, total = override
 *   and discount / GST are ignored (returned as 0).
 */

/** numeric(12,2) holds up to 9,99,99,99,999.99; we use whole rupees below that. */
export const MAX_RUPEES = 9_999_999_999;
export const MAX_GST_PERCENT = 28;
export const MAX_QTY = 999;

export type TotalsLine = { qty: number; unitPrice: number };

export type TotalsInput = {
  lines: TotalsLine[];
  discount: number;
  taxPercent: number;
  totalOverride: number | null;
};

export type QuoteTotals = {
  lineAmounts: number[];
  subtotal: number;
  /** Applied discount (0 when overridden). */
  discount: number;
  /** Applied GST % (0 when overridden). */
  taxPercent: number;
  taxAmount: number;
  /** subtotal - discount + GST, before any override. */
  computedTotal: number;
  /** What the couple pays. */
  total: number;
  totalOverride: number | null;
  overridden: boolean;
};

export type TotalsResult = { ok: true; totals: QuoteTotals } | { ok: false; error: string };

const isWhole = (v: number, min: number, max: number) => Number.isSafeInteger(v) && v >= min && v <= max;

/** 18 -> 1800, 12.5 -> 1250. Null when it has more than 2 decimals or is out of range. */
function toBasisPoints(percent: number, maxPercent: number): number | null {
  if (!Number.isFinite(percent) || percent < 0 || percent > maxPercent) return null;
  const bp = Math.round(percent * 100);
  return Math.abs(bp - percent * 100) < 1e-6 ? bp : null;
}

/** Round-half-up of amount x bp / 10000, for amount >= 0 (exact: both are integers). */
export function percentOf(amount: number, bp: number): number {
  return Math.floor((amount * bp + 5000) / 10000);
}

export function computeQuoteTotals(input: TotalsInput): TotalsResult {
  const fail = (error: string): TotalsResult => ({ ok: false, error });

  const lineAmounts: number[] = [];
  let subtotal = 0;
  for (const [i, line] of input.lines.entries()) {
    if (!isWhole(line.qty, 1, MAX_QTY)) return fail(`Line ${i + 1}: quantity must be a whole number from 1 to ${MAX_QTY}`);
    if (!isWhole(line.unitPrice, 0, MAX_RUPEES)) return fail(`Line ${i + 1}: price must be whole rupees`);
    const amount = line.qty * line.unitPrice;
    if (amount > MAX_RUPEES) return fail(`Line ${i + 1}: amount is too large`);
    lineAmounts.push(amount);
    subtotal += amount;
    if (subtotal > MAX_RUPEES) return fail("The subtotal is too large");
  }

  const override = input.totalOverride;
  if (override !== null) {
    if (!isWhole(override, 1, MAX_RUPEES)) return fail("Package price must be whole rupees above 0");
  }

  const ignoreAdjustments = override !== null;
  const discount = ignoreAdjustments ? 0 : input.discount;
  if (!ignoreAdjustments) {
    if (!isWhole(discount, 0, MAX_RUPEES)) return fail("Discount must be whole rupees");
    if (discount > subtotal) return fail("Discount can't be more than the subtotal");
  }

  const bp = ignoreAdjustments ? 0 : toBasisPoints(input.taxPercent, MAX_GST_PERCENT);
  if (bp === null) return fail(`GST must be between 0 and ${MAX_GST_PERCENT}% with at most 2 decimals`);

  const taxable = subtotal - discount;
  const taxAmount = percentOf(taxable, bp);
  const computedTotal = taxable + taxAmount;
  if (computedTotal > MAX_RUPEES) return fail("The total is too large");

  return {
    ok: true,
    totals: {
      lineAmounts,
      subtotal,
      discount,
      taxPercent: bp / 100,
      taxAmount,
      computedTotal,
      total: override ?? computedTotal,
      totalOverride: override,
      overridden: override !== null,
    },
  };
}
