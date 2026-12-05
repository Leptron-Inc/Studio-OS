import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { benchByRole, moveItem, sortForAssignment, type Assignable } from "./sort.ts";

const m = (id: string, type: Assignable["member_type"], priority = 0, role: string | null = null): Assignable & { active: boolean } => ({
  id, name: id, member_type: type, priority, default_crew_role_id: role, active: true,
});

describe("sortForAssignment", () => {
  it("puts in-house first, then freelancers by priority", () => {
    const list = [m("F2", "freelancer", 2), m("zed", "in_house"), m("F1", "freelancer", 1), m("amy", "in_house")];
    assert.deepEqual(sortForAssignment(list, null).map((x) => x.id), ["amy", "zed", "F1", "F2"]);
  });
  it("within a group, people with the slot's crew role come first", () => {
    const list = [m("amy", "in_house", 0, "video"), m("bob", "in_house", 0, "photo"), m("F1", "freelancer", 1, "video"), m("F2", "freelancer", 2, "photo")];
    assert.deepEqual(sortForAssignment(list, "photo").map((x) => x.id), ["bob", "amy", "F2", "F1"]);
  });
  it("does not change the input", () => {
    const list = [m("b", "freelancer", 2), m("a", "freelancer", 1)];
    sortForAssignment(list, null);
    assert.deepEqual(list.map((x) => x.id), ["b", "a"]);
  });
});

describe("benchByRole", () => {
  it("lists only active freelancers with that role, in priority order, skipping empty roles", () => {
    const roles = [{ id: "photo", name: "Photographer" }, { id: "video", name: "Videographer" }];
    const members = [
      m("p2", "freelancer", 2, "photo"), m("p1", "freelancer", 1, "photo"), m("inh", "in_house", 0, "photo"),
      { ...m("gone", "freelancer", 0, "photo"), active: false },
    ];
    const bench = benchByRole(members, roles);
    assert.equal(bench.length, 1);
    assert.deepEqual(bench[0]?.members.map((x) => x.id), ["p1", "p2"]);
  });
});

describe("moveItem", () => {
  it("moves up and down", () => {
    assert.deepEqual(moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
    assert.deepEqual(moveItem(["a", "b", "c"], 2, 1), ["a", "c", "b"]);
  });
  it("ignores out-of-range moves", () => assert.deepEqual(moveItem(["a", "b"], 0, 5), ["a", "b"]));
});
