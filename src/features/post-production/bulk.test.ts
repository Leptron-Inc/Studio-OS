import assert from "node:assert/strict";
import test from "node:test";
import { bulkOutcome } from "./bulk.ts";
import { bulkSchema, deliverablePatchSchema, galleryUrlSchema, createDeliverableSchema, parseDeliverableFilters } from "./schemas.ts";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

test("bulk outcome: all, partial, none", () => {
  assert.deepEqual(bulkOutcome(3, 3), { kind: "all", text: "Updated 3 deliverables." });
  assert.deepEqual(bulkOutcome(1, 1), { kind: "all", text: "Updated 1 deliverable." });
  assert.equal(bulkOutcome(10, 8).kind, "partial");
  assert.match(bulkOutcome(10, 8).text, /Updated 8 of 10\. 2 skipped/);
  assert.equal(bulkOutcome(4, 0).kind, "none");
});

test("bulk schema: ids required, capped at 100, one change kind", () => {
  assert.equal(bulkSchema.safeParse({ ids: [], change: { status: "done" } }).success, false);
  assert.equal(bulkSchema.safeParse({ ids: Array.from({ length: 101 }, () => U1), change: { status: "done" } }).success, false);
  assert.equal(bulkSchema.safeParse({ ids: [U1, U2], change: { status: "review" } }).success, true);
  assert.equal(bulkSchema.safeParse({ ids: [U1], change: { assigned_to: null } }).success, true);
  assert.equal(bulkSchema.safeParse({ ids: [U1], change: { status: "review", assigned_to: U2 } }).success, false);
  assert.equal(bulkSchema.safeParse({ ids: [U1], change: { due_date: "2026-01-01" } }).success, false);
  assert.equal(bulkSchema.safeParse({ ids: ["nope"], change: { status: "done" } }).success, false);
  assert.equal(bulkSchema.safeParse({ ids: [U1], change: { status: "published" } }).success, false);
});

test("gallery link: http(s) only, empty clears", () => {
  assert.equal(galleryUrlSchema.parse("https://example.com/g/1"), "https://example.com/g/1");
  assert.equal(galleryUrlSchema.parse("  http://example.com "), "http://example.com");
  assert.equal(galleryUrlSchema.parse("   "), null);
  for (const bad of ["javascript:alert(1)", "ftp://x.com/a", "example.com/a", "data:text/html,hi", "//example.com"]) {
    assert.equal(galleryUrlSchema.safeParse(bad).success, false, bad);
  }
  assert.equal(galleryUrlSchema.safeParse("https://x.com/" + "a".repeat(2000)).success, false);
});

test("patch schema: known fields only, at least one", () => {
  assert.equal(deliverablePatchSchema.safeParse({}).success, false);
  assert.equal(deliverablePatchSchema.safeParse({ completed_at: "2026-01-01" }).success, false);
  assert.equal(deliverablePatchSchema.safeParse({ status: "done", due_date: null, assigned_to: null }).success, true);
  assert.equal(deliverablePatchSchema.safeParse({ due_date: "7 Dec 2026" }).success, false);
  assert.equal(deliverablePatchSchema.safeParse({ name: "   " }).success, false);
  assert.equal(deliverablePatchSchema.parse({ gallery_url: "" }).gallery_url, null);
});

test("create deliverable: needs a project and a name", () => {
  assert.equal(createDeliverableSchema.safeParse({ project_id: U1, name: "Album" }).success, true);
  assert.equal(createDeliverableSchema.safeParse({ project_id: U1, name: " " }).success, false);
  assert.equal(createDeliverableSchema.safeParse({ project_id: "x", name: "Album" }).success, false);
});

test("filters: junk falls back to defaults", () => {
  const f = parseDeliverableFilters({ status: "bogus", sort: "weird", page: "-4", project: "not-a-uuid", scope: "all" });
  assert.equal(f.status, undefined);
  assert.equal(f.sort, "due");
  assert.equal(f.page, 1);
  assert.equal(f.project, undefined);
  assert.equal(f.scope, "all");
  assert.equal(parseDeliverableFilters({}).scope, "active");
  assert.equal(parseDeliverableFilters({ scope: "x" }).scope, "active");
  assert.equal(parseDeliverableFilters({ assignee: "none" }).assignee, "none");
});
