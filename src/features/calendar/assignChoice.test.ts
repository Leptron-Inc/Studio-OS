import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NONE, resolveAssignChoice, resolveAssignOutcome } from "./assignChoice.ts";

const IDS = ["a1", "n2", "z3"];

describe("resolveAssignChoice", () => {
  it("picking a member on an unassigned slot assigns that member (never clears)", () => {
    assert.deepEqual(resolveAssignChoice("n2", null, IDS), { kind: "assign", memberId: "n2" });
  });
  it("picking another member on an assigned slot reassigns", () => {
    assert.deepEqual(resolveAssignChoice("n2", "a1", IDS), { kind: "assign", memberId: "n2" });
  });
  it("Unassigned clears only when someone is assigned", () => {
    assert.deepEqual(resolveAssignChoice(NONE, "a1", IDS), { kind: "clear" });
  });
  it("Unassigned on an already-empty slot does nothing (no 'Slot cleared' toast)", () => {
    assert.deepEqual(resolveAssignChoice(NONE, null, IDS), { kind: "ignore" });
  });
  it("re-picking the current member does nothing", () => {
    assert.deepEqual(resolveAssignChoice("a1", "a1", IDS), { kind: "ignore" });
  });
  it("an unknown value is ignored, not treated as a clear", () => {
    assert.deepEqual(resolveAssignChoice("", null, IDS), { kind: "ignore" });
    assert.deepEqual(resolveAssignChoice("nope", "a1", IDS), { kind: "ignore" });
  });
});

describe("resolveAssignOutcome", () => {
  const names = { n2: "NAKUL" };
  it("clash response for a member opens the confirm step", () => {
    assert.deepEqual(resolveAssignOutcome({ ok: false, clash: true, error: "Booked." }, "n2", names), { kind: "confirm", memberId: "n2", message: "Booked." });
  });
  it("a plain error is an error", () => {
    assert.deepEqual(resolveAssignOutcome({ ok: false, error: "No." }, "n2", names), { kind: "error", message: "No." });
  });
  it("success names the member; a clear says 'Slot cleared'", () => {
    assert.deepEqual(resolveAssignOutcome({ ok: true }, "n2", names), { kind: "done", message: "NAKUL assigned" });
    assert.deepEqual(resolveAssignOutcome({ ok: true }, null, names), { kind: "done", message: "Slot cleared" });
  });
});
