import { z } from "zod";
import { toE164 } from "@/lib/phone";
import { LEAD_SOURCES, LEAD_STATUSES, PICKABLE_SOURCES } from "./constants";

const isoDate = z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date");

/** Add / edit drawer. Dates are "YYYY-MM-DD" or "". */
export const leadFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(120),
  partner_name: z.string().trim().max(120),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a phone number")
    .refine((v) => toE164(v) !== null, "Enter a valid mobile number"),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  wedding_date: isoDate,
  city: z.string().trim().max(80),
  budget: z
    .number({ error: "Enter an amount" })
    .int("Whole rupees only")
    .min(0, "Can't be negative")
    .max(99_99_99_999)
    .nullable(),
  /** Pickable sources only for new leads; existing system sources are kept as-is on edit. */
  source: z.enum(LEAD_SOURCES),
  events_note: z.string().trim().max(500),
  notes: z.string().trim().max(4000),
  follow_up_on: isoDate,
  /** Only for leads read from a pasted chat (source ai_paste): the original text. Ignored on edit. */
  raw_message: z.string().max(8000).optional(),
});
export type LeadFormInput = z.infer<typeof leadFormSchema>;

/** A new lead: a pickable source, or ai_paste together with the pasted text it came from. */
export const createLeadSchema = leadFormSchema.refine(
  (v) => PICKABLE_SOURCES.includes(v.source) || (v.source === "ai_paste" && (v.raw_message ?? "").trim() !== ""),
  { message: "Pick a source", path: ["source"] },
);

export const leadIdSchema = z.object({ id: z.uuid() });

/** Lost needs a reason (the database enforces it too). */
export const statusChangeSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(LEAD_STATUSES),
    lost_reason: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.status !== "lost" || (v.lost_reason ?? "").length > 0, {
    message: "Add a reason for marking this lead lost",
    path: ["lost_reason"],
  });
export type StatusChangeInput = z.infer<typeof statusChangeSchema>;

/** List filters, parsed from the URL. Bad values are dropped, not errors. */
export const leadFiltersSchema = z.object({
  q: z.string().trim().max(80).catch(""),
  status: z.enum(LEAD_STATUSES).optional().catch(undefined),
  source: z.enum(LEAD_SOURCES).optional().catch(undefined),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type LeadFilters = z.infer<typeof leadFiltersSchema>;

export function parseLeadFilters(params: Record<string, string | string[] | undefined>): LeadFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return leadFiltersSchema.parse({
    q: one(params.q) ?? "",
    status: one(params.status),
    source: one(params.source),
    from: one(params.from),
    to: one(params.to),
    page: one(params.page) ?? 1,
  });
}
