import { z } from "zod";
import { toE164 } from "@/lib/phone";
import { PROJECT_SORTS, PROJECT_TABS } from "./constants";

const isoDate = z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date");
const time = z.string().refine((v) => v === "" || /^\d{2}:\d{2}(:\d{2})?$/.test(v), "Pick a time");
const rupees = z.number({ error: "Enter an amount" }).int("Whole rupees only").min(0, "Can't be negative").max(1_000_000_000);

/** List filters from the URL; bad values fall back to defaults. */
export const projectFiltersSchema = z.object({
  tab: z.enum(PROJECT_TABS).catch("active"),
  q: z.string().trim().max(80).catch(""),
  sort: z.enum(PROJECT_SORTS).catch("added"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
export type ProjectFilters = z.infer<typeof projectFiltersSchema>;

export function parseProjectFilters(raw: Record<string, string | string[] | undefined>): ProjectFilters {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return projectFiltersSchema.parse({ tab: first(raw.tab), q: first(raw.q) ?? "", sort: first(raw.sort), page: first(raw.page) });
}

/** One event (add/edit sheet, and the starting events of a new project). */
export const eventSchema = z.object({
  name: z.string().trim().min(1, "Name the event").max(80),
  date: isoDate,
  start_time: time,
  end_time: time,
  venue: z.string().trim().max(200),
  city: z.string().trim().max(80),
  notes: z.string().trim().max(2000),
});
export type EventInput = z.infer<typeof eventSchema>;
export const EMPTY_EVENT: EventInput = { name: "", date: "", start_time: "", end_time: "", venue: "", city: "", notes: "" };

/** New project without a quote. Client: pick an existing one, or enter a new one. */
export const newProjectSchema = z
  .object({
    client_mode: z.enum(["new", "existing"]),
    client_id: z.string(),
    client_name: z.string().trim().max(120),
    partner_name: z.string().trim().max(120),
    phone: z.string().trim().refine((v) => v === "" || toE164(v) !== null, "Enter a valid mobile number"),
    email: z.union([z.literal(""), z.email("Enter a valid email")]),
    city: z.string().trim().max(80),
    name: z.string().trim().min(2, "Name the project").max(120),
    type: z.string().trim().min(1).max(40),
    total_amount: rupees.nullable(),
    events: z.array(eventSchema).max(30),
  })
  .superRefine((v, ctx) => {
    if (v.client_mode === "existing" && !z.uuid().safeParse(v.client_id).success) {
      ctx.addIssue({ code: "custom", path: ["client_id"], message: "Pick a client" });
    }
    if (v.client_mode === "new" && v.client_name.length < 2) {
      ctx.addIssue({ code: "custom", path: ["client_name"], message: "Enter the client's name" });
    }
  });
export type NewProjectInput = z.infer<typeof newProjectSchema>;

/** Edit project details (owner/manager). */
export const editProjectSchema = z.object({
  name: z.string().trim().min(2, "Name the project").max(120),
  type: z.string().trim().min(1).max(40),
  total_amount: rupees,
});
export type EditProjectInput = z.infer<typeof editProjectSchema>;

export const projectStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(["active", "completed", "archived"]),
});

export const deleteProjectSchema = z.object({ id: z.uuid(), confirm: z.string().max(200) });
export const idSchema = z.uuid();
