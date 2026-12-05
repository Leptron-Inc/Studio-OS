import { z } from "zod";
import { MAX_GST_PERCENT, MAX_QTY, MAX_RUPEES } from "./totals";

const rupees = (label: string) =>
  z
    .number({ error: `Enter ${label}` })
    .int("Whole rupees only")
    .min(0, "Can't be negative")
    .max(MAX_RUPEES, "That's too large");

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);
const isoDate = z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date");
const time = z.string().refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Pick a time");
const qty = z
  .number({ error: "Enter qty" })
  .int("Whole numbers only")
  .min(1, "At least 1")
  .max(MAX_QTY, `At most ${MAX_QTY}`);

export const crewLineSchema = z.object({
  role_id: z.uuid("Pick a crew role"),
  description: z.string().trim().min(1, "Name this line").max(120),
  qty,
  day: z.enum(["full", "half"]),
  unit_price: rupees("a rate"),
});

export const quoteEventSchema = z.object({
  /** Stable client key; lines are linked to events by it when saving. */
  key: z.string().min(1).max(40),
  name: z.string().trim().min(1, "Name the event").max(60),
  date: isoDate,
  start_time: time,
  end_time: time,
  venue: text(200),
  city: text(80),
  crew: z.array(crewLineSchema).max(20, "At most 20 crew lines per event"),
});

export const serviceLineSchema = z.object({
  service_id: z.uuid("Pick a service"),
  description: z.string().trim().min(1, "Name this line").max(120),
  qty,
  unit_price: rupees("a price"),
});

export const deliverableLineSchema = z.object({
  deliverable_type_id: z.uuid("Pick a deliverable"),
  description: z.string().trim().min(1, "Name this line").max(120),
  spec: text(120),
  unit_price: rupees("a price"),
});

export const quoteFormSchema = z.object({
  title: z.string().trim().min(2, "Give the quote a title").max(120),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  events: z.array(quoteEventSchema).max(30, "At most 30 events"),
  services: z.array(serviceLineSchema).max(50),
  deliverables: z.array(deliverableLineSchema).max(50),
  discount: rupees("a discount"),
  tax_percent: z
    .number({ error: "Enter GST %" })
    .min(0, "Can't be negative")
    .max(MAX_GST_PERCENT, `At most ${MAX_GST_PERCENT}%`)
    .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "At most 2 decimals"),
  /** Final price incl. GST; null = use the calculated total. */
  total_override: rupees("a package price").min(1, "Must be more than ₹0").nullable(),
  notes: text(4000),
  terms: text(8000),
});

export type QuoteFormValues = z.infer<typeof quoteFormSchema>;
export type QuoteEventValues = z.infer<typeof quoteEventSchema>;
export type CrewLineValues = z.infer<typeof crewLineSchema>;
export type ServiceLineValues = z.infer<typeof serviceLineSchema>;
export type DeliverableLineValues = z.infer<typeof deliverableLineSchema>;

export const quoteIdSchema = z.uuid();
