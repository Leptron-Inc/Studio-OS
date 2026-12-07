/**
 * The "All transactions" list: money in (receipts) and money out (expenses, crew payouts) in one
 * date-sorted list. Pure, so the merge and the page maths are unit-tested. No imports.
 */
export type TxType = "received" | "expense" | "payout";
export type Tx = {
  id: string;
  type: TxType;
  date: string; // YYYY-MM-DD, IST
  sortKey: string; // date + created time, to break ties newest first
  amount: number; // always positive; `type` says in or out
  project_id: string | null;
  project_name: string | null; // null = company level
  description: string;
  method: string | null;
  reference: string | null;
};

export const TX_LABELS: Record<TxType, string> = { received: "Received", expense: "Expense", payout: "Crew payout" };

/** Newest first; ties by sortKey, then id so the order never flips between page loads. */
export function compareTx(a: Tx, b: Tx): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.sortKey !== b.sortKey) return a.sortKey < b.sortKey ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * Each source gives its newest `page * size` rows; merging those and cutting out the page gives
 * exactly the page of the full merged list.
 */
export function mergeTxPage(sources: readonly (readonly Tx[])[], page: number, size: number): Tx[] {
  const all = sources.flat().sort(compareTx);
  return all.slice((page - 1) * size, page * size);
}

/** Money in minus money out for a list of rows. */
export function netOf(rows: readonly Pick<Tx, "type" | "amount">[]): number {
  return rows.reduce((sum, r) => sum + (r.type === "received" ? r.amount : -r.amount), 0);
}
