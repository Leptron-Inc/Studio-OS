import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/urls";

/** The public pages worth indexing. No app, quote, portal or enquiry-form URLs. Empty when the app URL isn't configured. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  if (!base) return [];
  return ["/privacy", "/terms"].map((path) => ({ url: `${base}${path}`, changeFrequency: "yearly" as const }));
}
