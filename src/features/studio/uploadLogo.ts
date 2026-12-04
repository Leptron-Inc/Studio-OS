"use client";

import { createClient } from "@/lib/supabase/client";
import { checkLogoFile, logoPath, STUDIO_ASSETS_BUCKET } from "./logo";

/**
 * Uploads straight from the browser to studio-assets/<studio_id>/logo.<ext>
 * (storage RLS only allows members of that studio). Returns the storage path.
 */
export async function uploadStudioLogo(
  studioId: string,
  file: File,
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const problem = checkLogoFile(file);
  if (problem) return { ok: false, error: problem };

  const supabase = createClient();
  const path = logoPath(studioId, file);
  const { error } = await supabase.storage
    .from(STUDIO_ASSETS_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (error) return { ok: false, error: "Couldn't upload the logo. Please try again." };
  return { ok: true, path };
}
