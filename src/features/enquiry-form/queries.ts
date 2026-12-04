import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { SLUG_PATTERN } from "@/lib/slug";
import { publicStudioSchema, type PublicStudio } from "./schemas";

/** Studio header for /e/[slug]. Null for unknown or malformed slugs. Cached per request. */
export const getPublicStudio = cache(async (slug: string): Promise<PublicStudio | null> => {
  const clean = slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(clean)) return null;

  const { data, error } = await createPublicClient().rpc("get_public_studio", { p_slug: clean });
  if (error) throw new Error(`get_public_studio failed: ${error.message}`);
  if (!data) return null;

  const parsed = publicStudioSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
});
