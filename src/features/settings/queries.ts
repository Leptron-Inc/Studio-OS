import "server-only";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/features/studio/queries";
import { packageItemsSchema, type PackageItems } from "./schemas";

const MANAGERS = ["owner", "manager"] as const;

export async function getSettingsStudio() {
  const { studio } = await requireRole([...MANAGERS]);
  return studio;
}

export async function listCrewRoles() {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("crew_roles")
    .select("id, name, full_day_rate, half_day_rate")
    .eq("studio_id", studio.id)
    .order("sort_order")
    .order("created_at");
  return data ?? [];
}

export async function listServices() {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("services")
    .select("id, name, input_type, price")
    .eq("studio_id", studio.id)
    .order("sort_order")
    .order("created_at");
  return data ?? [];
}

export async function listDeliverableTypes() {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("deliverable_types")
    .select("id, name, default_spec, turnaround_days, price")
    .eq("studio_id", studio.id)
    .order("sort_order")
    .order("created_at");
  return data ?? [];
}

export async function listPaymentSplit() {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("payment_split_items")
    .select("name, percent, anchor, offset_days")
    .eq("studio_id", studio.id)
    .order("sort_order");
  return data ?? [];
}

/** Older or hand-edited rows may not match the current shape; fall back to empty. */
export function parsePackageItems(raw: unknown): PackageItems {
  const parsed = packageItemsSchema.safeParse(raw);
  return parsed.success ? parsed.data : { events: [], services: [], deliverables: [] };
}

export async function listPackages() {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("packages")
    .select("id, name, description, price, items")
    .eq("studio_id", studio.id)
    .order("sort_order")
    .order("created_at");
  return (data ?? []).map((p) => ({ ...p, items: parsePackageItems(p.items) }));
}

export async function getPackage(id: string) {
  const { studio } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("packages")
    .select("id, name, description, price, items")
    .eq("studio_id", studio.id)
    .eq("id", id)
    .maybeSingle();
  return data ? { ...data, items: parsePackageItems(data.items) } : null;
}

export type TeamAccessMember = {
  id: string;
  userId: string;
  role: "owner" | "manager" | "crew";
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  isMe: boolean;
};

export async function listMembers(): Promise<{ members: TeamAccessMember[]; myRole: string }> {
  const { studio, user, role } = await requireRole([...MANAGERS]);
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("studio_members")
    .select("id, user_id, role, created_at")
    .eq("studio_id", studio.id)
    .order("created_at");

  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email, avatar_url").in("id", ids)
    : { data: [] };
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  const members = (rows ?? []).map((r) => {
    const p = byId.get(r.user_id);
    return {
      id: r.id,
      userId: r.user_id,
      role: r.role,
      name: p?.full_name ?? null,
      email: p?.email ?? null,
      avatarUrl: p?.avatar_url ?? null,
      isMe: r.user_id === user.id,
    };
  });
  return { members, myRole: role };
}

/** Roles, services and deliverables the package editor can pick from (numbers, not numeric strings). */
export async function getPackageCatalog() {
  const [roles, services, deliverables] = await Promise.all([
    listCrewRoles(),
    listServices(),
    listDeliverableTypes(),
  ]);
  return {
    roles: roles.map((r) => ({
      id: r.id,
      name: r.name,
      full_day_rate: Number(r.full_day_rate),
      half_day_rate: Number(r.half_day_rate),
    })),
    services: services.map((s) => ({ id: s.id, name: s.name, input_type: s.input_type, price: Number(s.price) })),
    deliverables: deliverables.map((d) => ({
      id: d.id,
      name: d.name,
      default_spec: d.default_spec,
      price: Number(d.price),
    })),
  };
}
