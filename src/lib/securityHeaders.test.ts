import { describe, it } from "node:test";
import assert from "node:assert/strict";
import nextConfig from "../../next.config.ts";
import { COMMON_HEADERS, ENFORCED_CSP, headerRules, isDocumentPath, reportOnlyCsp } from "./securityHeaders.ts";

/** What Next would match, for the few source shapes used here (a plain path, /x/:path*, and one negative lookahead). */
function matches(source: string, path: string): boolean {
  if (source === "/:path*") return true;
  const named = /^(\/[a-z]+)\/:path\*$/.exec(source);
  if (named) return path === named[1] || path.startsWith(named[1] + "/");
  return new RegExp(`^${source}$`).test(path);
}
/** The headers a path ends up with. Fails if two matching rules set the same header to different values. */
function effective(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rule of headerRules()) {
    if (!matches(rule.source, path)) continue;
    for (const h of rule.headers) {
      const key = h.key.toLowerCase();
      assert.ok(!(key in out) || out[key] === h.value, `${path}: two rules set ${h.key} differently`);
      out[key] = h.value;
    }
  }
  return out;
}

describe("header table (next.config headers())", () => {
  it("next.config uses exactly this table", async () => {
    for (const phase of ["phase-development-server", "phase-production-build", "phase-production-server"]) {
      assert.deepEqual(await nextConfig(phase).headers?.(), headerRules(), phase);
    }
  });
  it("every route gets nosniff, X-Frame-Options DENY, the Permissions-Policy and only the three enforced CSP directives", () => {
    for (const path of ["/", "/login", "/app", "/app/enquiries", "/app/finances/export", "/e/leptron-shutters", "/q/abc123", "/p/abc123", "/privacy", "/terms", "/auth/callback", "/robots.txt"]) {
      const h = effective(path);
      assert.equal(h["x-content-type-options"], "nosniff", path);
      assert.equal(h["x-frame-options"], "DENY", path);
      assert.equal(h["content-security-policy"], "frame-ancestors 'none'; base-uri 'self'; object-src 'none'", path);
      assert.match(h["permissions-policy"], /camera=\(\).*microphone=\(\).*geolocation=\(\).*payment=\(\)/, path);
      assert.equal(h["content-security-policy"], ENFORCED_CSP);
    }
    assert.ok(COMMON_HEADERS.every((h) => h.key.toLowerCase() !== "content-security-policy-report-only"), "the report-only policy is per request, in the proxy");
  });
  it("/q/* and /p/* keep no-referrer, noindex and no-store (and nothing weaker)", () => {
    for (const path of ["/q/abc123", "/q/abc123/anything", "/p/abc123", "/p/abc123/x"]) {
      const h = effective(path);
      assert.equal(h["referrer-policy"], "no-referrer", path);
      assert.equal(h["x-robots-tag"], "noindex, nofollow", path);
      assert.equal(h["cache-control"], "private, no-store", path);
    }
  });
  it("everything else gets strict-origin-when-cross-origin; the enquiry form is noindex; no other page is no-store", () => {
    for (const path of ["/", "/login", "/app", "/app/projects/x", "/privacy", "/terms", "/onboarding", "/qa", "/pay", "/quotes"]) {
      const h = effective(path);
      assert.equal(h["referrer-policy"], "strict-origin-when-cross-origin", path);
      assert.equal(h["cache-control"], undefined, path);
      assert.equal(h["x-robots-tag"], undefined, path);
    }
    assert.equal(effective("/e/leptron-shutters")["x-robots-tag"], "noindex, nofollow");
    assert.equal(effective("/e/leptron-shutters")["referrer-policy"], "strict-origin-when-cross-origin");
  });
  it("sets no Strict-Transport-Security: Vercel sends its own and the app sets nothing", () => {
    for (const rule of headerRules()) for (const h of rule.headers) assert.notEqual(h.key.toLowerCase(), "strict-transport-security");
  });
});

describe("report-only CSP", () => {
  const prod = reportOnlyCsp({ supabaseUrl: "https://abcd.supabase.co/rest/v1?x=1", dev: false });
  const dev = reportOnlyCsp({ supabaseUrl: "http://127.0.0.1:54321", dev: true });
  const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(name + " ")) ?? "";
  it("scripts: self and unsafe-inline (the nonce policy does not work on Vercel's Next 16 build); no nonce, no strict-dynamic, no eval in production", () => {
    const s = directive(prod, "script-src");
    assert.equal(s, "script-src 'self' 'unsafe-inline'");
    assert.ok(!prod.includes("nonce-") && !prod.includes("strict-dynamic"), "no nonce and no strict-dynamic anywhere");
    assert.ok(!s.includes("unsafe-eval"));
    assert.ok(directive(dev, "script-src").includes("'unsafe-eval'"));
  });
  it("lists exactly the sources the app needs: Supabase origin (no path) for images and connections, data: and blob: images, self fonts", () => {
    assert.equal(directive(prod, "img-src"), "img-src 'self' data: blob: https://lh3.googleusercontent.com https://abcd.supabase.co");
    assert.equal(directive(prod, "connect-src"), "connect-src 'self' https://abcd.supabase.co");
    assert.equal(directive(prod, "font-src"), "font-src 'self'");
    assert.equal(directive(prod, "style-src"), "style-src 'self' 'unsafe-inline'");
    assert.equal(directive(prod, "frame-src"), "frame-src 'none'");
    assert.equal(directive(prod, "object-src"), "object-src 'none'");
    assert.ok(!/ws:|wss:/.test(prod), "no websocket in production");
    assert.ok(directive(dev, "connect-src").includes("ws://localhost:*"));
  });
  it("copes with a missing or broken Supabase URL (no extra origin, still a valid policy)", () => {
    for (const url of [undefined, "", "not a url"]) assert.equal(directive(reportOnlyCsp({ supabaseUrl: url, dev: false }), "img-src"), "img-src 'self' data: blob: https://lh3.googleusercontent.com");
  });
  it("is not part of the enforced header and does not repeat frame-ancestors (ignored in report-only)", () => {
    assert.ok(!prod.includes("frame-ancestors"));
  });
});

describe("isDocumentPath", () => {
  it("pages get a CSP; downloads, JSON routes, redirects and crawler files do not", () => {
    for (const p of ["/", "/app", "/app/enquiries", "/q/abc", "/p/abc", "/e/x", "/login", "/privacy"]) assert.ok(isDocumentPath(p), p);
    for (const p of ["/app/finances/export", "/app/calendar/export", "/app/quotes/abc/pdf", "/app/enquiries/import/upload", "/auth/callback", "/auth/demo", "/robots.txt", "/sitemap.xml"]) assert.ok(!isDocumentPath(p), p);
  });
});
