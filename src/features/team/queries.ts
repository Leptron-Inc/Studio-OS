import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/features/studio/queries";
import type { Database } from "@/lib/database.types";

export type RosterMember = Omit<Database["public"]["Functions"]["list_roster"]["Returns"][number], "day_rate"> & {
  day_rate: number | null;
};
export type CrewRoleLite = { id: string; name: string };

/**
 * The roster with phone and day rate. Owner/manager only: crew are redirected here,
 * and the database refuses them anyway (list_roster returns nothing for crew).
 */
export async function getTeam() {
  const { studio } = await requireRole(["owner", "manager"]);
  const supabase = await createClient();
  const [roster, roles] = await Promise.all([
    supabase.rpc("list_roster"),
    supabase.from("crew_roles").select("id, name").eq("studio_id", studio.id).order("sort_order"),
  ]);
  const members: RosterMember[] = (roster.data ?? [])
    .filter((m) => m.studio_id === studio.id)
    .map((m) => ({ ...m, day_rate: m.day_rate === null ? null : Number(m.day_rate) }));
  return { members, roles: (roles.data ?? []) as CrewRoleLite[], loadError: roster.error ? "Couldn't load the team." : null };
}
