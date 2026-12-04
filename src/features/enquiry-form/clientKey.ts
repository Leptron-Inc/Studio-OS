import "server-only";
import { createHmac } from "node:crypto";

/**
 * Visitor IP as seen by Vercel. x-forwarded-for's first entry is the client
 * (Vercel overwrites the header, so it can't be spoofed through it); x-real-ip
 * is the fallback. Locally both may be missing.
 */
export function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || null;
}

/**
 * Rate-limit key for submit_enquiry: HMAC-SHA256 of the IP, so raw IPs are
 * never stored and can't be recovered by hashing every IPv4 address.
 * Null (only the per-studio cap applies) if the secret or the IP is missing.
 */
export function rateLimitKey(h: Headers): string | null {
  const secret = process.env.RATE_LIMIT_SECRET;
  const ip = clientIp(h);
  if (!secret) {
    console.error("RATE_LIMIT_SECRET is not set: enquiry per-IP limit is off");
    return null;
  }
  if (!ip) return null;
  return createHmac("sha256", secret).update(ip).digest("base64url");
}
