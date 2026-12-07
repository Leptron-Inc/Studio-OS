import assert from "node:assert/strict";
import test from "node:test";
import { createRequestSchema, parseRequestFilters } from "./schemas.ts";

const U1 = "11111111-1111-4111-8111-111111111111";

test("request schema: category list, description required", () => {
  assert.equal(createRequestSchema.safeParse({ project_id: U1, category: "album", description: "Add a photo" }).success, true);
  assert.equal(createRequestSchema.safeParse({ project_id: U1, category: "other", description: "  " }).success, false);
  assert.equal(createRequestSchema.safeParse({ project_id: U1, category: "banana", description: "x" }).success, false);
  assert.equal(createRequestSchema.safeParse({ project_id: U1, category: "photos", description: "x".repeat(4001) }).success, false);
});

test("request filters: pending is the default tab", () => {
  assert.equal(parseRequestFilters({}).tab, "pending");
  assert.equal(parseRequestFilters({ tab: "done" }).tab, "done");
  assert.equal(parseRequestFilters({ tab: "weird", page: "zzz" }).tab, "pending");
  assert.equal(parseRequestFilters({ page: "3" }).page, 3);
});
