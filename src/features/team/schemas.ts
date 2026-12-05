import { z } from "zod";
import { toE164 } from "@/lib/phone";

export const MEMBER_TYPES = ["in_house", "freelancer"] as const;
export const idSchema = z.uuid();

const dayRate = z
  .number({ error: "Enter an amount" })
  .int("Whole rupees only")
  .min(0, "Can't be negative")
  .max(1_000_000, "That's too high");

/** One team member (add / edit). The crew role is "" for none. */
export const memberSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(80, "Keep it under 80 characters"),
  role_title: z.string().trim().max(60, "Keep it under 60 characters"),
  phone: z.string().trim().refine((v) => v === "" || toE164(v) !== null, "Enter a valid mobile number"),
  show_phone_to_client: z.boolean(),
  member_type: z.enum(MEMBER_TYPES),
  default_crew_role_id: z.union([z.literal(""), z.uuid()]),
  day_rate: dayRate.nullable(),
});
export type MemberInput = z.infer<typeof memberSchema>;

export const EMPTY_MEMBER: MemberInput = {
  name: "",
  role_title: "",
  phone: "",
  show_phone_to_client: false,
  member_type: "in_house",
  default_crew_role_id: "",
  day_rate: null,
};

export const reorderSchema = z.object({
  crewRoleId: z.uuid(),
  ids: z.array(z.uuid()).min(1).max(200),
});
