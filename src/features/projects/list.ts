/**
 * Search, sort and paginate the projects list in memory. A tab holds at most a
 * few hundred rows, and "first event date" / client fields live in other tables.
 */
import { phoneSearchDigits } from "../../lib/phone.ts";
import type { ProjectSort } from "./constants";

export type Searchable = {
  name: string;
  created_at: string;
  first_event: string | null;
  client?: { name: string; partner_name: string | null; phone: string | null; city: string | null } | null;
  cities: string[];
};

export function matchesSearch(row: Searchable, raw: string): boolean {
  const text = raw.trim().toLowerCase();
  if (!text) return true;
  const hay = [row.name, row.client?.name, row.client?.partner_name, row.client?.city, ...row.cities]
    .filter(Boolean)
    .join(" \u0001 ")
    .toLowerCase();
  if (hay.includes(text)) return true;
  const digits = phoneSearchDigits(raw);
  return digits.length >= 4 && !!row.client?.phone && row.client.phone.replace(/\D/g, "").includes(digits);
}

/** added: newest first. first_event: soonest first, projects without dates last (newest first among them). */
export function sortProjects<T extends Searchable>(rows: T[], sort: ProjectSort): T[] {
  const byAdded = (a: T, b: T) => b.created_at.localeCompare(a.created_at);
  if (sort === "added") return [...rows].sort(byAdded);
  return [...rows].sort((a, b) => {
    if (a.first_event && b.first_event) return a.first_event.localeCompare(b.first_event) || byAdded(a, b);
    if (a.first_event) return -1;
    if (b.first_event) return 1;
    return byAdded(a, b);
  });
}

export function paginate<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, total: rows.length };
}
