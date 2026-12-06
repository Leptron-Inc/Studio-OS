import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { exportFilename, exportRange } from "./range.ts";
import { EXPORT_HEADER, exportCsv, exportRows, type ExportEvent } from "./exportRows.ts";

const names = new Map([["m1", "NAKUL"], ["m2", "Arjun, Jr."]]);
const ev = (p: Partial<ExportEvent> = {}): ExportEvent => ({
  name: "Haldi", date: "2027-03-10", start_time: "10:00:00", end_time: "14:00:00", venue: "Taj Lake Palace", city: "Udaipur",
  project: { name: "Sharma Wedding", status: "active" },
  slots: [{ slot_label: "Candid A1", team_member_id: "m1" }, { slot_label: "Candid A2", team_member_id: null }],
  assigned: 1, total: 2, state: "missing", ...p,
});

describe("export columns", () => {
  it("is exactly the 12 approved columns, in order", () =>
    assert.deepEqual([...EXPORT_HEADER], ["Date", "Start time", "End time", "Event", "Project", "Project status", "Venue", "City", "Crew status", "Slots assigned", "Slots total", "Assigned crew"]));
  it("every row has 12 cells", () => assert.ok(exportRows([ev(), ev({ state: "clash" })], names).every((r) => r.length === 12)));
  it("has no money, client or contact words in the header", () => assert.doesNotMatch(EXPORT_HEADER.join(" "), /rate|amount|payment|price|₹|client|phone|email/i));
});

describe("export rows", () => {
  const [, row] = exportRows([ev()], names);
  it("formats a row", () =>
    assert.deepEqual(row, ["2027-03-10", "10:00", "14:00", "Haldi", "Sharma Wedding", "active", "Taj Lake Palace", "Udaipur", "Crew missing", "1", "2", "Candid A1: NAKUL; Candid A2: unassigned"]));
  it("maps every crew state", () => {
    const label = (state: ExportEvent["state"]) => exportRows([ev({ state })], names)[1][8];
    assert.deepEqual(["clash", "missing", "complete", "empty"].map((s) => label(s as ExportEvent["state"])), ["Clash", "Crew missing", "All assigned", "No slots"]);
  });
  it("copes with missing times, venue and slots", () => {
    const r = exportRows([ev({ start_time: null, end_time: null, venue: null, city: null, slots: [], assigned: 0, total: 0, state: "empty" })], names)[1];
    assert.deepEqual([r[1], r[2], r[6], r[7], r[11]], ["", "", "", "", ""]);
  });
  it("neutralises formulas in names and quotes commas", () => {
    const csv = exportCsv([ev({ name: "=HYPERLINK(\"http://x\")", project: { name: "\t@evil", status: "active" }, slots: [{ slot_label: "S", team_member_id: "m2" }] })], names);
    assert.match(csv, /,"'=HYPERLINK\(""http:\/\/x""\)",/);
    assert.match(csv, /,'\t@evil,/);
    assert.match(csv, /"S: Arjun, Jr\."/);
    assert.ok(csv.startsWith("\uFEFFDate,"));
  });
});

describe("export range and filename", () => {
  it("month = the month's own days", () => assert.deepEqual(exportRange("month", "2027-02-15"), { from: "2027-02-01", to: "2027-02-28" }));
  it("week = Monday to Sunday", () => assert.deepEqual(exportRange("week", "2026-12-09"), { from: "2026-12-07", to: "2026-12-13" }));
  it("names the file calendar-YYYY-MM.csv", () => assert.equal(exportFilename("month", "2027-03-10"), "calendar-2027-03.csv"));
  it("names a week file after its Monday", () => assert.equal(exportFilename("week", "2026-12-09"), "calendar-2026-12-07-week.csv"));
});
