import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { byDayOrder, chipState, groupByDate } from "./chips.ts";

describe("chipState", () => {
  it("green when every slot is assigned", () => assert.equal(chipState({ assigned: 3, total: 3, clash: false }), "complete"));
  it("amber when some are missing", () => assert.equal(chipState({ assigned: 1, total: 3, clash: false }), "missing"));
  it("amber when none are assigned", () => assert.equal(chipState({ assigned: 0, total: 2, clash: false }), "missing"));
  it("grey when there are no slots", () => assert.equal(chipState({ assigned: 0, total: 0, clash: false }), "empty"));
  it("red wins over green and amber", () => {
    assert.equal(chipState({ assigned: 3, total: 3, clash: true }), "clash");
    assert.equal(chipState({ assigned: 0, total: 3, clash: true }), "clash");
  });
});

describe("ordering", () => {
  const e = (name: string, start_time: string | null, date = "2027-03-01") => ({ name, start_time, date });
  it("timed events by start time, untimed after, then by name", () => {
    const sorted = [e("Zeta", null), e("Late", "18:00:00"), e("Alpha", null), e("Early", "09:00:00")].sort(byDayOrder);
    assert.deepEqual(sorted.map((x) => x.name), ["Early", "Late", "Alpha", "Zeta"]);
  });
  it("dates first", () => assert.deepEqual([e("B", null, "2027-03-02"), e("A", null, "2027-03-01")].sort(byDayOrder).map((x) => x.name), ["A", "B"]));
  it("groups by date", () => {
    const g = groupByDate([e("A", null, "2027-03-01"), e("B", null, "2027-03-02"), e("C", null, "2027-03-01")]);
    assert.deepEqual(g.get("2027-03-01")?.map((x) => x.name), ["A", "C"]);
    assert.equal(g.get("2027-03-03"), undefined);
  });
});
