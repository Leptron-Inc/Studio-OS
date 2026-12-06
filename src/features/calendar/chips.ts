/** Event chip state and ordering for the calendar. Pure. Money is never part of any of this. */

export type ChipState = "clash" | "missing" | "complete" | "empty";

/**
 * red = a crew member is double-booked · amber = some slots unassigned · green = all assigned
 * · grey = the event has no crew slots yet. A clash wins over everything else.
 */
export function chipState(input: { assigned: number; total: number; clash: boolean }): ChipState {
  if (input.clash) return "clash";
  if (input.total === 0) return "empty";
  return input.assigned >= input.total ? "complete" : "missing";
}

export const CHIP_LABEL: Record<ChipState, string> = {
  clash: "Crew clash",
  missing: "Crew missing",
  complete: "All crew assigned",
  empty: "No crew slots",
};

/** Same status colours as everywhere else: green done, amber pending, red problem, grey not started. */
export const CHIP_CLASS: Record<ChipState, string> = {
  clash: "border-status-red-fg/30 bg-status-red text-status-red-fg",
  missing: "border-status-amber-fg/30 bg-status-amber text-status-amber-fg",
  complete: "border-status-green-fg/30 bg-status-green text-status-green-fg",
  empty: "border-border bg-status-grey text-status-grey-fg",
};
export const DOT_CLASS: Record<ChipState, string> = {
  clash: "bg-status-red-fg",
  missing: "bg-status-amber-fg",
  complete: "bg-status-green-fg",
  empty: "bg-status-grey-fg",
};

type Sortable = { date: string; start_time: string | null; name: string };

/** Within a day: timed events first by start time, untimed after, then by name. */
export function byDayOrder<T extends Sortable>(a: T, b: T): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.start_time && b.start_time && a.start_time !== b.start_time) return a.start_time.localeCompare(b.start_time);
  if (!!a.start_time !== !!b.start_time) return a.start_time ? -1 : 1;
  return a.name.localeCompare(b.name);
}

export function groupByDate<T extends { date: string }>(items: readonly T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i]);
  return m;
}
