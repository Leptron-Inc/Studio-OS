import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addDays, deltaPercent, heatLevel, heatmapGrid, monthlyTotals, monthsAgoStart, startOfWeek } from "./stats.ts";

describe("dates", () => {
  it("addDays crosses months and years", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2027-03-01", -1), "2027-02-28");
  });
  it("startOfWeek is Monday", () => {
    assert.equal(startOfWeek("2026-12-07"), "2026-12-07"); // a Monday
    assert.equal(startOfWeek("2026-12-13"), "2026-12-07"); // Sunday
    assert.equal(startOfWeek("2026-12-09"), "2026-12-07");
  });
  it("monthsAgoStart", () => {
    assert.equal(monthsAgoStart("2026-12-07", 12), "2026-01-01");
    assert.equal(monthsAgoStart("2026-03-15", 12), "2025-04-01");
  });
});

describe("heatmapGrid", () => {
  const g = heatmapGrid(["2026-12-07", "2026-12-07", "2026-12-09", "2020-01-01"], "2026-12-08");
  it("is 12 columns of 7 days ending with this week", () => {
    assert.equal(g.columns.length, 12);
    assert.ok(g.columns.every((c) => c.length === 7));
    assert.equal(g.columns[11]![0]!.date, "2026-12-07");
    assert.equal(g.to, "2026-12-13");
    assert.equal(g.from, "2026-09-21");
  });
  it("counts per day, ignores dates outside the window, flags future days", () => {
    assert.equal(g.columns[11]![0]!.count, 2);
    assert.equal(g.columns[11]![2]!.count, 1);
    assert.equal(g.total, 3);
    assert.equal(g.max, 2);
    assert.equal(g.columns[11]![1]!.future, false); // today
    assert.equal(g.columns[11]![2]!.future, true);
  });
  it("heatLevel is 0 for none and 1-4 relative to the max", () => {
    assert.equal(heatLevel(0, 5), 0);
    assert.equal(heatLevel(1, 5), 1);
    assert.equal(heatLevel(5, 5), 4);
    assert.equal(heatLevel(3, 4), 3);
    assert.equal(heatLevel(2, 0), 0);
  });
});

describe("monthlyTotals", () => {
  const t = monthlyTotals(
    [
      { received_on: "2026-12-01", amount: 1000 },
      { received_on: "2026-12-31", amount: "500" },
      { received_on: "2026-11-15", amount: 200 },
      { received_on: "2025-12-31", amount: 999 }, // 12 months back from Dec 2026 starts Jan 2026: outside
    ],
    "2026-12-07",
  );
  it("returns 12 months oldest first ending this month", () => {
    assert.equal(t.length, 12);
    assert.equal(t[0]!.key, "2026-01");
    assert.equal(t[11]!.key, "2026-12");
    assert.equal(t[11]!.label, "Dec");
  });
  it("sums per month and drops receipts outside the window", () => {
    assert.equal(t[11]!.total, 1500);
    assert.equal(t[10]!.total, 200);
    assert.equal(t.reduce((a, m) => a + m.total, 0), 1700);
  });
  it("spans a year boundary", () => {
    const x = monthlyTotals([], "2027-02-10", 4);
    assert.deepEqual(x.map((m) => m.key), ["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("deltaPercent", () => {
  it("null with no previous value, else rounded change", () => {
    assert.equal(deltaPercent(100, 0), null);
    assert.equal(deltaPercent(150, 100), 50);
    assert.equal(deltaPercent(50, 100), -50);
    assert.equal(deltaPercent(0, 100), -100);
  });
});
