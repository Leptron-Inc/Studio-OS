import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { inBounds, parseRange, rangeBounds } from "./ranges.ts";

describe("rangeBounds (IST dates, Indian FY)", () => {
  it("month", () => {
    assert.deepEqual(rangeBounds("month", "2026-12-07"), { from: "2026-12-01", to: "2026-12-31", label: "This month" });
    assert.equal(rangeBounds("month", "2028-02-10").to, "2028-02-29");
  });
  it("FY runs 1 Apr to 31 Mar", () => {
    assert.deepEqual(rangeBounds("fy", "2026-12-07"), { from: "2026-04-01", to: "2027-03-31", label: "FY 2026–27" });
    assert.deepEqual(rangeBounds("fy", "2027-02-01"), { from: "2026-04-01", to: "2027-03-31", label: "FY 2026–27" });
    assert.equal(rangeBounds("fy", "2026-04-01").from, "2026-04-01");
    assert.equal(rangeBounds("fy", "2026-03-31").from, "2025-04-01");
  });
  it("quarters follow the FY", () => {
    const q = (d: string) => rangeBounds("quarter", d);
    assert.deepEqual([q("2026-05-15").from, q("2026-05-15").to], ["2026-04-01", "2026-06-30"]);
    assert.deepEqual([q("2026-08-01").from, q("2026-08-01").to], ["2026-07-01", "2026-09-30"]);
    assert.deepEqual([q("2026-12-07").from, q("2026-12-07").to], ["2026-10-01", "2026-12-31"]);
    assert.deepEqual([q("2027-01-01").from, q("2027-01-01").to], ["2027-01-01", "2027-03-31"]);
    assert.deepEqual([q("2027-03-31").from, q("2027-03-31").to], ["2027-01-01", "2027-03-31"]);
  });
  it("all time has open ends", () => {
    const b = rangeBounds("all", "2026-12-07");
    assert.equal(b.from, null);
    assert.ok(inBounds("1999-01-01", b));
  });
  it("inBounds is inclusive", () => {
    const b = rangeBounds("month", "2026-12-07");
    assert.ok(inBounds("2026-12-01", b) && inBounds("2026-12-31", b));
    assert.ok(!inBounds("2026-11-30", b) && !inBounds("2027-01-01", b));
  });
  it("parseRange falls back to month", () => {
    assert.equal(parseRange("fy"), "fy");
    assert.equal(parseRange("nope"), "month");
    assert.equal(parseRange(undefined), "month");
    assert.equal(parseRange(["all", "x"]), "all");
  });
});
