import "server-only";
import { clientIpFrom, hmacKey } from "@/lib/rateKey";

/** Visitor IP as seen by Vercel (see src/lib/rateKey.ts). */
export function clientIp(h: Headers): string | null {
  return clientIpFrom(h);
}

/**
 * Rate-limit key for the portal and the public pages: HMAC-SHA256 of the IP, so raw IPs are
 * never stored. Null (only the per-token / per-slug limits and the shared "unknown" bucket
 * apply) if the secret or the IP is missing.
 */
export function rateLimitKey(h: Headers): string | null {
  if (!process.env.RATE_LIMIT_SECRET) {
    console.error("RATE_LIMIT_SECRET is not set: per-IP rate limit is off");
    return null;
  }
  return hmacKey(clientIp(h), process.env.RATE_LIMIT_SECRET);
}
