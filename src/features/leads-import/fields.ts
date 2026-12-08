/** The enquiry fields a CSV can fill, and a guess at which column holds which. Pure: no imports. */
export const IMPORT_FIELDS = ["name", "partner_name", "phone", "email", "city", "wedding_date", "budget", "events_note", "notes", "follow_up_on"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const FIELD_LABELS: Record<ImportField, string> = {
  name: "Name",
  partner_name: "Partner's name",
  phone: "Phone",
  email: "Email",
  city: "City",
  wedding_date: "Wedding date",
  budget: "Budget",
  events_note: "Events",
  notes: "Notes",
  follow_up_on: "Follow-up date",
};

/** Column index for each field, or null when it is not imported. */
export type Mapping = Record<ImportField, number | null>;

const SYNONYMS: Record<ImportField, string[]> = {
  name: ["name", "fullname", "clientname", "customername", "customer", "client", "brideorgroom", "contactname", "couple", "leadname"],
  partner_name: ["partner", "partnername", "spouse", "spousename", "partnersname", "groomname", "bridename"],
  phone: ["phone", "phonenumber", "mobile", "mobilenumber", "whatsapp", "whatsappnumber", "contact", "contactnumber", "cell", "tel", "telephone"],
  email: ["email", "emailid", "emailaddress", "mail"],
  city: ["city", "location", "town", "venuecity", "place"],
  wedding_date: ["weddingdate", "eventdate", "dateofwedding", "date", "functiondate", "marriagedate"],
  budget: ["budget", "expectedbudget", "amount", "quote", "estimate"],
  events_note: ["events", "eventsnote", "eventlist", "functions", "ceremonies", "requirement", "requirements", "services"],
  notes: ["notes", "note", "remarks", "remark", "comments", "comment", "message", "details", "description"],
  follow_up_on: ["followup", "followupdate", "followupon", "nextfollowup", "callback", "callbackdate", "nextcall"],
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Each column is used for at most one field; the first matching column wins. */
export function guessMapping(headers: readonly string[]): Mapping {
  const out = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, null])) as Mapping;
  const used = new Set<number>();
  for (const field of IMPORT_FIELDS) {
    const idx = headers.findIndex((h, i) => !used.has(i) && SYNONYMS[field].includes(norm(h)));
    if (idx >= 0) {
      out[field] = idx;
      used.add(idx);
    }
  }
  return out;
}

/** Why a mapping can't be imported yet, or null. */
export function mappingProblem(m: Mapping): string | null {
  if (m.name === null) return "Choose which column holds the name.";
  if (m.phone === null && m.email === null) return "Choose a phone or an email column: every enquiry needs one of them.";
  const cols = Object.values(m).filter((v): v is number => v !== null);
  if (new Set(cols).size !== cols.length) return "Each column can fill only one field.";
  return null;
}
