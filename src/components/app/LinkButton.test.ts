import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * <Button render={<Link />} nativeButton={false}> makes Base UI put role="button" on an <a>. Links that look like buttons go
 * through LinkButton (a plain link styled with buttonVariants) instead.
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(name)) out.push(p);
  }
  return out;
}

describe("link-styled buttons", () => {
  it("no component renders a Link through Button with nativeButton={false}", () => {
    const bad: string[] = [];
    for (const file of walk(join(import.meta.dirname, "..", ".."))) {
      if (file.endsWith("LinkButton.test.ts") || file.endsWith("LinkButton.tsx")) continue;
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/<Button\b[^]*?>(?=\s*[^<\s{]|\s*<)/g)) {
        const tag = m[0].slice(0, 600);
        if (/render=\{\s*<(Link|a)\b/.test(tag) && /nativeButton=\{false\}/.test(tag)) bad.push(file);
      }
    }
    assert.deepEqual(bad, []);
  });
  it("LinkButton renders a plain link (no role override)", () => {
    const src = readFileSync(join(import.meta.dirname, "LinkButton.tsx"), "utf8");
    assert.ok(/<Link\b/.test(src) && !/role=/.test(src.replace(/role="button"[^\n]*\n/g, "").replace(/\/\*[^]*?\*\//g, "")));
  });
});
