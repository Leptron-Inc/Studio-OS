/**
 * A key the database uses to treat a repeated submit as the same receipt. Created in the
 * browser once per dialog open (and again only if the amount, date or method changes).
 * randomUUID needs a secure context; over plain http on a phone we fall back to random bytes.
 */
export function newIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Same details => same key (a retry after a lost response replays); changed details => a new key. */
export function keyFor(previous: { sig: string; key: string } | null, sig: string, make: () => string = newIdempotencyKey) {
  return previous && previous.sig === sig ? previous : { sig, key: make() };
}
