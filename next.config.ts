import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Playwright servers set NEXT_DIST_DIR so they can run next to a `demo:dev` server (one .next folder = one dev server). Unset everywhere else.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // cacheComponents (and partialPrefetching, which depends on it) are off:
  // pages are dynamic by default. See CLAUDE.md.
  // react-pdf ships its own fontkit/yoga builds; load them from node_modules at runtime.
  serverExternalPackages: ["@react-pdf/renderer"],
  // The enquiry CSV import sends the file text (2 MB max) to a Server Action; the default limit is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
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

export default nextConfig;
