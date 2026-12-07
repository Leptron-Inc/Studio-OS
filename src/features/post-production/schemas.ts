import { z } from "zod";
import { BULK_MAX } from "./bulk.ts";
import { DELIVERABLE_STATUSES } from "./constants.ts";

const id = z.uuid("That item no longer exists.");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");

/** Gallery links: http(s) only (also enforced by a database check). Empty clears the link. */
export const galleryUrlSchema = z
  .string()
  .trim()
  .max(2000, "That link is too long.")
  .refine((v) => v === "" || /^https?:\/\//i.test(v), "The link must start with http:// or https://")
  .transform((v) => (v === "" ? null : v));

export const deliverablePatchSchema = z
  .object({
    status: z.enum(DELIVERABLE_STATUSES),
    assigned_to: id.nullable(),
    due_date: isoDate.nullable(),
    gallery_url: galleryUrlSchema,
    visible_to_client: z.boolean(),
    name: z.string().trim().min(1, "Give the deliverable a name.").max(200, "That name is too long."),
    spec: z.string().trim().max(2000, "The spec is too long.").transform((v) => (v === "" ? null : v)),
  })
  .partial()
  .strict()
  .refine((p) => Object.keys(p).length > 0, "Nothing to change.");
export type DeliverablePatch = z.input<typeof deliverablePatchSchema>;

export const createDeliverableSchema = z.object({
  project_id: id,
  name: z.string().trim().min(1, "Give the deliverable a name.").max(200, "That name is too long."),
  spec: z.string().trim().max(2000, "The spec is too long.").default(""),
  due_date: isoDate.nullable().default(null),
  deliverable_type_id: id.nullable().default(null),
});
export type CreateDeliverableInput = z.input<typeof createDeliverableSchema>;

export const bulkSchema = z.object({
  ids: z.array(id).min(1, "Select at least one deliverable.").max(BULK_MAX, `Select at most ${BULK_MAX} at a time.`),
  change: z.union([z.object({ status: z.enum(DELIVERABLE_STATUSES) }).strict(), z.object({ assigned_to: id.nullable() }).strict()]),
});
export type BulkInput = z.input<typeof bulkSchema>;

export const idSchema = id;

export const deliverableFiltersSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(DELIVERABLE_STATUSES).optional().catch(undefined),
  assignee: z.union([id, z.literal("none")]).optional().catch(undefined),
  project: id.optional().catch(undefined),
  type: id.optional().catch(undefined),
  scope: z.enum(["active", "completed", "all"]).catch("active"),
  overdue: z.literal("1").optional().catch(undefined),
  sort: z.enum(["due", "added"]).catch("due"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type DeliverableFilters = z.infer<typeof deliverableFiltersSchema>;

export function parseDeliverableFilters(params: Record<string, string | string[] | undefined>): DeliverableFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return deliverableFiltersSchema.parse({
    q: one(params.q) ?? "",
    status: one(params.status),
    assignee: one(params.assignee),
    project: one(params.project),
    type: one(params.type),
    scope: one(params.scope),
    overdue: one(params.overdue),
    sort: one(params.sort),
    page: one(params.page) ?? 1,
  });
}
