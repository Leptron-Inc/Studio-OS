import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paymentReminder } from "./whatsapp.ts";

const text = (href: string | null) => decodeURIComponent(href?.split("?text=")[1] ?? "");

describe("paymentReminder", () => {
  const client = { name: "Riya Sharma", phone: "+919820012345" };
  it("quotes the unpaid balance, not the instalment amount", () => {
    const t = text(paymentReminder(client, { name: "Advance", balance: 15000, due_date: "2026-12-30" }, "upi://pay?pa=a@b", null));
    assert.match(t, /Advance: ₹15,000 pending, due on 30 Dec 2026/);
    assert.match(t, /Pay by UPI: upi:\/\/pay\?pa=a@b/);
  });
  it("leaves out the UPI and portal lines when there are none", () => {
    const t = text(paymentReminder(client, { name: "Balance", balance: 500, due_date: null }, null, null));
    assert.doesNotMatch(t, /UPI|portal|All payments/);
    assert.match(t, /Balance: ₹500 pending\./);
  });
  it("is null without a usable phone", () =>
    assert.equal(paymentReminder({ name: "X", phone: null }, { name: "A", balance: 1, due_date: null }, null, null), null));
});
