import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/urls";

/**
 * Only the legal pages are meant to be found. The signed-in app, auth routes and APIs are disallowed.
 * /e, /q and /p are deliberately NOT disallowed: they carry a noindex header/meta, and a crawler can only
 * obey "noindex" on a page it is allowed to fetch (a robots.txt block can still leave the bare URL listed).
 */
export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: [{ userAgent: "*", allow: ["/privacy", "/terms"], disallow: ["/app", "/auth", "/api", "/onboarding"] }],
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
