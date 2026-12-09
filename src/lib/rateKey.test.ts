import assert from "node:assert/strict";
import { test } from "node:test";
import { clientIpFrom, hmacKey } from "./rateKey.ts";

const headers = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

test("clientIpFrom: first x-forwarded-for entry wins, trimmed", () => {
  assert.equal(clientIpFrom(headers({ "x-forwarded-for": " 203.0.113.9 , 10.0.0.1" })), "203.0.113.9");
});
test("clientIpFrom: falls back to x-real-ip", () => {
  assert.equal(clientIpFrom(headers({ "x-real-ip": "198.51.100.4" })), "198.51.100.4");
});
test("clientIpFrom: null when no header (the 'unknown' bucket case)", () => {
  assert.equal(clientIpFrom(headers({})), null);
  assert.equal(clientIpFrom(headers({ "x-forwarded-for": "" })), null);
});
test("hmacKey: stable, secret-dependent, not the raw IP", () => {
  const a = hmacKey("203.0.113.9", "s1");
  assert.equal(a, hmacKey("203.0.113.9", "s1"));
  assert.notEqual(a, hmacKey("203.0.113.9", "s2"));
  assert.notEqual(a, hmacKey("203.0.113.10", "s1"));
  assert.ok(a && !a.includes("203.0.113.9") && /^[A-Za-z0-9_-]{43}$/.test(a));
});
test("hmacKey: null when the IP or the secret is missing", () => {
  assert.equal(hmacKey(null, "s1"), null);
  assert.equal(hmacKey("203.0.113.9", undefined), null);
  assert.equal(hmacKey("203.0.113.9", ""), null);
});
