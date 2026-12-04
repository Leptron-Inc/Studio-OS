import { phoneSearchDigits } from "@/lib/phone";

/**
 * PostgREST `or` filter for the search box. Characters that have meaning in
 * the filter syntax (, ( ) " \ : .) or in LIKE (% _ *) are stripped, so search
 * text can never change the query. Phone matches on digits only.
 */
export function searchFilter(raw: string): string | null {
  const text = raw.replace(/[,()"\\:.%_*]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const parts = ["name", "partner_name", "city", "email"].map((c) => `${c}.ilike.%${text}%`);
  const digits = phoneSearchDigits(raw);
  if (digits.length >= 4) parts.push(`phone.like.%${digits}%`);
  return parts.join(",");
}
