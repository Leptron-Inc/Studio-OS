"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { firstIssue, getActionContext, type ActionResult } from "@/features/studio/auth";

const input = z.object({ project_id: z.uuid() });
const enabledInput = input.extend({ enabled: z.boolean() });
const refresh = (projectId: string) => revalidatePath(`/app/projects/${projectId}`, "layout");

/** Switch the client portal for a project on or off. The link stays the same; off just shows "doesn't work". */
export async function setPortalEnabled(v: z.input<typeof enabledInput>): Promise<ActionResult> {
  const parsed = enabledInput.safeParse(v);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { data, error } = await auth.ctx.supabase
    .from("project_private").update({ portal_enabled: parsed.data.enabled })
    .eq("project_id", parsed.data.project_id).eq("studio_id", auth.ctx.studioId).select("project_id");
  if (error || !data?.length) return { ok: false, error: "Couldn't change the client page. Please try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}

/** New link: the old one (possibly already in a WhatsApp chat) stops working straight away. */
export async function resetPortalLink(v: z.input<typeof input>): Promise<ActionResult> {
  const parsed = input.safeParse(v);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { error } = await auth.ctx.supabase.rpc("rotate_portal_token", { p_project: parsed.data.project_id });
  if (error) return { ok: false, error: "Couldn't reset the link. Please try again." };
  refresh(parsed.data.project_id);
  return { ok: true };
}
