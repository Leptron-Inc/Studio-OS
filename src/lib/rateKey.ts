/**
 * Pure helpers (no server-only import, so node:test can load them).
 * The visitor IP as seen by Vercel: x-forwarded-for's first entry is the client (Vercel overwrites the
 * header, so a visitor can't spoof it); x-real-ip is the fallback. Locally both may be missing.
 */
import { createHmac } from "node:crypto";

export function clientIpFrom(h: { get(name: string): string | null }): string | null {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || null;
}

/**
 * HMAC-SHA256 of the IP with the secret, base64url, so raw IPs are never stored and can't be
 * recovered by hashing every IPv4 address. Null when the IP or the secret is missing: the database
 * then uses its shared "unknown" bucket (4x the per-IP number) plus the per-token / per-slug limits.
 */
export function hmacKey(ip: string | null, secret: string | undefined): string | null {
  if (!ip || !secret) return null;
  return createHmac("sha256", secret).update(ip).digest("base64url");
}
