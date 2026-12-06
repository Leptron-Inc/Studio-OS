import type { AssignResult } from "../projects/crew/actions.ts";
import { UNASSIGNED as NONE } from "../projects/crew/constants.ts";

export { NONE };

export type AssignChoice =
  | { kind: "ignore" }
  | { kind: "clear" }
  | { kind: "assign"; memberId: string };

/**
 * Map what the slot select emitted to what the drawer should do.
 * - Only an explicit "Unassigned" on a slot that has someone clears it.
 * - Only an id of a member we actually listed assigns. Anything else is ignored, never turned into a clear.
 * - Re-picking the current value is a no-op (no write, no toast).
 */
export function resolveAssignChoice(value: string, currentId: string | null, knownIds: readonly string[]): AssignChoice {
  if (value === NONE) return currentId ? { kind: "clear" } : { kind: "ignore" };
  if (value === currentId) return { kind: "ignore" };
  return knownIds.includes(value) ? { kind: "assign", memberId: value } : { kind: "ignore" };
}

export type AssignOutcome =
  | { kind: "done"; message: string }
  | { kind: "confirm"; memberId: string; message: string }
  | { kind: "error"; message: string };

/** Map the server response to a UI outcome. A clash on a real member opens the confirm step; it is never a toast. */
export function resolveAssignOutcome(res: AssignResult, memberId: string | null, names: Record<string, string>): AssignOutcome {
  if (!res.ok) {
    if ("clash" in res && res.clash && memberId) return { kind: "confirm", memberId, message: res.error };
    return { kind: "error", message: res.error };
  }
  return { kind: "done", message: memberId ? `${names[memberId] ?? "Crew"} assigned` : "Slot cleared" };
}
