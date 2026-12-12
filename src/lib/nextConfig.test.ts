import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import nextConfig from "../../next.config.ts";

/** The demo sign-in route (route.demo.ts) is a route only on a development server; production build and start never have it. */
describe("next.config page extensions", () => {
  it("adds demo.ts only in the development-server phase", () => {
    assert.ok(nextConfig("phase-development-server").pageExtensions?.includes("demo.ts"));
    assert.ok(!nextConfig("phase-production-build").pageExtensions?.includes("demo.ts"));
    assert.ok(!nextConfig("phase-production-server").pageExtensions?.includes("demo.ts"));
    assert.ok(!nextConfig("phase-export").pageExtensions?.includes("demo.ts"));
  });
  it("does not read any environment variable to decide (nothing a host sets can bring the route back)", () => {
    const keep = { ...process.env };
    try {
      Object.assign(process.env, { DEMO_LINK: "1", NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" });
      assert.ok(!nextConfig("phase-production-build").pageExtensions?.includes("demo.ts"));
      assert.ok(!nextConfig("phase-production-server").pageExtensions?.includes("demo.ts"));
    } finally {
      for (const k of ["DEMO_LINK", "NODE_ENV", "NEXT_PUBLIC_SUPABASE_URL"]) {
        if (keep[k] === undefined) delete process.env[k];
        else process.env[k] = keep[k];
      }
    }
  });
  it("the demo route lives in route.demo.ts, and no plain route.ts is left under /auth/demo", () => {
    const dir = join(import.meta.dirname, "..", "app", "auth", "demo");
    assert.ok(existsSync(join(dir, "route.demo.ts")));
    for (const ext of ["ts", "tsx", "js", "jsx"]) assert.ok(!existsSync(join(dir, `route.${ext}`)), `route.${ext}`);
  });

  it("keeps the framework's default Server Action body limit (no bodySizeLimit override); the CSV import is a route handler", () => {
    for (const phase of ["phase-development-server", "phase-production-build", "phase-production-server"]) {
      const cfg = nextConfig(phase);
      assert.equal(cfg.experimental?.serverActions?.bodySizeLimit, undefined, phase);
    }
    const src = readFileSync(join(import.meta.dirname, "..", "..", "next.config.ts"), "utf8");
    assert.ok(!/bodySizeLimit\s*:/.test(src));
  });
  it("the import route and service never log (no console.*), so no CSV text, row or lead data can reach a log", () => {
    for (const f of [["app", "app", "enquiries", "import", "upload", "route.ts"], ["features", "leads-import", "service.ts"], ["features", "leads-import", "client.ts"]]) {
      const text = readFileSync(join(import.meta.dirname, "..", ...f), "utf8");
      assert.ok(!/console\.|logger|Sentry/.test(text), f.join("/"));
    }
  });
});
