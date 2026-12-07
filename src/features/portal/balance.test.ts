import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { nextUnpaid, paidPercent, paidSoFar, remainingBalance, type PortalPayment } from "./balance.ts";

const pay = (name: string, amount: number, paid_amount = 0, status: PortalPayment["status"] = "due", overdue = false): PortalPayment =>
  ({ name, amount, paid_amount, due_date: null, status, overdue });

describe("portal payments", () => {
  const plan = [pay("Advance", 50000, 50000, "paid"), pay("Middle", 30000, 10000, "partially_paid"), pay("Final", 20000)];
  it("remaining balance counts partial payments", () => {
    assert.equal(remainingBalance(plan), 40000);
    assert.equal(paidSoFar(plan), 60000);
  });
  it("next unpaid is the first instalment with something owing, for the part still owing", () => {
    const n = nextUnpaid(plan)!;
    assert.equal(n.payment.name, "Middle");
    assert.equal(n.due, 20000);
    assert.equal(n.index, 1);
  });
  it("a voided receipt puts the instalment back: paid_amount already excludes it", () => {
    const afterVoid = [pay("Advance", 50000, 0, "due"), ...plan.slice(1)];
    assert.equal(nextUnpaid(afterVoid)!.due, 50000);
    assert.equal(remainingBalance(afterVoid), 90000);
  });
  it("waived instalments are not owed and not counted", () => {
    const p = [pay("A", 100, 100, "paid"), pay("B", 999, 0, "waived"), pay("C", 50)];
    assert.equal(remainingBalance(p), 50);
    assert.equal(nextUnpaid(p)!.payment.name, "C");
    assert.equal(paidPercent(p), 67);
  });
  it("everything paid or no schedule: nothing next", () => {
    assert.equal(nextUnpaid([pay("A", 100, 100, "paid")]), null);
    assert.equal(nextUnpaid([]), null);
    assert.equal(remainingBalance([]), 0);
    assert.equal(paidPercent([]), 0);
  });
  it("overpaid never goes negative", () => {
    assert.equal(remainingBalance([pay("A", 100, 150, "paid")]), 0);
    assert.equal(paidPercent([pay("A", 100, 150, "paid")]), 100);
  });
});
