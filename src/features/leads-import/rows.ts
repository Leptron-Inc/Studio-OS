import { toE164 } from "../../lib/phone.ts";
import { IMPORT_FIELDS, type ImportField, type Mapping } from "./fields.ts";

/** One CSV row turned into an enquiry, or the reasons it can't be. The database re-checks all of this. */
export type LeadRow = {
  name: string;
  partner_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  wedding_date: string | null;
  budget: number | null;
  events_note: string | null;
  notes: string | null;
  follow_up_on: string | null;
};
export type RowResult =
  | { kind: "blank"; row: number }
  | { kind: "error"; row: number; name: string | null; errors: string[] }
  | { kind: "ok"; row: number; value: LeadRow; flags: ImportField[] };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
/** A cell a spreadsheet would run as a formula. We keep it as plain text, and say so in the preview. */
const FORMULA = /^[\t\r]|^\s*[=+\-@]/;
const SCI = /^\d(\.\d+)?e[+-]?\d+$/i;

const isRealDate = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** "2027-02-14", "14/02/2027", "14-2-2027", "14.02.2027", "14 Feb 2027", "14 February 2027" -> "2027-02-14". Day first, as in India. */
export function parseDateCell(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let r: RegExpExecArray | null;
  if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) [y, m, d] = [+r[1]!, +r[2]!, +r[3]!];
  else if ((r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, m, y] = [+r[1]!, +r[2]!, +r[3]!];
  else if ((r = /^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s))) {
    const mi = MONTHS.indexOf(r[2]!.slice(0, 3).toLowerCase());
    if (mi < 0) return null;
    [d, m, y] = [+r[1]!, mi + 1, +r[3]!];
  } else return null;
  if (y < 2000 || y > 2100 || !isRealDate(y, m, d)) return null;
  return iso(y, m, d);
}

/** "₹2,50,000", "Rs. 250000", "250000.60" -> whole rupees (rounded). */
export function parseBudgetCell(raw: string): number | null {
  const s = raw.replace(/₹|rs\.?|inr/gi, "").replace(/[,\s]/g, "");
  if (!/^\d{1,11}(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s));
  return n <= 99_99_99_999 ? n : null;
}

const oneLine = (v: string) => v.replace(CONTROL, "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
const multiLine = (v: string) => v.replace(CONTROL, "").replace(/\r\n?/g, "\n").trim();

export function rowResult(cells: readonly string[], mapping: Mapping, rowNumber: number, headerCount: number): RowResult {
  const get = (f: ImportField): string => {
    const i = mapping[f];
    return i === null ? "" : (cells[i] ?? "");
  };
  if (IMPORT_FIELDS.every((f) => get(f).trim() === "")) return { kind: "blank", row: rowNumber };

  const errors: string[] = [];
  const flags: ImportField[] = [];
  const text = (f: ImportField, max: number, multi = false): string | null => {
    const raw = get(f);
    const v = multi ? multiLine(raw) : oneLine(raw);
    if (v === "") return null;
    if (v.length > max) errors.push(`${f === "name" ? "Name" : f === "partner_name" ? "Partner's name" : f === "events_note" ? "Events" : f.charAt(0).toUpperCase() + f.slice(1)} is longer than ${max} characters`);
    if (FORMULA.test(raw)) flags.push(f);
    return v;
  };

  if (cells.length > headerCount && cells.slice(headerCount).some((c) => c.trim() !== "")) errors.push("Row has more cells than the header has columns");

  const name = text("name", 120);
  if (name === null || name.length < 2) errors.push("Name is missing or too short");
  const partner = text("partner_name", 120);
  const city = text("city", 80);
  const events = text("events_note", 500);
  const notes = text("notes", 4000, true);

  let phone: string | null = null;
  const phoneRaw = oneLine(get("phone"));
  if (phoneRaw !== "") {
    if (SCI.test(phoneRaw.replace(/\s/g, ""))) errors.push("Phone looks like Excel turned it into a short number (like 9.82E+11). Format the column as text and export again");
    else {
      phone = toE164(phoneRaw);
      if (phone === null) errors.push("Phone is not a valid mobile number");
    }
  }
  let email: string | null = null;
  const emailRaw = oneLine(get("email")).toLowerCase();
  if (emailRaw !== "") {
    if (emailRaw.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailRaw)) errors.push("Email is not valid");
    else email = emailRaw;
    if (FORMULA.test(get("email"))) flags.push("email");
  }
  if (phoneRaw === "" && emailRaw === "") errors.push("Needs a phone number or an email");

  let wedding: string | null = null;
  if (get("wedding_date").trim() !== "") {
    wedding = parseDateCell(get("wedding_date"));
    if (wedding === null) errors.push("Wedding date is not a valid date (use 14/02/2027 or 2027-02-14)");
  }
  let follow: string | null = null;
  if (get("follow_up_on").trim() !== "") {
    follow = parseDateCell(get("follow_up_on"));
    if (follow === null) errors.push("Follow-up date is not a valid date (use 14/02/2027 or 2027-02-14)");
  }
  let budget: number | null = null;
  if (get("budget").trim() !== "") {
    budget = parseBudgetCell(get("budget"));
    if (budget === null) errors.push("Budget is not a number of rupees");
  }

  if (errors.length > 0) return { kind: "error", row: rowNumber, name: name && name.length > 0 ? name.slice(0, 60) : null, errors };
  return {
    kind: "ok", row: rowNumber, flags: [...new Set(flags)],
    value: { name: name!, partner_name: partner, phone, email, city, wedding_date: wedding, budget, events_note: events, notes, follow_up_on: follow },
  };
}

/** Spreadsheet row numbers: the header is row 1, so the first data row is row 2. */
export function allRows(rows: readonly (readonly string[])[], mapping: Mapping, headerCount: number): RowResult[] {
  return rows.map((cells, i) => rowResult(cells, mapping, i + 2, headerCount));
}
