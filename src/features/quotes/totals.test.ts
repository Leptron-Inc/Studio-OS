import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeQuoteTotals, MAX_RUPEES, type TotalsInput } from "./totals.ts";

const base: TotalsInput = { lines: [], discount: 0, taxPercent: 0, totalOverride: null };

function ok(input: Partial<TotalsInput>) {
  const r = computeQuoteTotals({ ...base, ...input });
  if (!r.ok) assert.fail(`expected ok, got: ${r.error}`);
  return r.totals;
}
function err(input: Partial<TotalsInput>) {
  const r = computeQuoteTotals({ ...base, ...input });
  assert.equal(r.ok, false, "expected an error");
  return r.ok ? "" : r.error;
}

describe("computeQuoteTotals", () => {
  it("empty quote is all zeros", () => {
    const t = ok({});
    assert.deepEqual(
      [t.subtotal, t.discount, t.taxAmount, t.computedTotal, t.total, t.overridden],
      [0, 0, 0, 0, 0, false],
    );
  });

  it("sums qty x price per line (full and half day are just prices)", () => {
    const t = ok({ lines: [{ qty: 2, unitPrice: 25000 }, { qty: 3, unitPrice: 12000 }, { qty: 1, unitPrice: 15000 }, { qty: 1, unitPrice: 0 }] });
    assert.deepEqual(t.lineAmounts, [50000, 36000, 15000, 0]);
    assert.equal(t.subtotal, 101000);
    assert.equal(t.total, 101000);
  });

  it("applies discount then GST (matches the database test: 1,01,000 - 1,000 + 18%)", () => {
    const t = ok({ lines: [{ qty: 1, unitPrice: 101000 }], discount: 1000, taxPercent: 18 });
    assert.equal(t.taxAmount, 18000);
    assert.equal(t.computedTotal, 118000);
    assert.equal(t.total, 118000);
  });

  it("allows a discount of exactly the subtotal", () => {
    const t = ok({ lines: [{ qty: 1, unitPrice: 5000 }], discount: 5000, taxPercent: 18 });
    assert.equal(t.total, 0);
  });

  it("rejects a discount above the subtotal", () => {
    assert.match(err({ lines: [{ qty: 1, unitPrice: 5000 }], discount: 5001 }), /more than the subtotal/);
  });

  it("rounds GST half-up to the rupee", () => {
    // 18% of 1,00,001 = 18,000.18 -> 18,000
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 100001 }], taxPercent: 18 }).taxAmount, 18000);
    // 18% of 25 = 4.5 -> 5 (exactly half rounds up)
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 25 }], taxPercent: 18 }).taxAmount, 5);
    // 18% of 22 = 3.96 -> 4 ; 18% of 23 = 4.14 -> 4
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 22 }], taxPercent: 18 }).taxAmount, 4);
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 23 }], taxPercent: 18 }).taxAmount, 4);
    // 12.5% of 1,001 = 125.125 -> 125 ; 0.01% of 50 = 0.005 -> 0 ; 0.01% of 50,000 = 5
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 1001 }], taxPercent: 12.5 }).taxAmount, 125);
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 50 }], taxPercent: 0.01 }).taxAmount, 0);
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 50000 }], taxPercent: 0.01 }).taxAmount, 5);
  });

  it("handles float-unfriendly GST percentages exactly", () => {
    // 0.1 + 0.2 style traps: 2.3% of 1,00,000 = 2,300 exactly
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 100000 }], taxPercent: 2.3 }).taxAmount, 2300);
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 100000 }], taxPercent: 14.35 }).taxAmount, 14350);
  });

  it("rejects GST out of range or with more than 2 decimals", () => {
    assert.match(err({ taxPercent: -1 }), /GST/);
    assert.match(err({ taxPercent: 28.01 }), /GST/);
    assert.match(err({ taxPercent: 18.005 }), /GST/);
    assert.match(err({ taxPercent: Number.NaN }), /GST/);
  });

  it("override is the final price and ignores discount and GST", () => {
    const t = ok({ lines: [{ qty: 1, unitPrice: 101000 }], discount: 1000, taxPercent: 18, totalOverride: 99000 });
    assert.equal(t.computedTotal, 101000);
    assert.equal(t.total, 99000);
    assert.equal(t.discount, 0);
    assert.equal(t.taxPercent, 0);
    assert.equal(t.taxAmount, 0);
    assert.equal(t.overridden, true);
  });

  it("override doesn't need valid discount/GST (they're disabled)", () => {
    const t = ok({ lines: [{ qty: 1, unitPrice: 100 }], discount: 500, taxPercent: 99, totalOverride: 1000 });
    assert.equal(t.total, 1000);
  });

  it("override may exceed the computed total, but must be whole rupees above 0", () => {
    assert.equal(ok({ lines: [], totalOverride: 250000 }).total, 250000);
    assert.match(err({ totalOverride: 0 }), /Package price/);
    assert.match(err({ totalOverride: 1000.5 }), /Package price/);
  });

  it("rejects paise, fractional qty and negatives", () => {
    assert.match(err({ lines: [{ qty: 1, unitPrice: 100.5 }] }), /whole rupees/);
    assert.match(err({ lines: [{ qty: 1.5, unitPrice: 100 }] }), /quantity/);
    assert.match(err({ lines: [{ qty: 0, unitPrice: 100 }] }), /quantity/);
    assert.match(err({ lines: [{ qty: 1, unitPrice: -1 }] }), /whole rupees/);
    assert.match(err({ lines: [{ qty: 1, unitPrice: 100 }], discount: 10.5 }), /Discount/);
  });

  it("stays exact at crore scale and caps at the database limit", () => {
    // ₹10 crore + 18% = ₹11.8 crore, no float drift
    const t = ok({ lines: [{ qty: 1, unitPrice: 100_000_000 }], taxPercent: 18 });
    assert.equal(t.total, 118_000_000);
    // 999 x ₹99,99,999 = ₹9,98,99,99,001: exact near the limit
    assert.equal(ok({ lines: [{ qty: 999, unitPrice: 9_999_999 }] }).subtotal, 9_989_999_001);
    // ₹7,00,00,00,001 + 18% = +1,26,00,00,000.18 -> exact rupee total
    assert.equal(ok({ lines: [{ qty: 1, unitPrice: 7_000_000_001 }], taxPercent: 18 }).total, 8_260_000_001);
    assert.match(err({ lines: [{ qty: 1, unitPrice: MAX_RUPEES }], taxPercent: 18 }), /too large/);
    assert.match(err({ lines: [{ qty: 2, unitPrice: MAX_RUPEES }] }), /too large/);
  });
});
