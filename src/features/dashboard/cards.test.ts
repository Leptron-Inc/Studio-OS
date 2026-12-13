import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { conversionPercent, conversionText, crewFill, dueSoon, overdueTotal, postProductionCounts } from "./cards.ts";

describe("conversionPercent", () => {
  it("rounds to a whole percent", () => assert.equal(conversionPercent(1, 3), 33));
  it("is null with no enquiries", () => assert.equal(conversionPercent(0, 0), null));
  it("can be 0 and 100", () => {
    assert.equal(conversionPercent(0, 4), 0);
    assert.equal(conversionPercent(4, 4), 100);
  });
});

describe("conversionText", () => {
  it("is plain words with no enquiries, never a percent", () => assert.equal(conversionText(0, 0), "No enquiries yet"));
  it("shows counts, so a small sample is not 0% or 100%", () => {
    assert.equal(conversionText(1, 4), "1 of 4 won · 30 days");
    assert.equal(conversionText(0, 4), "0 of 4 won · 30 days");
    assert.equal(conversionText(1, 1), "1 of 1 won · 30 days");
  });
});

describe("crewFill", () => {
  it("fully staffed: no flag", () => assert.deepEqual(crewFill([{ team_member_id: "a" }, { team_member_id: "b" }], false), { filled: 2, total: 2, flag: null }));
  it("an unassigned slot: open", () => assert.deepEqual(crewFill([{ team_member_id: "a" }, { team_member_id: null }], false), { filled: 1, total: 2, flag: "open" }));
  it("a clash wins over open", () => assert.equal(crewFill([{ team_member_id: null }], true).flag, "clash"));
  it("no slots at all is not a problem", () => assert.deepEqual(crewFill([], false), { filled: 0, total: 0, flag: null }));
});

describe("postProductionCounts", () => {
  const rows = [
    { status: "in_progress", due_date: "2026-12-01" },
    { status: "review", due_date: "2026-12-20" },
    { status: "done", due_date: "2026-11-01" },
    { status: "not_started", due_date: null },
    { status: "not_started", due_date: "2026-12-07" },
  ];
  it("counts in progress, review and overdue (done is never overdue; due today is not overdue)", () =>
    assert.deepEqual(postProductionCounts(rows, "2026-12-07"), { in_progress: 1, review: 1, overdue: 1 }));
});

describe("instalment totals", () => {
  const rows = [
    { amount: 100000, paid_amount: 40000, due_date: "2026-12-01" },
    { amount: "50000.00", paid_amount: "0.00", due_date: "2026-12-07" },
    { amount: 20000, paid_amount: 0, due_date: "2026-12-12" },
    { amount: 9000, paid_amount: 0, due_date: "2026-12-20" },
    { amount: 5000, paid_amount: 0, due_date: null },
  ];
  it("overdue is the unpaid balance of instalments due before today", () => assert.equal(overdueTotal(rows, "2026-12-07"), 60000));
  it("due soon includes today and the last day, and skips undated", () => assert.deepEqual(dueSoon(rows, "2026-12-07", "2026-12-14"), { count: 2, total: 70000 }));
});
