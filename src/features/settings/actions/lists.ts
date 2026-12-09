"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import {
  crewRolesSchema,
  deliverableTypesSchema,
  servicesSchema,
  type CrewRolesInput,
  type DeliverableTypesInput,
  type ServicesInput,
} from "../schemas";

/**
 * Save a whole settings list in two writes: delete rows the user removed,
 * then upsert the rest with sort_order = position. New rows get their id here.
 * RLS (owner/manager + studio_id) blocks touching another studio's rows.
 */
type Sync = {
  remove: (keepIds: string[]) => PromiseLike<{ error: unknown }>;
  upsert: () => PromiseLike<{ error: unknown }>;
};

async function sync({ remove, upsert }: Sync, keepIds: string[]): Promise<ActionResult> {
  const del = await remove(keepIds);
  if (del.error) {
    return { ok: false, error: "Couldn't remove a row. It may be in use; try again." };
  }
  const up = await upsert();
  if (up.error) return { ok: false, error: "Couldn't save. Please try again." };
  revalidatePath("/app/settings", "layout");
  return { ok: true };
}

/** PostgREST "not in" filter value for a list of uuids. */
const inList = (ids: string[]) => `(${ids.join(",")})`;

export async function saveCrewRoles(input: CrewRolesInput): Promise<ActionResult> {
  const parsed = crewRolesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const rows = parsed.data.rows.map((r, i) => ({
    id: r.dbId ?? crypto.randomUUID(),
    studio_id: studioId,
    name: r.name,
    sort_order: i + 1,
  }));
  // Rates live in crew_role_rates (owner/manager only), written after the roles exist.
  const rateRows = rows.map((row, i) => ({
    crew_role_id: row.id,
    studio_id: studioId,
    full_day_rate: parsed.data.rows[i].full_day_rate,
    half_day_rate: parsed.data.rows[i].half_day_rate,
    updated_at: new Date().toISOString(),
  }));
  const keep = parsed.data.rows.flatMap((r) => (r.dbId ? [r.dbId] : []));

  return sync(
    {
      remove: (ids) => {
        const q = supabase.from("crew_roles").delete().eq("studio_id", studioId);
        return ids.length ? q.not("id", "in", inList(ids)) : q;
      },
      upsert: async () => {
        if (!rows.length) return { error: null };
        const roles = await supabase.from("crew_roles").upsert(rows);
        if (roles.error) return roles;
        // Not an upsert: PostgREST's ON CONFLICT would update crew_role_id/studio_id, which authenticated may not.
        // New roles already have a zero row (insert trigger); update rates in place, insert only a truly missing row.
        const have = await supabase.from("crew_role_rates").select("crew_role_id").eq("studio_id", studioId);
        if (have.error) return have;
        const present = new Set((have.data ?? []).map((r) => r.crew_role_id));
        const missing = rateRows.filter((r) => !present.has(r.crew_role_id)).map((r) => ({ crew_role_id: r.crew_role_id, studio_id: r.studio_id, full_day_rate: r.full_day_rate, half_day_rate: r.half_day_rate }));
        if (missing.length) {
          const ins = await supabase.from("crew_role_rates").insert(missing);
          if (ins.error) return ins;
        }
        const results = await Promise.all(
          rateRows
            .filter((r) => present.has(r.crew_role_id))
            .map((r) =>
              supabase
                .from("crew_role_rates")
                .update({ full_day_rate: r.full_day_rate, half_day_rate: r.half_day_rate, updated_at: r.updated_at })
                .eq("crew_role_id", r.crew_role_id)
                .eq("studio_id", studioId),
            ),
        );
        return results.find((r) => r.error) ?? { error: null };
      },
    },
    keep,
  );
}

export async function saveServices(input: ServicesInput): Promise<ActionResult> {
  const parsed = servicesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const rows = parsed.data.rows.map((r, i) => ({
    id: r.dbId ?? crypto.randomUUID(),
    studio_id: studioId,
    name: r.name,
    input_type: r.input_type,
    price: r.price,
    sort_order: i + 1,
  }));
  const keep = parsed.data.rows.flatMap((r) => (r.dbId ? [r.dbId] : []));

  return sync(
    {
      remove: (ids) => {
        const q = supabase.from("services").delete().eq("studio_id", studioId);
        return ids.length ? q.not("id", "in", inList(ids)) : q;
      },
      upsert: () => (rows.length ? supabase.from("services").upsert(rows) : Promise.resolve({ error: null })),
    },
    keep,
  );
}

export async function saveDeliverableTypes(input: DeliverableTypesInput): Promise<ActionResult> {
  const parsed = deliverableTypesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const rows = parsed.data.rows.map((r, i) => ({
    id: r.dbId ?? crypto.randomUUID(),
    studio_id: studioId,
    name: r.name,
    default_spec: r.default_spec || null,
    turnaround_days: r.turnaround_days,
    price: r.price,
    sort_order: i + 1,
  }));
  const keep = parsed.data.rows.flatMap((r) => (r.dbId ? [r.dbId] : []));

  return sync(
    {
      remove: (ids) => {
        const q = supabase.from("deliverable_types").delete().eq("studio_id", studioId);
        return ids.length ? q.not("id", "in", inList(ids)) : q;
      },
      upsert: () =>
        rows.length ? supabase.from("deliverable_types").upsert(rows) : Promise.resolve({ error: null }),
    },
    keep,
  );
}
