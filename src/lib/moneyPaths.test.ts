import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isMoneyPath } from "./moneyPaths.ts";

describe("isMoneyPath", () => {
  it("covers finances, its export, and project Payments and Expenses", () => {
    for (const p of ["/app/finances", "/app/finances/", "/app/finances/export", "/app/projects/abc-123/payments", "/app/projects/abc/expenses/", "/app/projects/abc/payments/x", "/app/enquiries/import", "/app/enquiries/import/"]) {
      assert.ok(isMoneyPath(p), p);
    }
  });
  it("leaves everything else alone", () => {
    for (const p of ["/app", "/app/projects", "/app/projects/abc", "/app/projects/abc/crew", "/app/projects/abc/deliverables", "/app/finances-old", "/app/enquiries", "/app/enquiries/import-old", "/app/calendar", "/q/abc", "/p/abc/payments"]) {
      assert.ok(!isMoneyPath(p), p);
    }
  });
});
