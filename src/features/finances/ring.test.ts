import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { arcDash, categoryTotals, ringSegments } from "./ring.ts";

describe("categoryTotals", () => {
  it("sums per category, biggest first, drops zero / invalid", () => {
    const t = categoryTotals([
      { category: "travel", amount: 100 },
      { category: "food", amount: "250" },
      { category: "travel", amount: 50 },
      { category: "rent", amount: 0 },
      { category: "album", amount: "x" },
    ]);
    assert.deepEqual(t, [{ key: "food", amount: 250 }, { key: "travel", amount: 150 }]);
  });
});

describe("ringSegments", () => {
  it("is empty with no spend", () => assert.deepEqual(ringSegments([]), []));
  it("keeps up to 4 categories as they are", () => {
    const s = ringSegments([{ key: "a", amount: 50 }, { key: "b", amount: 30 }, { key: "c", amount: 20 }]);
    assert.deepEqual(s.map((x) => x.key), ["a", "b", "c"]);
    assert.equal(s[0]!.share, 0.5);
  });
  it("merges the tail into everything_else when there are more than 4", () => {
    const s = ringSegments([{ key: "a", amount: 40 }, { key: "b", amount: 30 }, { key: "c", amount: 15 }, { key: "d", amount: 10 }, { key: "e", amount: 5 }]);
    assert.deepEqual(s.map((x) => x.key), ["a", "b", "c", "everything_else"]);
    assert.equal(s[3]!.amount, 15);
    assert.ok(Math.abs(s.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
  });
});

describe("arcDash", () => {
  it("visible + gap = circumference, share clamped", () => {
    const [v, g] = arcDash(0.25, 10);
    assert.ok(Math.abs(v + g - 2 * Math.PI * 10) < 1e-9);
    assert.ok(Math.abs(v - Math.PI * 5) < 1e-9);
    assert.equal(arcDash(2, 10)[1], 0);
    assert.equal(arcDash(-1, 10)[0], 0);
  });
});
