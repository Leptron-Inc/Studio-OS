import assert from "node:assert/strict";
import test from "node:test";
import { footageProgress } from "./progress.ts";
import { recordFootageSchema } from "./schemas.ts";

test("footage progress counts recorded slots", () => {
  assert.deepEqual(footageProgress([]), { recorded: 0, total: 0, percent: 0 });
  assert.deepEqual(footageProgress([{ recorded: true }, { recorded: false }, { recorded: true }]), { recorded: 2, total: 3, percent: 67 });
  assert.equal(footageProgress(Array.from({ length: 14 }, (_, i) => ({ recorded: i < 12 }))).recorded, 12);
  assert.equal(footageProgress([{ recorded: true }]).percent, 100);
});

test("footage schema: lengths", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(recordFootageSchema.safeParse({ id, recorded: true, storage_location: "SSD 1", remark: "2 cards" }).success, true);
  assert.equal(recordFootageSchema.safeParse({ id, recorded: true, storage_location: "x".repeat(121) }).success, false);
  assert.equal(recordFootageSchema.safeParse({ id, recorded: true, remark: "x".repeat(501) }).success, false);
  assert.equal(recordFootageSchema.safeParse({ id: "x", recorded: true }).success, false);
});
