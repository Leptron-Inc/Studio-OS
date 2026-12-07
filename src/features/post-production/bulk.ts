/** One bulk call may touch at most this many rows (the page size is 50). */
export const BULK_MAX = 100;

export type BulkOutcome = { kind: "all" | "partial" | "none"; text: string };

/**
 * Plain-words result of a bulk change. The change itself is one atomic statement, so a row is
 * skipped only when it no longer exists or is no longer visible (deleted, or moved out of reach
 * since the page loaded), never because of a half-applied write.
 */
export function bulkOutcome(requested: number, updated: number, noun = "deliverable"): BulkOutcome {
  const s = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  if (updated <= 0) return { kind: "none", text: `Nothing was updated. The ${noun}s may have been removed; refresh and try again.` };
  if (updated >= requested) return { kind: "all", text: `Updated ${s(updated)}.` };
  return { kind: "partial", text: `Updated ${updated} of ${requested}. ${requested - updated} skipped (removed since the page loaded).` };
}
