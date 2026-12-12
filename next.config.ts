import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/**
 * Route files that exist only on a development server. `src/app/auth/demo/route.demo.ts` (the local demo sign-in link, used by
 * `npm run demo:dev`) is a route only when Next runs in the development-server phase; `next build` and `next start` use the
 * default page extensions, so the file is just an unused module and the production build has no /auth/demo route at all.
 * The phase is chosen by the Next command being run, not by an environment variable, so nothing set on a host can bring it back.
 */
const PROD_PAGE_EXTENSIONS = ["tsx", "ts", "jsx", "js"];

export default function nextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;
  return buildConfig(isDevServer ? [...PROD_PAGE_EXTENSIONS, "demo.ts"] : PROD_PAGE_EXTENSIONS);
}

function buildConfig(pageExtensions: string[]): NextConfig {
  return {
    pageExtensions,
    // The Playwright servers set NEXT_DIST_DIR so they can run next to a `demo:dev` server (one .next folder = one dev server). Unset everywhere else.
    distDir: process.env.NEXT_DIST_DIR || ".next",
    // cacheComponents (and partialPrefetching, which depends on it) are off:
    // pages are dynamic by default. See CLAUDE.md.
    // react-pdf ships its own fontkit/yoga builds; load them from node_modules at runtime.
    serverExternalPackages: ["@react-pdf/renderer"],
    // Server Actions keep the framework default body limit (1 MB), with no override. The CSV import (2 MB max) is a route handler,
    // POST /app/enquiries/import/upload, with its own limit.
    // The quote PDF reads its Inter TTFs from disk; make sure they're deployed with the route.
    outputFileTracingIncludes: {
      "/app/quotes/[id]/pdf": ["./src/features/quotes/pdf/fonts/*.ttf"],
    },
    // Quote and portal links carry a secret token: never index them, never leak it as a referrer.
    async headers() {
      return [
        {
          source: "/q/:path*",
          headers: [
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
            { key: "Cache-Control", value: "private, no-store" },
          ],
        },
        {
          source: "/e/:path*",
          headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
        },
        {
          source: "/p/:path*",
          headers: [
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
            { key: "Cache-Control", value: "private, no-store" },
          ],
        },
      ];
    },
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
