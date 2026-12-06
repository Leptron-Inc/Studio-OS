/**
 * The calendar CSV: one row per event. Exactly these 12 columns and nothing else: no money, no
 * client details, no phone numbers or email addresses. Pure (no I/O); the export route feeds it.
 */
import type { ChipState } from "./chips.ts";
import { toCsv } from "./csv.ts";

export const EXPORT_HEADER = [
  "Date",
  "Start time",
  "End time",
  "Event",
  "Project",
  "Project status",
  "Venue",
  "City",
  "Crew status",
  "Slots assigned",
  "Slots total",
  "Assigned crew",
] as const;

export type ExportEvent = {
  name: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  venue: string | null;
  city: string | null;
  project: { name: string; status: string };
  slots: { slot_label: string; team_member_id: string | null }[];
  assigned: number;
  total: number;
  state: ChipState;
};

const STATUS_LABEL: Record<ChipState, string> = { clash: "Clash", missing: "Crew missing", complete: "All assigned", empty: "No slots" };
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

/** "Candid A1: NAKUL; Candid A2: unassigned" */
export function assignedCrewCell(slots: ExportEvent["slots"], names: ReadonlyMap<string, string>): string {
  return slots.map((s) => `${s.slot_label}: ${s.team_member_id ? (names.get(s.team_member_id) ?? "assigned") : "unassigned"}`).join("; ");
}

export function exportRows(events: readonly ExportEvent[], names: ReadonlyMap<string, string>): string[][] {
  return [
    [...EXPORT_HEADER],
    ...events.map((e) => [
      e.date,
      hhmm(e.start_time),
      hhmm(e.end_time),
      e.name,
      e.project.name,
      e.project.status,
      e.venue ?? "",
      e.city ?? "",
      STATUS_LABEL[e.state],
      String(e.assigned),
      String(e.total),
      assignedCrewCell(e.slots, names),
    ]),
  ];
}

export const exportCsv = (events: readonly ExportEvent[], names: ReadonlyMap<string, string>) => toCsv(exportRows(events, names));
