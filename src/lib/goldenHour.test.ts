import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

// The design tokens are read from globals.css itself, so the test fails if a colour is changed without checking contrast (WCAG AA).
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const root = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(root);
  assert.ok(m, `token --${name} must be a #rrggbb colour in :root`);
  return m[1];
};
const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const surfaces = () => [token("background"), token("card"), token("subcard"), token("gold-tint")];

describe("calm palette: white cards, one gold accent, tint only on the hero (WCAG AA)", () => {
  it("ink is at least 7:1 and muted text at least 4.5:1 on the canvas, cards, sub-cards and the hero tint", () => {
    for (const bg of surfaces()) {
      assert.ok(contrast(token("foreground"), bg) >= 7, `foreground on ${bg}`);
      assert.ok(contrast(token("muted-foreground"), bg) >= 4.5, `muted-foreground on ${bg} ${contrast(token("muted-foreground"), bg).toFixed(2)}`);
    }
  });
  it("the hero tint is faint: within 6% lightness of white, and not white", () => {
    const t = token("gold-tint");
    assert.equal(t.toLowerCase(), "#faf3e4");
    assert.ok(contrast("#FFFFFF", t) > 1.02 && contrast("#FFFFFF", t) < 1.12, `tint vs white ${contrast("#FFFFFF", t).toFixed(3)}`);
  });
  it("the accent text colour is AA on white and on the tint", () => {
    for (const bg of [token("card"), token("gold-tint")]) assert.ok(contrast(token("gold-deep"), bg) >= 4.5, `gold-deep on ${bg} ${contrast(token("gold-deep"), bg).toFixed(2)}`);
  });
  it("the accent as a graphic (highlight bar, ring, marker, dots) is at least 3:1 on white, the canvas and the tint", () => {
    for (const bg of [token("card"), token("background"), token("gold-tint")]) assert.ok(contrast(token("gold"), bg) >= 3, `gold on ${bg} ${contrast(token("gold"), bg).toFixed(2)}`);
  });
  it("the calendar's today marker: ink digit on the gold tint is 7:1, the gold ring is 3:1 on white and on the tint", () => {
    assert.ok(contrast(token("foreground"), token("gold-tint")) >= 7, "ink digit on gold-tint");
    for (const bg of [token("card"), token("gold-tint")]) assert.ok(contrast(token("gold"), bg) >= 3, `gold ring on ${bg}`);
    // the old marker (white digit on a gold circle) fails AA text, so it must not come back
    assert.ok(contrast("#FFFFFF", token("gold")) < 4.5);
  });
  it("the focus ring and the primary button", () => {
    for (const bg of [token("background"), token("card")]) assert.ok(contrast(token("ring"), bg) >= 3, `ring on ${bg}`);
    assert.ok(contrast(token("primary-foreground"), token("primary")) >= 7);
  });
  it("every status pill pair is 4.5:1; status dots are 3:1 on white", () => {
    for (const s of ["grey", "amber", "blue", "green", "red", "purple"]) {
      const c = contrast(token(`status-${s}-fg`), token(`status-${s}`));
      assert.ok(c >= 4.5, `status ${s} ${c.toFixed(2)}`);
    }
    for (const d of ["dot-green", "dot-red"]) assert.ok(contrast(token(d), token("card")) >= 3, d);
  });
  it("the heatmap ramp is one hue and its lightest step stays visible on white", () => {
    assert.ok(contrast(token("chart-heat-0"), token("card")) >= 1.1, `heat-0 vs white ${contrast(token("chart-heat-0"), token("card")).toFixed(2)}`);
    const steps = [0, 1, 2, 3, 4].map((i) => lum(token(`chart-heat-${i}`)));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i] < steps[i - 1], "each heatmap step is darker than the one before");
  });
  it("neutral chart bars are visible on their track", () => {
    assert.ok(contrast(token("chart-neutral"), token("chart-track")) >= 1.15);
  });
});

describe("no leftover loud palette", () => {
  const banned = /grad-(amber|rose|lavender|sage)|\bmesh\b|gold-(amber|rose|lavender|sage|ink)|chart-lime|feTurbulence/;
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(f) ? [p] : [];
    });
  it("no gradient card, mesh, grain or rose/sage/lavender token is left in src", () => {
    const srcDir = fileURLToPath(new URL("..", import.meta.url));
    const hits = walk(srcDir).filter((f) => !f.endsWith("goldenHour.test.ts") && banned.test(readFileSync(f, "utf8")));
    assert.deepEqual(hits, []);
  });
});
