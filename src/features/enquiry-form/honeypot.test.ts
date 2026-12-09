import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HONEYPOT_FIELD, LEGACY_HONEYPOT_FIELD, honeypotTripped } from "./honeypot.ts";

describe("honeypotTripped", () => {
  it("is quiet for a normal visitor: new name empty, old name absent or empty", () => {
    assert.equal(honeypotTripped({}), false);
    assert.equal(honeypotTripped({ hp_ref: "" }), false);
    assert.equal(honeypotTripped({ company: "" }), false); // a page cached before the rename
    assert.equal(honeypotTripped({ hp_ref: "", company: "" }), false);
  });
  it("trips on either name, so a cached page cannot slip a bot through", () => {
    assert.equal(honeypotTripped({ hp_ref: "Acme" }), true);
    assert.equal(honeypotTripped({ company: "Acme" }), true);
    assert.equal(honeypotTripped({ hp_ref: "a", company: "b" }), true);
  });
  it("keeps both field names stable", () => {
    assert.equal(HONEYPOT_FIELD, "hp_ref");
    assert.equal(LEGACY_HONEYPOT_FIELD, "company");
  });
});
