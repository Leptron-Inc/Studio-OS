/**
 * Day 14 step 10: every security header in one place (no imports, so `node --test` runs it). One revert of the commit that added
 * this file (and the three call sites: next.config.ts headers(), the proxy and the two legal pages) removes all of it.
 *
 *   Enforced everywhere:       X-Content-Type-Options, X-Frame-Options, Permissions-Policy, and a Content-Security-Policy that holds
 *                              only frame-ancestors / base-uri / object-src.
 *   Report-Only (not enforced): the full CSP, built per request with a nonce in src/proxy.ts. Nothing is blocked by it; violations
 *                              show in the browser console and are collected by e2e/csp-crawl.spec.ts.
 *   Referrer-Policy:           strict-origin-when-cross-origin, except /q and /p which keep no-referrer (their URLs hold a secret).
 *   HSTS:                      not set here. Vercel sends its own (max-age=63072000, no includeSubDomains, no preload).
 */
export type Header = { key: string; value: string };

const NO_REFERRER_PAGES = ["/q/:path*", "/p/:path*"];

/** The CSP that is enforced. Only these three directives: none of them can break a page the app has today (nothing is framed, no <base>, no plugins). */
export const ENFORCED_CSP = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

const PERMISSIONS_POLICY = ["camera=()", "microphone=()", "geolocation=()", "payment=()", "usb=()", "bluetooth=()", "serial=()"].join(", ");

/** On every route. */
export const COMMON_HEADERS: Header[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
  { key: "Content-Security-Policy", value: ENFORCED_CSP },
];

export const DEFAULT_REFERRER: Header = { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" };

/** Quote and portal links carry a secret token: never index them, never leak it as a referrer, never cache them. */
export const SECRET_LINK_HEADERS: Header[] = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Cache-Control", value: "private, no-store" },
];

/**
 * The rules for next.config.ts headers(). The three groups are disjoint on Referrer-Policy (the default rule skips /q and /p), so
 * the result never depends on how Next orders or merges two rules that set the same header.
 */
export function headerRules(): { source: string; headers: Header[] }[] {
  return [
    { source: "/:path*", headers: COMMON_HEADERS },
    { source: "/((?!q/|p/).*)", headers: [DEFAULT_REFERRER] },
    ...NO_REFERRER_PAGES.map((source) => ({ source, headers: SECRET_LINK_HEADERS })),
    { source: "/e/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
  ];
}

/** Paths that are not HTML pages (downloads, JSON, redirects, crawler files): no CSP is sent for them. */
export function isDocumentPath(pathname: string): boolean {
  return !/\/(export|pdf|upload)$/.test(pathname) && pathname !== "/auth/callback" && pathname !== "/auth/demo" && pathname !== "/robots.txt" && pathname !== "/sitemap.xml";
}

/**
 * The full policy, sent as Content-Security-Policy-Report-Only. Sources, and why:
 *   scripts   self + unsafe-inline. A nonce policy (nonce + strict-dynamic) does not work on Vercel's build of Next 16: production
 *             renders "nonce":"$undefined" on Next's scripts even with the request headers present, so Next's inline scripts
 *             would all be reported. Tightening this is deferred until a Next or Vercel update; see docs/SESSIONS.md.
 *   styles    self + unsafe-inline: inline style attributes (and injected style tags) cannot carry a nonce.
 *   fonts     self: next/font downloads Plus Jakarta Sans, Doto and Fraunces at build time and serves them from /_next/static/media.
 *   images    self, data: (the UPI and enquiry QR codes), blob: (the logo preview) and the Supabase storage origin (studio logos).
 *   connect   self and the Supabase origin (slug check, logo upload). No websocket: there is no realtime. A development server
 *             also needs its hot-reload websocket and eval, so those two are added only when `dev` is set.
 *   nothing   else: frames, objects, other origins. Google sign-in only navigates away, which no fetch directive governs.
 */
export function reportOnlyCsp({ supabaseUrl, dev }: { supabaseUrl: string | undefined; dev: boolean }): string {
  let supabase = "";
  try {
    supabase = supabaseUrl ? new URL(supabaseUrl).origin : "";
  } catch {
    supabase = "";
  }
  const list = (...parts: (string | false)[]) => parts.filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    list("script-src 'self' 'unsafe-inline'", dev && "'unsafe-eval'"),
    "style-src 'self' 'unsafe-inline'",
    list("img-src 'self' data: blob: https://lh3.googleusercontent.com", supabase),
    "font-src 'self'",
    list("connect-src 'self'", supabase, dev && "ws://localhost:* ws://127.0.0.1:*"),
    "frame-src 'none'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
}
