import assert from "node:assert/strict";
import test from "node:test";
import { addDays, istStamp, minusMinutes, todayIST } from "./dates.ts";

test("todayIST uses the Kolkata calendar day, not UTC", () => {
  assert.equal(todayIST(new Date("2026-12-07T20:00:00Z")), "2026-12-08"); // 01:30 IST next day
  assert.equal(todayIST(new Date("2026-12-07T10:00:00Z")), "2026-12-07");
});

test("addDays crosses month and year boundaries both ways", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-12-07", 0), "2026-12-07");
});

test("istStamp and minusMinutes", () => {
  assert.equal(istStamp("2026-12-07"), "2026-12-07T12:00:00+05:30");
  assert.equal(minusMinutes("10:00:00", 30), "09:30:00");
  assert.equal(minusMinutes("00:10:00", 30), "00:00:00");
});
