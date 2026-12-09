import "server-only";
import { cache } from "react";
import { rpcGetPublicStudio } from "@/lib/supabase/publicRpc";
import { SLUG_PATTERN } from "@/lib/slug";
import { publicStudioSchema, type PublicStudio } from "./schemas";

export type StudioLookup = { kind: "ok"; studio: PublicStudio } | { kind: "missing" } | { kind: "limited" };

/**
 * Studio header for /e/[slug], via get_public_studio() through the server-only wrapper (rate limited).
 * Missing for unknown or malformed slugs. Cached per request.
 */
export const getPublicStudio = cache(async (slug: string): Promise<StudioLookup> => {
  const clean = slug.trim().toLowerCase();
  if (!SLUG_PATTERN.test(clean)) return { kind: "missing" };

  const res = await rpcGetPublicStudio(clean);
  if (res.status === "limited") return { kind: "limited" };
  if (res.status === "error") throw new Error(`get_public_studio failed: ${res.message}`);
  if (!res.data) return { kind: "missing" };

  const parsed = publicStudioSchema.safeParse(res.data);
  return parsed.success ? { kind: "ok", studio: parsed.data } : { kind: "missing" };
});
