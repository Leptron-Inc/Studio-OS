import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { financeHref, parseTab } from "./url.ts";

describe("finance URLs", () => {
  it("leaves defaults out", () => {
    assert.equal(financeHref("/app/finances", { tab: "projects", range: "month" }), "/app/finances");
    assert.equal(financeHref("/app/finances", { tab: "company", range: "fy", page: 2 }), "/app/finances?tab=company&range=fy&page=2");
  });
  it("carries a custom range", () => {
    assert.equal(
      financeHref("/app/finances/export", { tab: "transactions", range: "custom", custom: { from: "2026-04-01", to: "2026-04-30" } }),
      "/app/finances/export?tab=transactions&range=custom&from=2026-04-01&to=2026-04-30",
    );
  });
  it("parseTab falls back to by-project", () => {
    assert.equal(parseTab("company"), "company");
    assert.equal(parseTab("x"), "projects");
    assert.equal(parseTab(undefined), "projects");
  });
});
