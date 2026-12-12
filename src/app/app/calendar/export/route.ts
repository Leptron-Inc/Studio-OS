import { loadCalendarEvents } from "@/features/calendar/queries";
import { exportCsv } from "@/features/calendar/exportRows";
import { exportFilename, exportRange } from "@/features/calendar/range";
import { parseCalendarParams } from "@/features/calendar/schemas";
import { getActionContext } from "@/features/studio/auth";
import { todayIST } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /app/calendar/export?view=month|week&date=YYYY-MM-DD&member=<uuid>&archived=1
 * The visible month or week as CSV. Signed-in owner/manager only (401 without a session, a plain 404 for
 * crew, who get the same answer from the proxy first), scoped to the caller's own studio, never cached.
 */
const headers = (extra: Record<string, string> = {}) => ({
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  ...extra,
});

export async function GET(request: Request) {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) return new Response("Please sign in.", { status: 401, headers: headers() });

  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return new Response("Not found", { status: 404, headers: headers() });
  const { supabase, studioId } = auth.ctx;

  const params = parseCalendarParams(Object.fromEntries(new URL(request.url).searchParams), todayIST());
  const range = exportRange(params.view, params.date);

  const [events, members] = await Promise.all([
    loadCalendarEvents(supabase, studioId, range, params),
    supabase.from("team_members").select("id, name").eq("studio_id", studioId),
  ]);
  const names = new Map((members.data ?? []).map((m) => [m.id, m.name]));

  return new Response(exportCsv(events, names), {
    status: 200,
    headers: headers({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFilename(params.view, params.date)}"`,
    }),
  });
}
