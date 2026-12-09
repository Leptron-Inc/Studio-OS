import { z } from "zod";

export const PORTAL_TOKEN = /^[0-9a-f]{32}$/;
export const REQUEST_CATEGORIES = ["photos", "video", "album", "other"] as const;
export const REQUEST_CATEGORY_LABELS: Record<(typeof REQUEST_CATEGORIES)[number], string> = {
  photos: "Photos", video: "Film", album: "Album", other: "Something else",
};
export const REQUEST_MAX = 1000;

/** What get_portal returns. Anything the database sends beyond this is dropped by the parser, never rendered. */
export const portalSchema = z.object({
  project: z.object({ name: z.string(), total_amount: z.coerce.number(), balance: z.coerce.number() }),
  client_name: z.string().nullable(),
  studio: z.object({
    name: z.string(), logo_url: z.string().nullable(), whatsapp: z.string().nullable(),
    email: z.string().nullable(), upi_id: z.string().nullable(), upi_payee_name: z.string().nullable(),
  }),
  events: z.array(z.object({
    name: z.string(), date: z.string().nullable(), start_time: z.string().nullable(), end_time: z.string().nullable(),
    venue: z.string().nullable(), city: z.string().nullable(),
  })),
  deliverables: z.array(z.object({
    name: z.string(), spec: z.string().nullable(), status: z.enum(["not_started", "in_progress", "review", "done"]),
    due_date: z.string().nullable(), gallery_url: z.string().nullable(),
  })),
  payments: z.array(z.object({
    name: z.string(), amount: z.coerce.number(), paid_amount: z.coerce.number(), due_date: z.string().nullable(),
    status: z.enum(["due", "partially_paid", "paid", "waived"]), overdue: z.boolean(),
  })),
  requests: z.array(z.object({ category: z.string(), description: z.string(), status: z.string(), created_at: z.string() })),
  today: z.string(),
});
export type Portal = z.infer<typeof portalSchema>;

/** The request form. `hp_ref` is the honeypot (`company` is its old name, still accepted from cached pages; see lib/honeypot.ts). */
export const requestFormSchema = z.object({
  category: z.enum(REQUEST_CATEGORIES, { error: "Choose what this is about" }),
  description: z.string().trim().min(1, "Tell us what you need").max(REQUEST_MAX, `Please keep it under ${REQUEST_MAX} characters`),
  hp_ref: z.string().max(200).optional(),
  company: z.string().max(200).optional(),
});
export type RequestFormValues = z.input<typeof requestFormSchema>;

export type PortalLookup = { kind: "ok"; data: Portal } | { kind: "missing" } | { kind: "limited" };
