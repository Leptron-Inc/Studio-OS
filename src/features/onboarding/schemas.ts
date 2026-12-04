import { z } from "zod";
import { toE164 } from "@/lib/phone";
import { SLUG_PATTERN } from "@/lib/slug";

export const studioStepSchema = z.object({
  name: z.string().trim().min(2, "Enter your studio name").max(80, "Keep it under 80 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(SLUG_PATTERN, "3–41 characters: lowercase letters, numbers and hyphens"),
  whatsapp: z
    .string()
    .trim()
    .min(1, "Enter your WhatsApp number")
    .refine((v) => toE164(v) !== null, "Enter a valid mobile number"),
  city: z.string().trim().min(2, "Enter your city").max(60),
});
export type StudioStepInput = z.infer<typeof studioStepSchema>;

export const TEAM_SIZES = ["Just me", "2–5", "6–15", "16+"] as const;
export const WEDDINGS_PER_YEAR = ["Under 10", "10–30", "30–60", "60+"] as const;
export const HEARD_FROM = ["Instagram", "A friend", "Google", "WhatsApp group", "Other"] as const;

export const surveySchema = z.object({
  team_size: z.enum(TEAM_SIZES).optional(),
  weddings_per_year: z.enum(WEDDINGS_PER_YEAR).optional(),
  heard_from: z.enum(HEARD_FROM).optional(),
});
export type SurveyInput = z.infer<typeof surveySchema>;
