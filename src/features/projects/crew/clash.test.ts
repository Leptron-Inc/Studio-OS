import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clashMessage, describeConflict, groupByMember, type Conflict } from "./clash.ts";

const c = (p: Partial<Conflict>): Conflict => ({
  member_id: "m1", slot_id: "s1", other_event_id: "e1", other_event_name: "Sangeet", other_project_id: "p1",
  other_project_name: "Sharma Wedding", other_date: "2027-03-01", other_start: null, other_end: null, same_project: false, ...p,
});

describe("clash text", () => {
  it("names the project only when it is a different one", () => {
    assert.equal(describeConflict(c({})), "Sangeet · Sharma Wedding");
    assert.equal(describeConflict(c({ same_project: true })), "Sangeet");
  });
  it("shows the time range when known", () => {
    assert.equal(describeConflict(c({ same_project: true, other_start: "13:00:00", other_end: "18:00:00" })), "Sangeet, 13:00–18:00");
    assert.equal(describeConflict(c({ same_project: true, other_start: "13:00:00" })), "Sangeet, from 13:00");
  });
  it("builds one sentence for the warning and the confirm dialog", () => {
    assert.equal(clashMessage("Arjun", [c({}), c({ other_event_name: "Haldi", same_project: true })]),
      "Arjun is already booked that day: Sangeet · Sharma Wedding; Haldi.");
  });
});

describe("groupByMember", () => {
  it("groups conflict rows per member", () => {
    const g = groupByMember([c({ member_id: "a" }), c({ member_id: "b" }), c({ member_id: "a" })]);
    assert.equal(g.a?.length, 2);
    assert.equal(g.b?.length, 1);
  });
});
