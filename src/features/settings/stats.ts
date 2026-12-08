import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/features/studio/queries";

/** Three plain counts for the studio profile header. Read-only; owner/manager only; no money. */
export async function getStudioProfileStats() {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const [projects, clients, team] = await Promise.all([
    supabase.from("projects").select("id", head).eq("studio_id", studio.id),
    supabase.from("clients").select("id", head).eq("studio_id", studio.id),
    supabase.from("team_members").select("id", head).eq("studio_id", studio.id).eq("active", true).eq("is_demo", false),
  ]);
  return { projects: projects.count ?? 0, clients: clients.count ?? 0, team: team.count ?? 0 };
}
