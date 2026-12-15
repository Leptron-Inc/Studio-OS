import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canActOnQuote, isQuoteExpired, titleHasCouple } from "./state.ts";

describe("quote state on the public page", () => {
  it("a stored-expired quote is expired and offers neither Accept nor Request changes", () => {
    const q = { status: "expired", expired: false } as const;
    assert.equal(isQuoteExpired(q), true);
    assert.equal(canActOnQuote(q), false);
  });
  it("a live quote past its date is expired and not actionable", () => {
    for (const status of ["sent", "changes_requested"] as const) {
      assert.equal(isQuoteExpired({ status, expired: true }), true);
      assert.equal(canActOnQuote({ status, expired: true }), false);
    }
  });
  it("a sent or changes-requested quote inside its date is actionable", () => {
    assert.equal(canActOnQuote({ status: "sent", expired: false }), true);
    assert.equal(canActOnQuote({ status: "changes_requested", expired: false }), true);
  });
  it("an accepted quote is not actionable", () => assert.equal(canActOnQuote({ status: "accepted", expired: false }), false));
});

describe("titleHasCouple", () => {
  it("true when both names are in the title", () => assert.equal(titleHasCouple("Asha & Ravi Sample Wedding - quote", "Asha & Ravi"), true));
  it("false when the title is custom", () => assert.equal(titleHasCouple("Udaipur destination package", "Asha & Ravi"), false));
  it("false without a couple", () => assert.equal(titleHasCouple("Anything", null), false));
});
