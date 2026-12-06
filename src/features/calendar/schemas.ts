import { z } from "zod";
import { parseAnchor } from "./range.ts";

/** URL state: ?view=month|week&date=YYYY-MM-DD&member=<uuid>&archived=1. Bad values fall back to defaults. */
export const calendarParamsSchema = z.object({
  view: z.enum(["month", "week"]).catch("month"),
  member: z.uuid().optional().catch(undefined),
  archived: z.boolean().catch(false),
});

export type CalendarParams = { view: "month" | "week"; date: string; member: string | undefined; archived: boolean };

export function parseCalendarParams(raw: Record<string, string | string[] | undefined>, today: string): CalendarParams {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const p = calendarParamsSchema.parse({ view: first(raw.view), member: first(raw.member), archived: first(raw.archived) === "1" });
  return { view: p.view, member: p.member, archived: p.archived, date: parseAnchor(first(raw.date), today) };
}

/** Query string for a calendar URL, leaving defaults out. */
export function calendarHref(p: Partial<CalendarParams>, today: string): string {
  const q = new URLSearchParams();
  if (p.view && p.view !== "month") q.set("view", p.view);
  if (p.date && p.date !== today) q.set("date", p.date);
  if (p.member) q.set("member", p.member);
  if (p.archived) q.set("archived", "1");
  const s = q.toString();
  return `/app/calendar${s ? `?${s}` : ""}`;
}
