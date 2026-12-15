import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";

/** The error pages show friendly text and a Try again button only: never the error, its message, stack or digest. */
describe("error pages never show error details", () => {
  for (const file of ["error.tsx", "global-error.tsx"]) {
    it(file, () => {
      const raw = fs.readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
      const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); // code only, not comments
      assert.doesNotMatch(src, /\berror\b\s*[.,)}]/, "does not take or read the error prop");
      assert.doesNotMatch(src, /\.(message|stack|digest)\b/);
      assert.match(src, /Try again/);
      assert.match(src, /retry/);
    });
  }
});
