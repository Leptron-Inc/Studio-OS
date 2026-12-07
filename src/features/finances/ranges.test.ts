import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { inBounds, isRealDate, parseCustom, parseRange, rangeBounds } from "./ranges.ts";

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

describe("last month, last FY and custom", () => {
  it("last month, including the January rollover and leap February", () => {
    assert.deepEqual(rangeBounds("last_month", "2026-12-07"), { from: "2026-11-01", to: "2026-11-30", label: "Last month" });
    assert.deepEqual(rangeBounds("last_month", "2027-01-01"), { from: "2026-12-01", to: "2026-12-31", label: "Last month" });
    assert.deepEqual([rangeBounds("last_month", "2028-03-31").from, rangeBounds("last_month", "2028-03-31").to], ["2028-02-01", "2028-02-29"]);
  });
  it("last FY on both sides of 1 April", () => {
    assert.deepEqual(rangeBounds("last_fy", "2026-12-07"), { from: "2025-04-01", to: "2026-03-31", label: "FY 2025–26" });
    assert.deepEqual(rangeBounds("last_fy", "2026-04-01"), { from: "2025-04-01", to: "2026-03-31", label: "FY 2025–26" });
    assert.deepEqual(rangeBounds("last_fy", "2026-03-31"), { from: "2024-04-01", to: "2025-03-31", label: "FY 2024–25" });
    assert.equal(rangeBounds("fy", "2026-12-31").to, "2027-03-31");
    assert.equal(rangeBounds("fy", "2027-01-01").from, "2026-04-01");
  });
  it("custom is inclusive and falls back to this month without valid dates", () => {
    const c = rangeBounds("custom", "2026-12-07", { from: "2026-05-10", to: "2026-06-20" });
    assert.deepEqual([c.from, c.to], ["2026-05-10", "2026-06-20"]);
    assert.ok(inBounds("2026-05-10", c) && inBounds("2026-06-20", c) && !inBounds("2026-06-21", c));
    assert.equal(rangeBounds("custom", "2026-12-07").label, "This month");
  });
  it("parseCustom validates dates, order and length", () => {
    assert.deepEqual(parseCustom("2026-04-01", "2026-04-30"), { from: "2026-04-01", to: "2026-04-30" });
    assert.deepEqual(parseCustom("2026-04-01", "2026-04-01"), { from: "2026-04-01", to: "2026-04-01" });
    assert.equal(parseCustom("2026-05-01", "2026-04-30"), null);
    assert.equal(parseCustom("2026-02-30", "2026-03-01"), null);
    assert.equal(parseCustom("2026-1-1", "2026-03-01"), null);
    assert.equal(parseCustom(undefined, "2026-03-01"), null);
    assert.equal(parseCustom("2015-01-01", "2026-03-01"), null);
    assert.equal(parseCustom(["2026-04-01", "x"], ["2026-04-30"])?.to, "2026-04-30");
  });
  it("isRealDate", () => {
    assert.ok(isRealDate("2028-02-29"));
    assert.ok(!isRealDate("2027-02-29"));
    assert.ok(!isRealDate("26-01-01"));
  });
  it("parseRange knows the new ranges", () => {
    assert.equal(parseRange("last_fy"), "last_fy");
    assert.equal(parseRange("custom"), "custom");
    assert.equal(parseRange("nope"), "month");
  });
});
