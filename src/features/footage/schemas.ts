import { z } from "zod";

export const recordFootageSchema = z.object({
  id: z.uuid("That slot no longer exists."),
  storage_location: z.string().trim().max(120, "Storage location is too long (120 characters).").default(""),
  remark: z.string().trim().max(500, "The remark is too long (500 characters).").default(""),
  recorded: z.boolean(),
});
export type RecordFootageInput = z.input<typeof recordFootageSchema>;
