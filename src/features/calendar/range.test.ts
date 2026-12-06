import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { todayIST } from "../../lib/dates.ts";
import {
  addMonths, endOfMonth, inMonth, isValidDate, monthGrid, monthTitle, nextDateAfter, parseAnchor,
  rangeFor, shiftAnchor, shortDay, weekRange, weekTitle, weekdayMon,
} from "./range.ts";

describe("dates", () => {
  it("validates real calendar dates", () => {
    assert.equal(isValidDate("2027-02-28"), true);
    assert.equal(isValidDate("2027-02-29"), false);
    assert.equal(isValidDate("2028-02-29"), true); // leap year
    assert.equal(isValidDate("2027-13-01"), false);
    assert.equal(isValidDate("27-1-1"), false);
  });
  it("weekday is Monday-based", () => {
    assert.equal(weekdayMon("2026-12-07"), 0); // Monday
    assert.equal(weekdayMon("2026-12-13"), 6); // Sunday
  });
  it("end of month handles February and 31-day months", () => {
    assert.equal(endOfMonth("2027-02-10"), "2027-02-28");
    assert.equal(endOfMonth("2028-02-10"), "2028-02-29");
    assert.equal(endOfMonth("2026-12-01"), "2026-12-31");
  });
  it("addMonths rolls the year both ways and lands on the 1st", () => {
    assert.equal(addMonths("2026-12-15", 1), "2027-01-01");
    assert.equal(addMonths("2027-01-31", -1), "2026-12-01");
    assert.equal(addMonths("2027-01-31", 1), "2027-02-01"); // no "31 Feb" overflow
  });
});

describe("monthGrid", () => {
  it("December 2026: Mon 30 Nov to Sun 3 Jan, 5 weeks", () => {
    const g = monthGrid("2026-12-06");
    assert.equal(g.from, "2026-11-30");
    assert.equal(g.to, "2027-01-03");
    assert.equal(g.weeks.length, 5);
    assert.ok(g.weeks.every((w) => w.length === 7));
  });
  it("a month starting on Monday and 28 days long is exactly 4 weeks (Feb 2027)", () => {
    const g = monthGrid("2027-02-15");
    assert.equal(g.weeks.length, 4);
    assert.equal(g.from, "2027-02-01");
    assert.equal(g.to, "2027-02-28");
  });
  it("a month can need 6 rows (May 2027 starts on Saturday)", () => assert.equal(monthGrid("2027-05-01").weeks.length, 6));
  it("inMonth greys out the spill-over days", () => {
    assert.equal(inMonth("2026-11-30", "2026-12-06"), false);
    assert.equal(inMonth("2026-12-31", "2026-12-06"), true);
  });
});

describe("week and navigation", () => {
  it("the week of Sunday 13 Dec starts on Monday 7 Dec", () => {
    const w = weekRange("2026-12-13");
    assert.equal(w.from, "2026-12-07");
    assert.equal(w.to, "2026-12-13");
    assert.equal(w.days.length, 7);
  });
  it("rangeFor matches the view", () => {
    assert.deepEqual(rangeFor("week", "2026-12-09"), { from: "2026-12-07", to: "2026-12-13" });
    assert.deepEqual(rangeFor("month", "2026-12-09"), { from: "2026-11-30", to: "2027-01-03" });
  });
  it("prev/next: month crosses years, week moves by 7 days", () => {
    assert.equal(shiftAnchor("month", "2026-12-06", 1), "2027-01-01");
    assert.equal(shiftAnchor("month", "2027-01-20", -1), "2026-12-01");
    assert.equal(shiftAnchor("week", "2026-12-30", 1), "2027-01-06");
    assert.equal(shiftAnchor("week", "2027-01-02", -1), "2026-12-26");
  });
  it("bad or missing anchors fall back to today", () => {
    assert.equal(parseAnchor(undefined, "2026-12-06"), "2026-12-06");
    assert.equal(parseAnchor("2026-02-31", "2026-12-06"), "2026-12-06");
    assert.equal(parseAnchor("banana", "2026-12-06"), "2026-12-06");
    assert.equal(parseAnchor("2027-03-01", "2026-12-06"), "2027-03-01");
  });
  it("opens on the IST month: 18:30 UTC on 31 Dec is already January in India", () => {
    assert.equal(monthGrid(todayIST(new Date("2026-12-31T18:29:00Z"))).month, "2026-12");
    assert.equal(monthGrid(todayIST(new Date("2026-12-31T18:30:00Z"))).month, "2027-01");
  });
});

describe("next event and labels", () => {
  it("finds the next date after the range, or null", () => {
    assert.equal(nextDateAfter(["2027-05-02", "2027-03-01", "2026-01-01"], "2027-01-03"), "2027-03-01");
    assert.equal(nextDateAfter(["2026-01-01"], "2027-01-03"), null);
    assert.equal(nextDateAfter([], "2027-01-03"), null);
  });
  it("titles", () => {
    assert.equal(monthTitle("2026-12-06"), "December 2026");
    assert.equal(weekTitle("2026-12-09"), "7 Dec – 13 Dec 2026");
    assert.equal(shortDay("2026-12-09"), "Wed, 9 Dec");
  });
});
