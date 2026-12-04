"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  firstIssue,
  getActionContext,
  type ActionResult,
  type ActionResultWith,
} from "@/features/studio/auth";
import { packageSchema, type PackageInput } from "../schemas";

export async function savePackage(input: PackageInput): Promise<ActionResultWith<{ id: string }>> {
  const parsed = packageSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;
  const { id, name, description, price, items } = parsed.data;

  // Every referenced role / service / deliverable must belong to this studio.
  const [roles, services, types] = await Promise.all([
    supabase.from("crew_roles").select("id").eq("studio_id", studioId),
    supabase.from("services").select("id").eq("studio_id", studioId),
    supabase.from("deliverable_types").select("id").eq("studio_id", studioId),
  ]);
  const ok = (ids: { id: string }[] | null) => new Set((ids ?? []).map((r) => r.id));
  const roleIds = ok(roles.data);
  const serviceIds = ok(services.data);
  const typeIds = ok(types.data);
  const valid =
    items.events.every((e) => e.crew.every((c) => roleIds.has(c.crew_role_id))) &&
    items.services.every((s) => serviceIds.has(s.service_id)) &&
    items.deliverables.every((d) => typeIds.has(d.deliverable_type_id));
  if (!valid) {
    return { ok: false, error: "Something in this package was deleted. Reload and try again." };
  }

  const row = { name, description: description || null, price, items };

  if (id) {
    const { data, error } = await supabase
      .from("packages")
      .update(row)
      .eq("id", id)
      .eq("studio_id", studioId)
      .select("id")
      .maybeSingle();
    if (error || !data) return { ok: false, error: "Couldn't save the package. Please try again." };
  } else {
    const { count } = await supabase
      .from("packages")
      .select("id", { count: "exact", head: true })
      .eq("studio_id", studioId);
    const { data, error } = await supabase
      .from("packages")
      .insert({ ...row, studio_id: studioId, sort_order: (count ?? 0) + 1 })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: "Couldn't create the package. Please try again." };
    revalidatePath("/app/settings", "layout");
    return { ok: true, data: { id: data.id } };
  }

  revalidatePath("/app/settings", "layout");
  return { ok: true, data: { id } };
}

export async function deletePackage(input: { id: string }): Promise<ActionResult> {
  const parsed = z.object({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid package." };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { error } = await supabase
    .from("packages")
    .delete()
    .eq("id", parsed.data.id)
    .eq("studio_id", studioId);
  if (error) return { ok: false, error: "Couldn't delete the package. Please try again." };

  revalidatePath("/app/settings", "layout");
  return { ok: true };
}
