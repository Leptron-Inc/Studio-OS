import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type RoleWithRates = {
  id: string;
  name: string;
  full_day_rate: number;
  half_day_rate: number;
  /** True when the crew_role_rates row is absent. The rates above are then 0 only as a placeholder; show a "rate missing" state. */
  rate_missing: boolean;
};

/**
 * Crew roles with their day rates. Rates live in crew_role_rates (owner/manager only).
 * A role without a rate row is flagged and logged, never silently priced at 0.
 */
export async function listRolesWithRates(
  supabase: SupabaseClient<Database>,
  studioId: string,
): Promise<RoleWithRates[]> {
  const [roles, rates] = await Promise.all([
    supabase.from("crew_roles").select("id, name").eq("studio_id", studioId).order("sort_order").order("created_at"),
    supabase.from("crew_role_rates").select("crew_role_id, full_day_rate, half_day_rate").eq("studio_id", studioId),
  ]);
  if (roles.error) console.error("crew_roles read failed", roles.error.message);
  if (rates.error) console.error("crew_role_rates read failed", rates.error.message);
  const byId = new Map((rates.data ?? []).map((r) => [r.crew_role_id, r]));
  return (roles.data ?? []).map((r) => {
    const rate = byId.get(r.id);
    if (!rate) console.error("crew_role_rates row missing", { crew_role_id: r.id });
    return {
      id: r.id,
      name: r.name,
      full_day_rate: rate ? Number(rate.full_day_rate) : 0,
      half_day_rate: rate ? Number(rate.half_day_rate) : 0,
      rate_missing: !rate,
    };
  });
}
