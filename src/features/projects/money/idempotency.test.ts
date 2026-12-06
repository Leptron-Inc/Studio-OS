import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keyFor, newIdempotencyKey } from "./idempotency.ts";

describe("idempotency keys", () => {
  it("makes keys the database accepts (8-80 chars) that differ each time", () => {
    const a = newIdempotencyKey();
    const b = newIdempotencyKey();
    assert.ok(a.length >= 8 && a.length <= 80);
    assert.notEqual(a, b);
  });
  it("keeps the key on a retry with the same details", () => {
    const first = keyFor(null, "5000|2026-12-06|upi", () => "key-one-aaaa");
    const retry = keyFor(first, "5000|2026-12-06|upi", () => "key-two-bbbb");
    assert.equal(retry.key, "key-one-aaaa");
  });
  it("makes a new key when the details change", () => {
    const first = keyFor(null, "5000|2026-12-06|upi", () => "key-one-aaaa");
    const next = keyFor(first, "6000|2026-12-06|upi", () => "key-two-bbbb");
    assert.equal(next.key, "key-two-bbbb");
  });
});
