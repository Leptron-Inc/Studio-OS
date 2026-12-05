import { z } from "zod";

/** Postgres numeric arrives as a JSON number; whole rupees in the UI. */
const money = z.coerce.number().transform((n) => Math.round(n));
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const nullableText = z.string().nullable();

/** Shape returned by get_public_quote(). Parsed, so a schema change fails loudly. */
export const publicQuoteSchema = z.object({
  quote: z.object({
    title: z.string(),
    status: z.enum(["sent", "changes_requested", "accepted", "expired"]),
    expired: z.boolean(),
    valid_until: date.nullable(),
    total: money,
    package_price: z.boolean(),
    breakdown: z
      .object({ subtotal: money, discount: money, tax_percent: z.coerce.number(), tax_amount: money })
      .nullable(),
    notes: nullableText,
    terms: nullableText,
    accepted_name: nullableText,
    accepted_at: nullableText,
    change_request: nullableText,
    change_requested_at: nullableText,
  }),
  client: z.object({ name: nullableText, partner_name: nullableText }).nullable(),
  studio: z.object({
    name: z.string(),
    logo_url: nullableText,
    city: nullableText,
    whatsapp: nullableText,
    upi_id: nullableText,
    upi_payee_name: nullableText,
  }),
  events: z.array(
    z.object({
      name: z.string(),
      date: date.nullable(),
      start_time: nullableText,
      end_time: nullableText,
      venue: nullableText,
      city: nullableText,
      crew: z.array(z.object({ role: z.string(), qty: z.coerce.number().int() })),
    }),
  ),
  services: z.array(z.object({ name: z.string(), qty: z.coerce.number().int() })),
  deliverables: z.array(z.object({ name: z.string(), spec: nullableText })),
  payment_plan: z.array(
    z.object({
      name: z.string(),
      percent: z.coerce.number(),
      anchor: z.enum(["on_booking", "before_first_event", "after_last_event"]),
      offset_days: z.coerce.number().int(),
    }),
  ),
  advance: z
    .object({
      name: z.string(),
      amount: money,
      due_date: date.nullable(),
      status: z.enum(["due", "partially_paid", "paid", "waived"]),
      paid_amount: money,
    })
    .nullable(),
  portal_token: nullableText,
  /** Today in Asia/Kolkata, from the database (same clock as the expiry check). */
  today: date,
});
export type PublicQuote = z.infer<typeof publicQuoteSchema>;

export const TOKEN_PATTERN = /^[0-9a-f]{32}$/;
export const tokenSchema = z.string().regex(TOKEN_PATTERN);

export const acceptSchema = z.object({
  token: tokenSchema,
  name: z.string().trim().min(2, "Please type your full name").max(120, "Keep it under 120 characters"),
  expectedTotal: z.number().int().min(0),
});
export type AcceptInput = z.infer<typeof acceptSchema>;

export const changesSchema = z.object({
  token: tokenSchema,
  message: z.string().trim().min(5, "Tell the studio what you'd like to change").max(4000, "Keep it under 4000 characters"),
});
export type ChangesInput = z.infer<typeof changesSchema>;
