import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addDays, anchorLabel, paymentPlan, type SplitItem } from "./paymentPlan.ts";

const DEFAULT: SplitItem[] = [
  { name: "Advance", percent: 50, anchor: "on_booking", offset_days: 0 },
  { name: "Before first event", percent: 40, anchor: "before_first_event", offset_days: 7 },
  { name: "On delivery", percent: 10, anchor: "after_last_event", offset_days: 45 },
];

describe("paymentPlan", () => {
  it("splits 50/40/10 and the last instalment absorbs rounding", () => {
    const plan = paymentPlan(99999, DEFAULT, [], "2026-12-05");
    // 49,999.5 -> 50,000 ; 39,999.6 -> 40,000 ; rest 9,999
    assert.deepEqual(plan.map((p) => p.amount), [50000, 40000, 9999]);
  });

  it("matches the database's 33.33/33.33/33.34 result for ₹1,18,000", () => {
    const split: SplitItem[] = [
      { name: "A", percent: 33.33, anchor: "on_booking", offset_days: 5 },
      { name: "B", percent: 33.33, anchor: "before_first_event", offset_days: 7 },
      { name: "C", percent: 33.34, anchor: "after_last_event", offset_days: 45 },
    ];
    const plan = paymentPlan(118000, split, [], "2026-12-05");
    assert.deepEqual(plan.map((p) => p.amount), [39329, 39329, 39342]);
    assert.equal(plan.reduce((s, p) => s + p.amount, 0), 118000);
    assert.equal(plan[0].offsetDays, 0, "on booking ignores offset, like save_payment_split");
  });

  it("always adds up to the total", () => {
    for (const total of [0, 1, 7, 333, 100001, 1234567, 9_999_999_999]) {
      const sum = paymentPlan(total, DEFAULT, [], "2026-12-05").reduce((s, p) => s + p.amount, 0);
      assert.equal(sum, total, `total ${total}`);
    }
  });

  it("due dates come from booking and the first/last event dates", () => {
    const plan = paymentPlan(100000, DEFAULT, ["2027-01-12", "", null, "2027-01-10"], "2026-12-05");
    assert.deepEqual(plan.map((p) => p.dueDate), ["2026-12-05", "2027-01-03", "2027-02-26"]);
  });

  it("event-anchored dates are null until events have dates", () => {
    const plan = paymentPlan(100000, DEFAULT, [null, ""], "2026-12-05");
    assert.deepEqual(plan.map((p) => p.dueDate), ["2026-12-05", null, null]);
  });

  it("a single 100% row gets the whole total", () => {
    const plan = paymentPlan(54321, [{ name: "All", percent: 100, anchor: "on_booking", offset_days: 0 }], [], "2026-12-05");
    assert.deepEqual(plan.map((p) => p.amount), [54321]);
  });
});

describe("addDays / anchorLabel", () => {
  it("crosses months, years and leap days", () => {
    assert.equal(addDays("2026-12-30", 7), "2027-01-06");
    assert.equal(addDays("2028-03-01", -1), "2028-02-29");
    assert.equal(addDays("2027-01-10", -7), "2027-01-03");
  });

  it("reads naturally", () => {
    assert.equal(anchorLabel("on_booking", 0), "On booking");
    assert.equal(anchorLabel("before_first_event", 7), "7 days before the first event");
    assert.equal(anchorLabel("after_last_event", 1), "1 day after the last event");
    assert.equal(anchorLabel("after_last_event", 0), "On the day of the last event");
  });
});
