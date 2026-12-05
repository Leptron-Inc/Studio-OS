import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { callSheet } from "./whatsapp.ts";

describe("callSheet", () => {
  const link = callSheet(
    { name: "Arjun Mehta", phone: "+919820012345" },
    { name: "Sangeet", date: "2027-03-01", call_time: "16:30:00", venue: "Taj Lake Palace", city: "Udaipur" },
    { name: "Sharma Wedding", contact: "+91 98200 99999" },
    { name: "Frame Studio" },
  );
  const text = decodeURIComponent(link?.split("?text=")[1] ?? "");

  it("has date, call time, venue, a maps link and the studio contact", () => {
    assert.match(text, /1 Mar 2027/);
    assert.match(text, /call time 16:30/);
    assert.match(text, /Taj Lake Palace, Udaipur/);
    assert.match(text, /https:\/\/maps\.google\.com\/\?q=/);
    assert.match(text, /Contact: \+91 98200 99999/);
  });
  it("never carries money", () => assert.doesNotMatch(text, /₹|rate|rs\.?\s?\d|\bINR\b|price|amount/i));
  it("is null without a usable phone", () =>
    assert.equal(callSheet({ name: "X", phone: null }, { name: "E", date: null }, { name: "P" }, { name: "S" }), null));
});
