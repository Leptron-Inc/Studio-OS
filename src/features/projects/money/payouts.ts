/**
 * Crew payouts. A payout is a snapshot (member + amount) taken from a slot's rate when it is
 * created; later rate changes or reassignments never alter it. These pure helpers decide what
 * to suggest and what to flag. No imports (node --test).
 */

export type SlotLite = {
  id: string;
  team_member_id: string | null;
  /** event_crew_private.rate, whole rupees; null when unknown */
  rate: number | null;
  label: string;
};
export type PayoutLite = {
  id: string;
  team_member_id: string | null;
  event_crew_id: string | null;
  amount: number;
  status: "pending" | "paid";
};

export type Suggestion = { slot_id: string; team_member_id: string; amount: number; label: string };

/** One suggestion per assigned slot with a rate, unless that slot + member already has a payout. */
export function suggestPayouts(slots: readonly SlotLite[], payouts: readonly PayoutLite[]): Suggestion[] {
  const have = new Set(payouts.filter((p) => p.event_crew_id && p.team_member_id).map((p) => `${p.event_crew_id}|${p.team_member_id}`));
  return slots.flatMap((s) =>
    s.team_member_id && s.rate !== null && s.rate > 0 && !have.has(`${s.id}|${s.team_member_id}`)
      ? [{ slot_id: s.id, team_member_id: s.team_member_id, amount: s.rate, label: s.label }]
      : [],
  );
}

export type PayoutFlag =
  | { kind: "reassigned"; nowMemberId: string | null }
  | { kind: "slot_removed" }
  | { kind: "rate_changed"; nowRate: number };

/**
 * Why a payout may need a look:
 *  - reassigned: the slot now belongs to someone else (the payout stays with the original member)
 *  - slot_removed: the slot was deleted (the payout is kept as a snapshot)
 *  - rate_changed: the slot's rate differs from the amount (informational; the payout is unchanged)
 * Paid payouts are history, so they are only flagged when the slot was reassigned or removed.
 */
export function payoutFlag(payout: PayoutLite, slotsById: ReadonlyMap<string, SlotLite>): PayoutFlag | null {
  if (!payout.event_crew_id) return { kind: "slot_removed" };
  const slot = slotsById.get(payout.event_crew_id);
  if (!slot) return { kind: "slot_removed" };
  if (slot.team_member_id !== payout.team_member_id) return { kind: "reassigned", nowMemberId: slot.team_member_id };
  if (payout.status === "pending" && slot.rate !== null && slot.rate !== payout.amount) return { kind: "rate_changed", nowRate: slot.rate };
  return null;
}

/** Sum of whole-rupee amounts. */
export function totalAmount(items: readonly { amount: number }[]): number {
  return items.reduce((t, i) => t + i.amount, 0);
}
