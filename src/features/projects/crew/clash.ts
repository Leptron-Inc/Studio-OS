/** Crew clash helpers. Pure (no imports) so node --test can run them. */

export type Conflict = {
  member_id: string;
  slot_id: string;
  other_event_id: string;
  other_event_name: string;
  other_project_id: string;
  other_project_name: string;
  other_date: string;
  other_start: string | null;
  other_end: string | null;
  same_project: boolean;
};

export type ConflictsByMember = Record<string, Conflict[]>;

export function groupByMember(rows: Conflict[]): ConflictsByMember {
  const out: ConflictsByMember = {};
  for (const r of rows) (out[r.member_id] ??= []).push(r);
  return out;
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

/** "Sangeet · Sharma Wedding, 10:00–14:00" (project is left out when it's the same project). */
export function describeConflict(c: Conflict): string {
  const start = hhmm(c.other_start);
  const end = hhmm(c.other_end);
  const when = start && end ? `${start}–${end}` : start ? `from ${start}` : null;
  const where = c.same_project ? c.other_event_name : `${c.other_event_name} · ${c.other_project_name}`;
  return when ? `${where}, ${when}` : where;
}

/** Sentence used in the inline warning and the confirm dialog. */
export function clashMessage(name: string, conflicts: Conflict[]): string {
  const list = conflicts.map(describeConflict).join("; ");
  return `${name} is already booked that day: ${list}.`;
}
