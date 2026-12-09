import { z } from "zod";
import { toE164 } from "@/lib/phone";

// ---------- shared pieces -------------------------------------------
const rupees = (label: string) =>
  z
    .number({ error: `Enter ${label}` })
    .int("Whole rupees only")
    .min(0, "Can't be negative")
    .max(99_99_99_999, "That's too large");

const optionalText = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

/** Row id from the database; absent for new rows. (Not `id`: useFieldArray owns that key.) */
const dbId = z.uuid().optional();

export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const UPI_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.]{1,63}$/;

// ---------- Studio ---------------------------------------------------
export const studioDetailsSchema = z.object({
  name: z.string().trim().min(2, "Enter your studio name").max(80),
  whatsapp: z
    .string()
    .trim()
    .min(1, "Enter your WhatsApp number")
    .refine((v) => toE164(v) !== null, "Enter a valid mobile number"),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  address: optionalText(300),
  city: z.string().trim().min(2, "Enter your city").max(60),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || GSTIN_PATTERN.test(v), "GSTIN should look like 27ABCDE1234F1Z5"),
  upi_id: z
    .string()
    .trim()
    .refine((v) => v === "" || UPI_PATTERN.test(v), "UPI ID should look like studio@okhdfcbank"),
  upi_payee_name: optionalText(80),
  default_terms: optionalText(5000),
});
export type StudioDetailsInput = z.infer<typeof studioDetailsSchema>;

// ---------- Crew roles + services -----------------------------------
export const crewRolesSchema = z.object({
  rows: z
    .array(
      z.object({
        dbId,
        name: z.string().trim().min(1, "Enter a role name").max(60),
        full_day_rate: rupees("a full-day rate"),
        half_day_rate: rupees("a half-day rate"),
        /** Display only: the role has no rate row yet. Saving writes one. */
        rate_missing: z.boolean().optional(),
      }),
    )
    .max(50),
});
export type CrewRolesInput = z.infer<typeof crewRolesSchema>;

export const SERVICE_INPUT_TYPES = ["checkbox", "number", "text"] as const;
export const SERVICE_INPUT_LABELS: Record<(typeof SERVICE_INPUT_TYPES)[number], string> = {
  checkbox: "Yes / no",
  number: "Quantity",
  text: "Text",
};

export const servicesSchema = z.object({
  rows: z
    .array(
      z.object({
        dbId,
        name: z.string().trim().min(1, "Enter a service name").max(60),
        input_type: z.enum(SERVICE_INPUT_TYPES),
        price: rupees("a price"),
      }),
    )
    .max(50),
});
export type ServicesInput = z.infer<typeof servicesSchema>;

// ---------- Deliverables --------------------------------------------
export const deliverableTypesSchema = z.object({
  rows: z
    .array(
      z.object({
        dbId,
        name: z.string().trim().min(1, "Enter a deliverable name").max(60),
        default_spec: optionalText(120),
        turnaround_days: z
          .number({ error: "Enter days" })
          .int("Whole days only")
          .min(0, "Can't be negative")
          .max(730, "Up to 2 years"),
        price: rupees("a price"),
      }),
    )
    .max(50),
});
export type DeliverableTypesInput = z.infer<typeof deliverableTypesSchema>;

// ---------- Packages -------------------------------------------------
export const EVENT_NAME_CHIPS = ["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Pre-wedding"];

export const packageItemsSchema = z.object({
  events: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name the event").max(60),
        crew: z
          .array(
            z.object({
              crew_role_id: z.uuid("Pick a crew role"),
              qty: z.number({ error: "Enter qty" }).int().min(1, "At least 1").max(20),
              day: z.enum(["full", "half"]),
            }),
          )
          .max(20),
      }),
    )
    .max(15),
  services: z
    .array(
      z.object({
        service_id: z.uuid("Pick a service"),
        qty: z.number({ error: "Enter qty" }).int().min(1, "At least 1").max(100),
      }),
    )
    .max(30),
  deliverables: z
    .array(
      z.object({
        deliverable_type_id: z.uuid("Pick a deliverable"),
        spec: optionalText(120),
      }),
    )
    .max(30),
});
export type PackageItems = z.infer<typeof packageItemsSchema>;

export const packageSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Name the package").max(60),
  description: optionalText(500),
  /** null = use the calculated price */
  price: rupees("a price").nullable(),
  items: packageItemsSchema,
});
export type PackageInput = z.infer<typeof packageSchema>;

// ---------- Payment split --------------------------------------------
export const DUE_ANCHORS = ["on_booking", "before_first_event", "after_last_event"] as const;
export type DueAnchor = (typeof DUE_ANCHORS)[number];
export const DUE_ANCHOR_LABELS: Record<DueAnchor, string> = {
  on_booking: "On booking",
  before_first_event: "Before first event",
  after_last_event: "After last event",
};

/** Sum in basis points so 33.33 + 33.33 + 33.34 is exactly 100. */
export function splitTotal(rows: { percent: number }[]): number {
  const bp = rows.reduce((s, r) => s + Math.round((Number.isFinite(r.percent) ? r.percent : 0) * 100), 0);
  return bp / 100;
}

export const paymentSplitSchema = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name this instalment").max(60),
        percent: z
          .number({ error: "Enter %" })
          .gt(0, "More than 0")
          .max(100, "Up to 100")
          .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "Up to 2 decimals"),
        anchor: z.enum(DUE_ANCHORS),
        offset_days: z.number({ error: "Enter days" }).int().min(0).max(365),
      }),
    )
    .min(1, "Add at least one instalment")
    .max(10),
}).refine((v) => splitTotal(v.rows) === 100, {
  message: "The split must add up to 100%",
  path: ["rows"],
});
export type PaymentSplitInput = z.infer<typeof paymentSplitSchema>;

// ---------- Team access ----------------------------------------------
export const MEMBER_ROLES = ["owner", "manager", "crew"] as const;
export const memberRoleSchema = z.object({
  memberId: z.uuid(),
  role: z.enum(MEMBER_ROLES),
});
export const memberIdSchema = z.object({ memberId: z.uuid() });
