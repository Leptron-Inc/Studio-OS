import type { Database } from "@/lib/database.types";

export type QuoteStatus = Database["public"]["Enums"]["quote_status"];
/** What the studio sees: the stored status plus "viewed" and a derived "expired". */
export type QuoteDisplayStatus = QuoteStatus | "viewed";

/**
 * draft · sent · viewed (sent + opened) · changes requested · accepted · expired
 * (open quotes past valid_until; the database status stays as it was).
 */
export function quoteDisplayStatus(
  q: { status: QuoteStatus; viewed_at: string | null; valid_until: string | null },
  todayIST: string,
): QuoteDisplayStatus {
  const open = q.status === "sent" || q.status === "changes_requested";
  if (open && q.valid_until && q.valid_until < todayIST) return "expired";
  if (q.status === "sent" && q.viewed_at) return "viewed";
  return q.status;
}

export { EVENT_NAME_CHIPS } from "@/features/settings/schemas";

export const QUOTE_VALID_DAYS = 14;
