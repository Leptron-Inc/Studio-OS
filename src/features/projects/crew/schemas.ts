import { z } from "zod";

export const DAY_TYPES = ["full", "half"] as const;
const rupees = z.number({ error: "Enter an amount" }).int("Whole rupees only").min(0, "Can't be negative").max(1_000_000, "That's too high");

export const assignSchema = z.object({
  slotId: z.uuid(),
  memberId: z.uuid().nullable(),
  confirmClash: z.boolean(),
});

export const callTimeSchema = z.object({
  slotId: z.uuid(),
  time: z.string().refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Pick a valid time"),
});

/** Add / edit slot form. crew_role_id is required when adding (checked in the form and the action). */
export const slotFormSchema = z.object({
  crew_role_id: z.union([z.literal(""), z.uuid()]),
  day_type: z.enum(DAY_TYPES),
  rate: rupees.nullable(),
  label: z.string().trim().max(80, "Keep it under 80 characters"),
});
export type SlotFormInput = z.infer<typeof slotFormSchema>;

export const addSlotSchema = slotFormSchema.extend({
  eventId: z.uuid(),
  crew_role_id: z.uuid("Pick a crew role"),
});
export const updateSlotSchema = slotFormSchema.omit({ crew_role_id: true }).extend({ slotId: z.uuid() });
export const slotIdSchema = z.uuid();
