import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { upiLink } from "./upi.ts";

const payee = { upi_id: "leptron@okhdfcbank", upi_payee_name: "Leptron Shutters" };

describe("upiLink", () => {
  it("builds the CLAUDE.md format with encoded params and a 2-decimal amount", () => {
    assert.equal(
      upiLink(payee, 50000, "Advance: Asha & Rohan Wedding"),
      "upi://pay?pa=leptron%40okhdfcbank&pn=Leptron%20Shutters&am=50000.00&cu=INR&tn=Advance%3A%20Asha%20%26%20Rohan%20Wedding",
    );
  });

  it("is null without a valid UPI ID or payee name", () => {
    assert.equal(upiLink({ upi_id: null, upi_payee_name: "X" }, 100, "n"), null);
    assert.equal(upiLink({ upi_id: "not-an-id", upi_payee_name: "X" }, 100, "n"), null);
    assert.equal(upiLink({ upi_id: "a@okicici", upi_payee_name: "  " }, 100, "n"), null);
    assert.equal(upiLink({ upi_id: "a@okicici", upi_payee_name: null }, 100, "n"), null);
  });

  it("is null for amounts that can't be paid", () => {
    assert.equal(upiLink(payee, 0, "n"), null);
    assert.equal(upiLink(payee, -5, "n"), null);
    assert.equal(upiLink(payee, 100.5, "n"), null);
  });

  it("trims and shortens the note, and leaves it out when empty", () => {
    const long = upiLink(payee, 1, `  Advance   ${"x".repeat(100)} `) ?? "";
    assert.equal(decodeURIComponent(long.split("tn=")[1]).length, 60);
    assert.ok(!(upiLink(payee, 1, "  ") ?? "").includes("tn="));
  });

  it("can't be broken out of with & or = in names", () => {
    const url = upiLink({ upi_id: "a.b@okaxis", upi_payee_name: "A&B=C" }, 1, "x&am=1") ?? "";
    const params = new URLSearchParams(url.split("?")[1]);
    assert.equal(params.get("pn"), "A&B=C");
    assert.equal(params.get("am"), "1.00");
    assert.equal(params.get("tn"), "x&am=1");
  });
});
