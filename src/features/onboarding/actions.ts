"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { toE164 } from "@/lib/phone";
import {
  firstIssue,
  getActionContext,
  type ActionResult,
  type ActionResultWith,
} from "@/features/studio/auth";
import { studioStepSchema, surveySchema, type StudioStepInput, type SurveyInput } from "./schemas";

/** Step 1: create_studio() seeds roles, services, deliverables and the 50/40/10 split. */
export async function createStudio(
  input: StudioStepInput,
): Promise<ActionResultWith<{ studioId: string }>> {
  const parsed = studioStepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your session has expired. Please sign in again." };

  const { data: existing } = await supabase
    .from("studio_members")
    .select("studio_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (existing) return { ok: true, data: { studioId: existing.studio_id } };

  const { name, slug, whatsapp, city } = parsed.data;
  const { data: studioId, error } = await supabase.rpc("create_studio", {
    p_name: name,
    p_slug: slug,
    p_whatsapp: toE164(whatsapp) ?? undefined,
    p_city: city,
  });

  if (error || !studioId) {
    if (error?.code === "23505") {
      return { ok: false, error: "That studio link was just taken. Please pick another." };
    }
    return { ok: false, error: "Couldn't create your studio. Please try again." };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: { studioId } };
}

/** Step 2: save the (optional) survey and finish onboarding. */
export async function completeOnboarding(input: SurveyInput): Promise<ActionResult> {
  const parsed = surveySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { error } = await supabase
    .from("studios")
    .update({ survey: parsed.data, onboarding_completed: true })
    .eq("id", studioId);
  if (error) return { ok: false, error: "Couldn't save. Please try again." };

  revalidatePath("/", "layout");
  return { ok: true };
}
