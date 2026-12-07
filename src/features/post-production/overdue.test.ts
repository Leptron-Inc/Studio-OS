import assert from "node:assert/strict";
import test from "node:test";
import { todayIST } from "../../lib/dates.ts";
import { isOverdue } from "./overdue.ts";

const TODAY = "2026-12-07";

test("overdue: before today and not done", () => {
  assert.equal(isOverdue({ status: "not_started", due_date: "2026-12-06" }, TODAY), true);
  assert.equal(isOverdue({ status: "in_progress", due_date: "2026-01-01" }, TODAY), true);
  assert.equal(isOverdue({ status: "review", due_date: "2026-12-06" }, TODAY), true);
});

test("overdue: due today or later is not overdue", () => {
  assert.equal(isOverdue({ status: "not_started", due_date: TODAY }, TODAY), false);
  assert.equal(isOverdue({ status: "not_started", due_date: "2026-12-08" }, TODAY), false);
});

test("overdue: done is never overdue; no date is never overdue", () => {
  assert.equal(isOverdue({ status: "done", due_date: "2020-01-01" }, TODAY), false);
  assert.equal(isOverdue({ status: "not_started", due_date: null }, TODAY), false);
});

test("overdue: the IST day boundary decides, not UTC", () => {
  // 18:29 UTC on 6 Dec is 23:59 IST on 6 Dec; one minute later it is 7 Dec IST.
  const justBefore = todayIST(new Date("2026-12-06T18:29:00Z"));
  const justAfter = todayIST(new Date("2026-12-06T18:30:00Z"));
  assert.equal(justBefore, "2026-12-06");
  assert.equal(justAfter, "2026-12-07");
  const d = { status: "in_progress", due_date: "2026-12-06" };
  assert.equal(isOverdue(d, justBefore), false); // due today at 23:59 IST
  assert.equal(isOverdue(d, justAfter), true); // overdue from IST midnight
});
