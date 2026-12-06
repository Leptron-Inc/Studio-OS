import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { friendlyMoneyError } from "./errors.ts";

describe("friendlyMoneyError", () => {
  it("names the balance on an overpay", () =>
    assert.equal(friendlyMoneyError("over balance: 15000"), "Only ₹15,000 is left on this instalment."));
  it("says fully paid at zero balance", () => assert.match(friendlyMoneyError("over balance: 0"), /fully paid/));
  it("explains a schedule mismatch", () =>
    assert.equal(
      friendlyMoneyError("schedule total mismatch: expected 100000 got 90000"),
      "The schedule must total ₹1,00,000; it adds up to ₹90,000.",
    ));
  it("names the instalment that can't be removed", () =>
    assert.match(friendlyMoneyError("instalment has receipts: Advance"), /"Advance" has payment history/));
  it("hides unknown database errors", () => {
    assert.equal(friendlyMoneyError('duplicate key value violates unique constraint "x"'), "Something went wrong. Please try again.");
    assert.equal(friendlyMoneyError("boom", "Custom"), "Custom");
  });
});
