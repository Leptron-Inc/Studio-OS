import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { crewCompleteness, firstEventDate, nextEvent, nextPayment, paymentState, sortEvents, type PaymentLite } from "./status.ts";

const pay = (p: Partial<PaymentLite>): PaymentLite => ({ name: "Advance", amount: 100, paid_amount: 0, status: "due", due_date: null, ...p });
const TODAY = "2026-12-05";

describe("paymentState", () => {
  it("is null without a schedule", () => assert.equal(paymentState([], TODAY), null));
  it("is paid when every row is paid or waived", () =>
    assert.equal(paymentState([pay({ status: "paid", paid_amount: 100 }), pay({ status: "waived" })], TODAY), "paid"));
  it("is overdue only when an unpaid row is due before today (IST)", () => {
    assert.equal(paymentState([pay({ due_date: "2026-12-04" })], TODAY), "overdue");
    assert.equal(paymentState([pay({ due_date: TODAY })], TODAY), "due"); // due today is not overdue
    assert.equal(paymentState([pay({ status: "partially_paid", paid_amount: 50, due_date: "2026-11-01" })], TODAY), "overdue");
    assert.equal(paymentState([pay({ status: "paid", due_date: "2026-11-01" }), pay({ due_date: null })], TODAY), "due");
  });
});

describe("nextPayment", () => {
  it("picks the earliest open instalment and what is still owed", () => {
    const next = nextPayment(
      [
        pay({ name: "Delivery", amount: 10, due_date: "2027-05-01" }),
        pay({ name: "Advance", amount: 500, paid_amount: 200, status: "partially_paid", due_date: "2026-12-01" }),
        pay({ name: "Undated", due_date: null }),
      ],
      TODAY,
    );
    assert.deepEqual(next, { name: "Advance", owed: 300, due_date: "2026-12-01", overdue: true });
  });
  it("is null when everything is paid", () => assert.equal(nextPayment([pay({ status: "paid" })], TODAY), null));
});

describe("crew and events", () => {
  it("counts assigned slots", () =>
    assert.deepEqual(crewCompleteness([{ team_member_id: "a" }, { team_member_id: null }, { team_member_id: "b" }]), { assigned: 2, total: 3 }));
  it("finds the first event date, ignoring undated events", () =>
    assert.equal(firstEventDate([{ id: "1", name: "W", date: null }, { id: "2", name: "H", date: "2027-01-10" }, { id: "3", name: "S", date: "2027-01-09" }]), "2027-01-09"));
  it("next event includes today and skips past and undated ones", () => {
    const evs = [
      { id: "past", name: "P", date: "2026-12-04" },
      { id: "today-late", name: "T2", date: TODAY, start_time: "18:00" },
      { id: "today-early", name: "T1", date: TODAY, start_time: "09:00" },
      { id: "none", name: "N", date: null },
    ];
    assert.equal(nextEvent(evs, TODAY)?.id, "today-early");
    assert.equal(nextEvent([{ id: "past", name: "P", date: "2026-01-01" }], TODAY), null);
  });
  it("sorts events by date and time, undated last in saved order", () => {
    const s = sortEvents([
      { id: "u2", name: "", date: null, sort_order: 2 },
      { id: "b", name: "", date: "2027-01-11", sort_order: 0 },
      { id: "u1", name: "", date: null, sort_order: 1 },
      { id: "a2", name: "", date: "2027-01-10", start_time: "18:00", sort_order: 3 },
      { id: "a1", name: "", date: "2027-01-10", start_time: "10:00", sort_order: 4 },
    ]);
    assert.deepEqual(s.map((e) => e.id), ["a1", "a2", "b", "u1", "u2"]);
  });
});
