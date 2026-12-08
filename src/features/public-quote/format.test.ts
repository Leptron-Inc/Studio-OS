import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crewLabel } from "./format.ts";

describe("crewLabel", () => {
  it("one is singular", () => assert.equal(crewLabel("Drone Operator", 1), "1 Drone Operator"));
  it("many gets an s", () => assert.equal(crewLabel("Candid Photographer", 2), "2 Candid Photographers"));
  it("does not double an existing s", () => assert.equal(crewLabel("Assistants", 3), "3 Assistants"));
  it("puts the plural before a (full day) suffix", () => {
    assert.equal(crewLabel("Candid Photographer (full day)", 2), "2 Candid Photographers (full day)");
    assert.equal(crewLabel("Cinematographer (half day)", 1), "1 Cinematographer (half day)");
  });
});
