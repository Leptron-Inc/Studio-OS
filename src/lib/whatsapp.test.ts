import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_PHONE, waDigits } from "./phone.ts";
import { leadIntro, paymentReminder, portalHelloToStudio, portalPaymentToStudio, waLink } from "./whatsapp.ts";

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

describe("portal messages to the studio", () => {
  const studio = { name: "Lens Studio", whatsapp: "+919820012345" };
  it("payment screenshot names the instalment and amount, never says paid", () => {
    const t = text(portalPaymentToStudio(studio, { project: "Lata & Nikhil", client_name: "Lata", instalment: "Middle", amount: 20000 }, true));
    assert.match(t, /screenshot of the Middle payment of ₹20,000 for "Lata & Nikhil"/);
    assert.match(t, /this is Lata/);
  });
  it("asks how to pay when the studio has no UPI ID", () => {
    assert.match(text(portalPaymentToStudio(studio, { project: "P", instalment: "Advance", amount: 500 }, false)), /How can we pay the Advance of ₹500/);
  });
  it("hello and a missing studio number", () => {
    assert.match(text(portalHelloToStudio(studio, { project: "P" })), /A question about "P"/);
    assert.equal(portalHelloToStudio({ name: "S", whatsapp: null as unknown as string }, { project: "P" }), null);
  });
});

describe("demo contacts", () => {
  it("never get a WhatsApp link", () => {
    assert.equal(waDigits(DEMO_PHONE), null);
    assert.equal(waLink(DEMO_PHONE, "hi"), null);
    assert.equal(leadIntro({ name: "Aarav", phone: DEMO_PHONE }, { name: "Studio" }), null);
    assert.equal(paymentReminder({ name: "Aarav", phone: DEMO_PHONE }, { name: "Advance", balance: 1, due_date: null }, null, null), null);
  });
  it("leave real numbers alone", () => assert.equal(waDigits("+919820012345"), "919820012345"));
});
