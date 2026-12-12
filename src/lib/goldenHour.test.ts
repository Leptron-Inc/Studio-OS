import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The design tokens are read from globals.css itself, so the test fails if a colour is changed without checking contrast (WCAG AA).
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const root = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(root);
  assert.ok(m, `token --${name} must be a #rrggbb colour in :root`);
  return m[1];
};
const lin = (c: number) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("golden hour palette, WCAG AA", () => {
  const tones = ["amber", "rose", "lavender", "sage"];
  it("ink and soft ink are readable on every gradient stop (4.5:1)", () => {
    for (const t of tones) {
      for (const stop of [1, 2]) {
        const bg = token(`gold-${t}-${stop}`);
        assert.ok(contrast(token("gold-ink"), bg) >= 4.5, `ink on ${t}-${stop} ${contrast(token("gold-ink"), bg).toFixed(2)}`);
        assert.ok(contrast(token("gold-ink-soft"), bg) >= 4.5, `ink-soft on ${t}-${stop} ${contrast(token("gold-ink-soft"), bg).toFixed(2)}`);
      }
    }
  });
  it("body text, muted text and the primary button pass on the canvas and on cards", () => {
    for (const bg of [token("background"), token("card"), token("subcard")]) {
      assert.ok(contrast(token("foreground"), bg) >= 7, `foreground on ${bg}`);
      assert.ok(contrast(token("muted-foreground"), bg) >= 4.5, `muted-foreground on ${bg} ${contrast(token("muted-foreground"), bg).toFixed(2)}`);
    }
    assert.ok(contrast(token("primary-foreground"), token("primary")) >= 7);
  });
  it("the focus ring is at least 3:1 against the card and the canvas", () => {
    for (const bg of [token("background"), token("card")]) assert.ok(contrast(token("ring"), bg) >= 3, `ring on ${bg} ${contrast(token("ring"), bg).toFixed(2)}`);
  });
  it("every status chip pair is 4.5:1", () => {
    for (const s of ["grey", "amber", "blue", "green", "red", "purple"]) {
      const c = contrast(token(`status-${s}-fg`), token(`status-${s}`));
      assert.ok(c >= 4.5, `status ${s} ${c.toFixed(2)}`);
    }
  });
});
