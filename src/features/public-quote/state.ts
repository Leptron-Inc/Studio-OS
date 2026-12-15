import type { PublicQuote } from "./schemas";

type QuoteState = Pick<PublicQuote["quote"], "status" | "expired">;

/**
 * A quote is expired when the database says so for a live quote (`expired`, derived from valid_until), or when it is
 * stored as `expired`. The stored status alone used to show nothing at all, so the couple saw a page with no explanation.
 */
export function isQuoteExpired(q: QuoteState): boolean {
  return q.expired || q.status === "expired";
}

/** Accept and Request changes are offered only for a live quote the couple can still act on. */
export function canActOnQuote(q: QuoteState): boolean {
  return !isQuoteExpired(q) && (q.status === "sent" || q.status === "changes_requested");
}

/** "Prepared for X & Y" is dropped when the title already carries the couple's names. */
export function titleHasCouple(title: string, couple: string | null): boolean {
  if (!couple) return false;
  const t = title.toLowerCase();
  return couple.toLowerCase().split(/\s*&\s*/).every((n) => n.length > 0 && t.includes(n));
}
