import { z } from "zod";
import { todayIST } from "@/lib/dates";
import { toE164 } from "@/lib/phone";

/** Shared by the public form (client) and submitEnquiry (server). */
export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  phone: z
    .string()
    .trim()
    .min(1, "Please enter your phone number")
    .refine((v) => toE164(v) !== null, "Please enter a valid mobile number"),
  email: z.union([z.literal(""), z.email("Please enter a valid email")]),
  wedding_date: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Please pick a date")
    .refine((v) => v === "" || v >= todayIST(), "The date can't be in the past"),
  city: z.string().trim().max(80),
  message: z.string().trim().max(2000, "Please keep it under 2,000 characters"),
  /** Honeypot: hidden from people. Anything here means a bot. `company` is the old name (cached pages); see honeypot.ts. */
  hp_ref: z.string().max(200).optional(),
  company: z.string().max(200).optional(),
  /** ms between the form appearing and submit (0 = unknown). */
  elapsed_ms: z.number().int().min(0),
});
export type EnquiryInput = z.infer<typeof enquirySchema>;

export const publicStudioSchema = z.object({
  name: z.string(),
  slug: z.string(),
  logo_url: z.string().nullable(),
  whatsapp: z.string().nullable(),
  city: z.string().nullable(),
});
export type PublicStudio = z.infer<typeof publicStudioSchema>;

/** What the form shows after submitting. "duplicate" looks like success to the couple. */
export type EnquiryOutcome = "sent" | "rate_limited";
