import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

export type MemberRole = Database["public"]["Enums"]["member_role"];
export type Studio = Database["public"]["Tables"]["studios"]["Row"];

export type CurrentStudio = {
  user: { id: string; email: string | null; name: string | null; avatarUrl: string | null };
  studio: Studio;
  role: MemberRole;
};

/**
 * The signed-in user, their studio and their role in it.
 * Redirects to /login (no session) or /onboarding (no studio), so callers can
 * rely on a full result. Cached per request.
 */
export const getCurrentStudio = cache(async (): Promise<CurrentStudio> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: membership } = await supabase
    .from("studio_members")
    .select("role, studios(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const studio = membership?.studios;
  if (!membership || !studio || Array.isArray(studio)) redirect("/onboarding");

  const meta = user.user_metadata as { full_name?: string; name?: string; avatar_url?: string };
  return {
    user: {
      id: user.id,
      email: user.email ?? null,
      name: meta.full_name ?? meta.name ?? null,
      avatarUrl: meta.avatar_url ?? null,
    },
    studio,
    role: membership.role,
  };
});

/** For money pages: crew are sent back to the dashboard. */
export async function requireRole(allowed: MemberRole[]): Promise<CurrentStudio> {
  const current = await getCurrentStudio();
  if (!allowed.includes(current.role)) redirect("/app");
  return current;
}
