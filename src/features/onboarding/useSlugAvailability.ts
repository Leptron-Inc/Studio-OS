"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { SLUG_PATTERN } from "@/lib/slug";

export type SlugStatus = "empty" | "invalid" | "checking" | "available" | "taken" | "error";

/** Debounced live check against is_slug_available(). */
export function useSlugAvailability(slug: string): SlugStatus {
  const [result, setResult] = useState<{ slug: string; status: SlugStatus } | null>(null);
  const valid = SLUG_PATTERN.test(slug);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data, error } = await createClient().rpc("is_slug_available", { p_slug: slug });
      if (cancelled) return;
      setResult({ slug, status: error ? "error" : data ? "available" : "taken" });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, valid]);

  if (!slug) return "empty";
  if (!valid) return "invalid";
  return result?.slug === slug ? result.status : "checking";
}
