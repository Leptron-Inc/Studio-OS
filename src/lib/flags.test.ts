import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { aiIntakeEnabled } from "./flags.ts";

const saved = process.env.AI_INTAKE_ENABLED;
afterEach(() => {
  if (saved === undefined) delete process.env.AI_INTAKE_ENABLED;
  else process.env.AI_INTAKE_ENABLED = saved;
});

describe("aiIntakeEnabled", () => {
  it("is off by default and for anything but exactly 1", () => {
    delete process.env.AI_INTAKE_ENABLED;
    assert.equal(aiIntakeEnabled(), false);
    for (const v of ["0", "true", "yes", " 1", ""]) {
      process.env.AI_INTAKE_ENABLED = v;
      assert.equal(aiIntakeEnabled(), false, JSON.stringify(v));
    }
  });
  it("is on only for 1", () => {
    process.env.AI_INTAKE_ENABLED = "1";
    assert.equal(aiIntakeEnabled(), true);
  });
});
