import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import type { MemberRole } from "./queries";

/** What every Server Action returns. */
export type ActionResult = { ok: true } | { ok: false; error: string };
export type ActionResultWith<T> = { ok: true; data: T } | { ok: false; error: string };

type ActionContext = {
  supabase: SupabaseClient<Database>;
  userId: string;
  studioId: string;
  role: MemberRole;
};

/**
 * Auth check for Server Actions. Unlike getCurrentStudio() it never redirects:
 * it returns an error the form can show.
 */
export async function getActionContext(
  allowed: MemberRole[] = ["owner", "manager"],
): Promise<{ ok: true; ctx: ActionContext } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your session has expired. Please sign in again." };

  const { data: membership } = await supabase
    .from("studio_members")
    .select("studio_id, role")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!membership) return { ok: false, error: "No studio found for your account." };
  if (!allowed.includes(membership.role)) {
    return { ok: false, error: "You don't have permission to do that." };
  }

  return {
    ok: true,
    ctx: { supabase, userId: user.id, studioId: membership.studio_id, role: membership.role },
  };
}

/** First zod issue as a readable sentence. */
export function firstIssue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}
