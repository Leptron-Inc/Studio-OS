import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clock, dayMarkers, dayPercent, distinctCrew, istMinutes, nextDelivery, nextEvent } from "./pulse.ts";

describe("studio pulse helpers", () => {
  it("clock: 24h time to 12h", () => {
    assert.equal(clock("16:30:00"), "4:30 PM");
    assert.equal(clock("00:05:00"), "12:05 AM");
    assert.equal(clock("12:00:00"), "12:00 PM");
  });
  it("istMinutes reads the Kolkata clock, not the server's", () => {
    assert.equal(istMinutes(new Date("2026-12-13T00:00:00Z")), 5 * 60 + 30);
    assert.equal(istMinutes(new Date("2026-12-13T18:29:00Z")), 23 * 60 + 59);
  });
  it("dayPercent: 06:00 to 24:00, clamped", () => {
    assert.equal(dayPercent(6 * 60), 0);
    assert.equal(dayPercent(15 * 60), 50);
    assert.equal(dayPercent(24 * 60), 100);
    assert.equal(dayPercent(3 * 60), 0);
  });
  const ev = (date: string, start_time: string | null) => ({ date, start_time });
  it("nextEvent: a shoot in progress is still next; a finished one is not", () => {
    const list = [ev("2026-12-13", "09:00:00"), ev("2026-12-14", "10:00:00")];
    assert.equal(nextEvent(list, "2026-12-13", 10 * 60), list[0]);
    assert.equal(nextEvent(list, "2026-12-13", 13 * 60), list[1]);
    assert.equal(nextEvent([ev("2026-12-13", null)], "2026-12-13", 23 * 60)?.date, "2026-12-13");
    assert.equal(nextEvent([], "2026-12-13", 0), null);
  });
  it("dayMarkers: only today, untimed flagged", () => {
    const m = dayMarkers([{ name: "Haldi", date: "2026-12-13", start_time: "09:00:00" }, { name: "Sangeet", date: "2026-12-13", start_time: null }, { name: "Later", date: "2026-12-14", start_time: "09:00:00" }], "2026-12-13");
    assert.equal(m.length, 2);
    assert.equal(m[0].timed, true);
    assert.equal(m[1].timed, false);
  });
  it("nextDelivery: earliest not-done from today; overdue and done are skipped", () => {
    const rows = [
      { name: "Old", status: "in_progress", due_date: "2026-12-01", projects: { name: "A" } },
      { name: "Done", status: "done", due_date: "2026-12-14", projects: { name: "A" } },
      { name: "Film", status: "review", due_date: "2026-12-20", projects: [{ name: "B" }] },
      { name: "Album", status: "not_started", due_date: "2026-12-18", projects: { name: "C" } },
    ];
    assert.deepEqual(nextDelivery(rows, "2026-12-13"), { name: "Album", project: "C", due_date: "2026-12-18" });
    assert.equal(nextDelivery([], "2026-12-13"), null);
  });
  it("distinctCrew counts a person on two events once", () => {
    assert.equal(distinctCrew([{ crew_member_ids: ["a", "b"] }, { crew_member_ids: ["b", "c"] }]), 3);
  });
});
