import { z } from "zod";
import { REQUEST_CATEGORIES } from "./constants.ts";

const id = z.uuid("That item no longer exists.");

export const createRequestSchema = z.object({
  project_id: id,
  category: z.enum(REQUEST_CATEGORIES),
  description: z.string().trim().min(1, "Describe the request.").max(4000, "The description is too long (4000 characters)."),
  assigned_to: id.nullable().default(null),
});
export type CreateRequestInput = z.input<typeof createRequestSchema>;

export const resolveRequestSchema = z.object({ id, done: z.boolean() });
export const assignRequestSchema = z.object({ id, assigned_to: id.nullable() });

export const requestFiltersSchema = z.object({
  tab: z.enum(["pending", "done"]).catch("pending"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type RequestFilters = z.infer<typeof requestFiltersSchema>;
export function parseRequestFilters(params: Record<string, string | string[] | undefined>): RequestFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return requestFiltersSchema.parse({ tab: one(params.tab), page: one(params.page) ?? 1 });
}
