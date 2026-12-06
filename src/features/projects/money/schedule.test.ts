import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { todayIST } from "../../../lib/dates.ts";
import {
  balanceOf,
  defaultSchedule,
  isOverdue,
  scheduleDifference,
  statusFor,
  sumRupees,
  validateReceipt,
  validateSchedule,
} from "./schedule.ts";

describe("sumRupees", () => {
  it("adds whole rupees", () => assert.equal(sumRupees([42500, 25500, 17000]), 85000));
  it("is 0 for an empty list", () => assert.equal(sumRupees([]), 0));
  it("rejects fractions, NaN and Infinity", () => {
    assert.throws(() => sumRupees([100, 0.5]), RangeError);
    assert.throws(() => sumRupees([NaN]), RangeError);
    assert.throws(() => sumRupees([Infinity]), RangeError);
  });
  it("does not drift the way floats do", () => assert.equal(sumRupees([1, 2, 3]), 6));
});

describe("scheduleDifference", () => {
  it("is positive when short, negative when over, 0 when exact", () => {
    assert.equal(scheduleDifference(100000, [40000, 59000]), 1000);
    assert.equal(scheduleDifference(100000, [40000, 61000]), -1000);
    assert.equal(scheduleDifference(100000, [40000, 60000]), 0);
  });
});

describe("validateSchedule", () => {
  const ok = [{ name: "Advance", amount: 40000 }, { name: "Balance", amount: 60000 }];
  it("accepts an exact total", () => assert.deepEqual(validateSchedule(100000, ok), { ok: true }));
  it("is 1 rupee short", () => {
    const r = validateSchedule(100000, [{ name: "A", amount: 99999 }]);
    assert.ok(!r.ok && /₹1 short/.test(r.error));
  });
  it("is 1 rupee over", () => {
    const r = validateSchedule(100000, [{ name: "A", amount: 100001 }]);
    assert.ok(!r.ok && /₹1 over/.test(r.error));
  });
  it("quotes the difference in en-IN", () => {
    const r = validateSchedule(10800000, [{ name: "A", amount: 10000000 }]);
    assert.ok(!r.ok && /₹8,00,000 short/.test(r.error));
  });
  it("rejects empty, 21 rows, blank names, zero and fractional amounts", () => {
    assert.equal(validateSchedule(100, []).ok, false);
    assert.equal(validateSchedule(21, Array.from({ length: 21 }, () => ({ name: "x", amount: 1 }))).ok, false);
    assert.equal(validateSchedule(100, [{ name: "  ", amount: 100 }]).ok, false);
    assert.equal(validateSchedule(100, [{ name: "A", amount: 0 }, { name: "B", amount: 100 }]).ok, false);
    assert.equal(validateSchedule(100, [{ name: "A", amount: 99.5 }, { name: "B", amount: 0.5 }]).ok, false);
    assert.equal(validateSchedule(100, [{ name: "A", amount: NaN }]).ok, false);
  });
  it("won't cut an instalment below what is already received", () => {
    const r = validateSchedule(100000, [{ name: "Advance", amount: 30000, paid: 40000 }, { name: "Balance", amount: 70000 }]);
    assert.ok(!r.ok && /₹40,000 received/.test(r.error));
  });
});

describe("balance and status", () => {
  it("balanceOf never goes negative", () => {
    assert.equal(balanceOf(1000, 400), 600);
    assert.equal(balanceOf(1000, 1000), 0);
    assert.equal(balanceOf(1000, 1200), 0);
  });
  it("statusFor follows the money and leaves waived alone", () => {
    assert.equal(statusFor(1000, 0, "due"), "due");
    assert.equal(statusFor(1000, 1, "due"), "partially_paid");
    assert.equal(statusFor(1000, 1000, "partially_paid"), "paid");
    assert.equal(statusFor(1000, 400, "paid"), "partially_paid"); // after a void
    assert.equal(statusFor(1000, 0, "waived"), "waived");
  });
});

describe("isOverdue (IST)", () => {
  it("is overdue only when unpaid and due before today", () => {
    assert.equal(isOverdue("2026-12-05", "due", "2026-12-06"), true);
    assert.equal(isOverdue("2026-12-05", "partially_paid", "2026-12-06"), true);
  });
  it("is not overdue on the due date itself", () => assert.equal(isOverdue("2026-12-06", "due", "2026-12-06"), false));
  it("is not overdue when paid, waived, or undated", () => {
    assert.equal(isOverdue("2026-01-01", "paid", "2026-12-06"), false);
    assert.equal(isOverdue("2026-01-01", "waived", "2026-12-06"), false);
    assert.equal(isOverdue(null, "due", "2026-12-06"), false);
  });
  it("flips at midnight IST (18:30 UTC), not midnight UTC", () => {
    const justBefore = todayIST(new Date("2026-12-06T18:29:59Z"));
    const justAfter = todayIST(new Date("2026-12-06T18:30:00Z"));
    assert.equal(justBefore, "2026-12-06");
    assert.equal(justAfter, "2026-12-07");
    assert.equal(isOverdue("2026-12-06", "due", justBefore), false);
    assert.equal(isOverdue("2026-12-06", "due", justAfter), true);
  });
});

describe("validateReceipt", () => {
  const base = { amount: 5000, balance: 15000, receivedOn: "2026-12-06", today: "2026-12-06" };
  it("accepts a part payment and the exact balance", () => {
    assert.deepEqual(validateReceipt(base), { ok: true });
    assert.deepEqual(validateReceipt({ ...base, amount: 15000 }), { ok: true });
  });
  it("refuses more than the balance, naming it", () => {
    const r = validateReceipt({ ...base, amount: 15001 });
    assert.ok(!r.ok && r.field === "amount" && /₹15,000 is left/.test(r.error));
  });
  it("refuses zero, negative, fractional and NaN amounts", () => {
    for (const amount of [0, -5, 10.5, NaN]) assert.equal(validateReceipt({ ...base, amount }).ok, false);
  });
  it("refuses a future or malformed date", () => {
    const f = validateReceipt({ ...base, receivedOn: "2026-12-07" });
    assert.ok(!f.ok && f.field === "received_on");
    assert.equal(validateReceipt({ ...base, receivedOn: "" }).ok, false);
  });
});

describe("defaultSchedule", () => {
  it("splits half and half, last row takes the rest", () => {
    assert.deepEqual(defaultSchedule(85000), [{ name: "Advance", amount: 42500 }, { name: "Balance", amount: 42500 }]);
    const odd = defaultSchedule(85001);
    assert.equal(sumRupees(odd.map((r) => r.amount)), 85001);
  });
  it("handles tiny and missing totals", () => {
    assert.deepEqual(defaultSchedule(1), [{ name: "Full payment", amount: 1 }]);
    assert.deepEqual(defaultSchedule(0), []);
  });
});
