/**
 * Turns the model's reply into pre-fill values for the enquiry form. The reply is untrusted: anything that
 * is not a plain JSON object of the expected shape is refused, every field is type-checked and capped, and
 * a field that fails a check is dropped and marked "uncertain" so the person looks at it. Nothing here
 * saves anything. Relative imports with .ts so `node --test` runs it as is.
 */
import { toE164 } from "../../lib/phone.ts";
import { MODEL_MAX_OUTPUT_CHARS } from "./limits.ts";
import { cleanText } from "./sanitize.ts";

export const FIELD_KEYS = ["name", "partner_name", "phone", "email", "city", "wedding_date", "budget", "events_note", "notes"] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export type Extracted = {
  name: string;
  partner_name: string;
  phone: string; // E.164 or ""
  email: string;
  city: string;
  wedding_date: string; // YYYY-MM-DD or ""
  budget: number | null;
  events_note: string;
  notes: string;
};
export type Interpreted = { fields: Extracted; uncertain: FieldKey[] };

const MAX = { name: 120, partner_name: 120, city: 80, events_note: 500, notes: 1000, email: 254 } as const;
const BUDGET_MAX = 99_99_99_999;
// The model names the budget key "budget_rupees"; accept "budget" too.
const MODEL_KEY: Record<FieldKey, string[]> = {
  name: ["name"], partner_name: ["partner_name"], phone: ["phone"], email: ["email"], city: ["city"],
  wedding_date: ["wedding_date"], budget: ["budget_rupees", "budget"], events_note: ["events_note"], notes: ["notes"],
};

export function emptyExtracted(): Extracted {
  return { name: "", partner_name: "", phone: "", email: "", city: "", wedding_date: "", budget: null, events_note: "", notes: "" };
}

/** Pull the one JSON object out of a reply (tolerates a code fence or a sentence around it). Null if there isn't one. */
export function parseModelJson(reply: string): Record<string, unknown> | null {
  if (typeof reply !== "string" || reply.length === 0 || reply.length > MODEL_MAX_OUTPUT_CHARS) return null;
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const v: unknown = JSON.parse(reply.slice(start, end + 1));
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function realDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** today is "YYYY-MM-DD" in Asia/Kolkata (the caller supplies it so this stays pure). */
export function interpretModelReply(reply: string, today: string): Interpreted | null {
  const obj = parseModelJson(reply);
  if (!obj) return null;
  const f = emptyExtracted();
  const uncertain = new Set<FieldKey>();
  const pick = (k: FieldKey): unknown => {
    for (const key of MODEL_KEY[k]) if (Object.prototype.hasOwnProperty.call(obj, key)) return obj[key];
    return undefined;
  };
  const absent = (v: unknown) => v === undefined || v === null || v === "";

  for (const k of ["name", "partner_name", "city", "events_note", "notes"] as const) {
    const v = pick(k);
    if (absent(v)) continue;
    if (typeof v !== "string") { uncertain.add(k); continue; }
    const c = cleanText(v, MAX[k], k === "notes");
    f[k] = c.text;
    if (c.truncated) uncertain.add(k);
  }

  const phone = pick("phone");
  if (!absent(phone)) {
    const raw = typeof phone === "string" || typeof phone === "number" ? cleanText(String(phone), 40).text : "";
    const e164 = raw ? toE164(raw) : null;
    if (e164) f.phone = e164; else uncertain.add("phone");
  }

  const email = pick("email");
  if (!absent(email)) {
    const e = typeof email === "string" ? cleanText(email, MAX.email + 1).text.toLowerCase() : "";
    if (e.length > 0 && e.length <= MAX.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) f.email = e; else uncertain.add("email");
  }

  const date = pick("wedding_date");
  if (!absent(date)) {
    const d = typeof date === "string" ? date.trim() : "";
    if (realDate(d)) {
      f.wedding_date = d;
      if (d < today) uncertain.add("wedding_date"); // a past date usually means the year was guessed wrong
    } else uncertain.add("wedding_date");
  }

  const budget = pick("budget");
  if (!absent(budget)) {
    const n = typeof budget === "number" ? budget : typeof budget === "string" && /^\d{1,11}$/.test(budget.trim()) ? Number(budget.trim()) : NaN;
    if (Number.isFinite(n) && n >= 0 && n <= BUDGET_MAX) {
      f.budget = Math.round(n);
      if (!Number.isInteger(n)) uncertain.add("budget");
    } else uncertain.add("budget");
  }

  // fields the model itself said it was guessing
  const said = obj.uncertain;
  if (Array.isArray(said)) {
    for (const item of said.slice(0, 20)) {
      if (typeof item !== "string") continue;
      const key = item === "budget_rupees" ? "budget" : item;
      if ((FIELD_KEYS as readonly string[]).includes(key)) uncertain.add(key as FieldKey);
    }
  }

  // nothing usable: treat as unreadable so the caller falls back to the plain form
  const anything = f.name || f.partner_name || f.phone || f.email || f.city || f.wedding_date || f.budget !== null || f.events_note || f.notes;
  if (!anything) return null;
  // the two required fields are highlighted when empty
  if (!f.name) uncertain.add("name");
  if (!f.phone) uncertain.add("phone");
  return { fields: f, uncertain: FIELD_KEYS.filter((k) => uncertain.has(k)) };
}
