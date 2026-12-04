"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { firstIssue, getActionContext, type ActionResult } from "./auth";
import { isLogoPathFor, STUDIO_ASSETS_BUCKET } from "./logo";

const logoSchema = z.object({ path: z.string().max(200).nullable() });

/**
 * Point studios.logo_url at an uploaded file (path from uploadStudioLogo),
 * or clear it with null. Adds ?v= so the public CDN doesn't serve the old logo.
 */
export async function setStudioLogo(input: { path: string | null }): Promise<ActionResult> {
  const parsed = logoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const auth = await getActionContext(["owner", "manager"]);
  if (!auth.ok) return auth;
  const { supabase, studioId } = auth.ctx;

  const { path } = parsed.data;
  let logoUrl: string | null = null;

  if (path) {
    if (!isLogoPathFor(studioId, path)) return { ok: false, error: "Invalid logo file." };
    const { data } = supabase.storage.from(STUDIO_ASSETS_BUCKET).getPublicUrl(path);
    logoUrl = `${data.publicUrl}?v=${Date.now()}`;
  }

  // Remove old logos (e.g. logo.png after uploading logo.jpg, or all of them on remove)
  const bucket = supabase.storage.from(STUDIO_ASSETS_BUCKET);
  const { data: files } = await bucket.list(studioId, { search: "logo." });
  const stale = (files ?? [])
    .map((f) => `${studioId}/${f.name}`)
    .filter((p) => p !== path && isLogoPathFor(studioId, p));
  if (stale.length) await bucket.remove(stale);

  const { error } = await supabase.from("studios").update({ logo_url: logoUrl }).eq("id", studioId);
  if (error) return { ok: false, error: "Couldn't save the logo. Please try again." };

  revalidatePath("/app", "layout");
  return { ok: true };
}
