"use server";

import { revalidatePath } from "next/cache";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";
import { memberIdSchema, memberRoleSchema } from "../schemas";

/** Owner only (RLS: members_owner_write). You can't change or remove yourself here. */
async function loadOtherMember(memberId: string) {
  const auth = await getActionContext(["owner"]);
  if (!auth.ok) return auth;
  const { supabase, studioId, userId } = auth.ctx;

  const { data: member } = await supabase
    .from("studio_members")
    .select("id, user_id")
    .eq("id", memberId)
    .eq("studio_id", studioId)
    .maybeSingle();
  if (!member) return { ok: false as const, error: "Member not found." };
  if (member.user_id === userId) {
    return { ok: false as const, error: "You can't change your own access." };
  }
  return { ok: true as const, supabase, studioId };
}

export async function updateMemberRole(input: {
  memberId: string;
  role: "owner" | "manager" | "crew";
}): Promise<ActionResult> {
  const parsed = memberRoleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const res = await loadOtherMember(parsed.data.memberId);
  if (!res.ok) return res;

  const { error } = await res.supabase
    .from("studio_members")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.memberId)
    .eq("studio_id", res.studioId);
  if (error) return { ok: false, error: "Couldn't change the role. Please try again." };

  revalidatePath("/app/settings/team");
  return { ok: true };
}

export async function removeMember(input: { memberId: string }): Promise<ActionResult> {
  const parsed = memberIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid member." };

  const res = await loadOtherMember(parsed.data.memberId);
  if (!res.ok) return res;

  const { error } = await res.supabase
    .from("studio_members")
    .delete()
    .eq("id", parsed.data.memberId)
    .eq("studio_id", res.studioId);
  if (error) return { ok: false, error: "Couldn't remove the member. Please try again." };

  revalidatePath("/app/settings/team");
  return { ok: true };
}
