import type { LeadRow, RowResult } from "./rows.ts";

/** Phones and emails already on the studio's enquiries (lower-cased emails). */
export type Existing = { phones: ReadonlySet<string>; emails: ReadonlySet<string>; names: ReadonlyMap<string, string> };

export type Duplicate = { row: number; name: string; reason: string };
export type Plan = {
  toImport: { row: number; value: LeadRow }[];
  duplicates: Duplicate[];
  errors: { row: number; name: string | null; errors: string[] }[];
  flagged: { row: number; name: string; fields: string[] }[];
  blank: number;
};

/**
 * The same rule the database applies: a row is skipped when its phone or email matches an existing
 * enquiry, or an earlier valid row in the file (the first one wins). Bad rows are excluded before this,
 * so they never count as "earlier rows".
 */
export function planImport(results: readonly RowResult[], existing: Existing): Plan {
  const plan: Plan = { toImport: [], duplicates: [], errors: [], flagged: [], blank: 0 };
  const seenPhone = new Map<string, number>();
  const seenEmail = new Map<string, number>();
  for (const r of results) {
    if (r.kind === "blank") plan.blank++;
    else if (r.kind === "error") plan.errors.push({ row: r.row, name: r.name, errors: r.errors });
    else {
      const v = r.value;
      const inFile = (v.phone && seenPhone.get(v.phone)) || (v.email && seenEmail.get(v.email)) || null;
      const onFile = (v.phone && existing.phones.has(v.phone) ? existing.names.get(v.phone) ?? "an existing enquiry" : null) ??
        (v.email && existing.emails.has(v.email) ? existing.names.get(v.email) ?? "an existing enquiry" : null);
      if (v.phone) seenPhone.set(v.phone, seenPhone.get(v.phone) ?? r.row);
      if (v.email) seenEmail.set(v.email, seenEmail.get(v.email) ?? r.row);
      if (onFile) plan.duplicates.push({ row: r.row, name: v.name, reason: `Already in your enquiries: ${onFile}` });
      else if (inFile) plan.duplicates.push({ row: r.row, name: v.name, reason: `Same phone or email as row ${inFile} in this file` });
      else plan.toImport.push({ row: r.row, value: v });
      if (r.flags.length > 0) plan.flagged.push({ row: r.row, name: v.name, fields: r.flags });
    }
  }
  return plan;
}
