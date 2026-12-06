import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { payoutFlag, suggestPayouts, totalAmount, type PayoutLite, type SlotLite } from "./payouts.ts";

const slot = (p: Partial<SlotLite> & { id: string }): SlotLite => ({ team_member_id: "m1", rate: 5000, label: "Candid #1", ...p });
const payout = (p: Partial<PayoutLite> & { id: string }): PayoutLite => ({
  team_member_id: "m1", event_crew_id: "s1", amount: 5000, status: "pending", ...p,
});

describe("suggestPayouts", () => {
  it("suggests one per assigned slot at the slot's rate", () => {
    const out = suggestPayouts([slot({ id: "s1" }), slot({ id: "s2", team_member_id: "m2", rate: 3000 })], []);
    assert.deepEqual(out.map((s) => [s.slot_id, s.team_member_id, s.amount]), [["s1", "m1", 5000], ["s2", "m2", 3000]]);
  });
  it("skips unassigned slots, missing and zero rates", () => {
    assert.equal(suggestPayouts([slot({ id: "s1", team_member_id: null }), slot({ id: "s2", rate: null }), slot({ id: "s3", rate: 0 })], []).length, 0);
  });
  it("skips a slot + member that already has a payout (any status)", () => {
    assert.equal(suggestPayouts([slot({ id: "s1" })], [payout({ id: "p1", status: "paid" })]).length, 0);
  });
  it("suggests the new member after a reassign, and leaves the old payout alone", () => {
    const out = suggestPayouts([slot({ id: "s1", team_member_id: "m2" })], [payout({ id: "p1" })]);
    assert.deepEqual(out.map((s) => s.team_member_id), ["m2"]);
  });
});

describe("payoutFlag", () => {
  const slots = new Map([["s1", slot({ id: "s1" })]]);
  it("is null when the slot, member and rate still match", () => assert.equal(payoutFlag(payout({ id: "p1" }), slots), null));
  it("flags a reassigned slot, naming the new member", () => {
    const m = new Map([["s1", slot({ id: "s1", team_member_id: "m2" })]]);
    assert.deepEqual(payoutFlag(payout({ id: "p1" }), m), { kind: "reassigned", nowMemberId: "m2" });
  });
  it("flags a slot that is now empty", () => {
    const m = new Map([["s1", slot({ id: "s1", team_member_id: null })]]);
    assert.deepEqual(payoutFlag(payout({ id: "p1" }), m), { kind: "reassigned", nowMemberId: null });
  });
  it("flags a deleted slot (link cleared, or slot missing)", () => {
    assert.deepEqual(payoutFlag(payout({ id: "p1", event_crew_id: null }), slots), { kind: "slot_removed" });
    assert.deepEqual(payoutFlag(payout({ id: "p1", event_crew_id: "gone" }), slots), { kind: "slot_removed" });
  });
  it("notes a rate change on a pending payout only", () => {
    const m = new Map([["s1", slot({ id: "s1", rate: 9000 })]]);
    assert.deepEqual(payoutFlag(payout({ id: "p1" }), m), { kind: "rate_changed", nowRate: 9000 });
    assert.equal(payoutFlag(payout({ id: "p1", status: "paid" }), m), null);
  });
});

describe("totalAmount", () => {
  it("adds amounts", () => assert.equal(totalAmount([{ amount: 7000 }, { amount: 9000 }]), 16000));
});
