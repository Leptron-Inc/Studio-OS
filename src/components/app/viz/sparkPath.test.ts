import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sparkPath } from "./sparkPath.ts";

describe("sparkPath", () => {
  it("is empty for fewer than two points", () => {
    assert.equal(sparkPath([], 100, 20, 2), "");
    assert.equal(sparkPath([5], 100, 20, 2), "");
  });
  it("starts at the left pad and ends at the right pad; high values sit higher (smaller y)", () => {
    const d = sparkPath([0, 10], 100, 20, 2);
    assert.equal(d, "M2.0 18.0 L98.0 2.0");
  });
  it("a flat series is a centred line", () => {
    assert.equal(sparkPath([3, 3, 3], 100, 20, 0), "M0.0 10.0 L50.0 10.0 L100.0 10.0");
  });
});
