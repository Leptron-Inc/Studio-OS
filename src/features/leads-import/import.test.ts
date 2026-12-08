import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guessMapping, mappingProblem, type Mapping } from "./fields.ts";
import { planImport } from "./plan.ts";
import { allRows, parseBudgetCell, parseDateCell, rowResult } from "./rows.ts";

const M = (o: Partial<Mapping>): Mapping => ({ name: null, partner_name: null, phone: null, email: null, city: null, wedding_date: null, budget: null, events_note: null, notes: null, follow_up_on: null, ...o });
const map = M({ name: 0, phone: 1, email: 2, city: 3, wedding_date: 4, budget: 5, notes: 6, follow_up_on: 7 });
const row = (cells: string[]) => rowResult(cells, map, 2, 8);

describe("guessMapping", () => {
  it("matches common headers, each column once", () => {
    const m = guessMapping(["Client Name", "Mobile Number", "E-mail", "Location", "Wedding Date", "Budget (₹)", "Remarks", "Follow up"]);
    assert.equal(m.name, 0); assert.equal(m.phone, 1); assert.equal(m.email, 2); assert.equal(m.city, 3);
    assert.equal(m.wedding_date, 4); assert.equal(m.notes, 6); assert.equal(m.follow_up_on, 7);
  });
  it("leaves unknown columns unmapped", () => assert.equal(guessMapping(["Foo", "Bar"]).name, null));
  it("a column feeds one field only", () => {
    const m = guessMapping(["Contact"]);
    assert.equal(m.phone, 0);
    assert.equal(Object.values(m).filter((v) => v === 0).length, 1);
  });
});

describe("mappingProblem", () => {
  it("needs a name, and a phone or an email", () => {
    assert.match(mappingProblem(M({ phone: 0 }))!, /name/);
    assert.match(mappingProblem(M({ name: 0 }))!, /phone or an email/);
    assert.equal(mappingProblem(M({ name: 0, email: 1 })), null);
  });
  it("refuses one column for two fields", () => assert.match(mappingProblem(M({ name: 0, phone: 0 }))!, /only one field/));
});

describe("dates and budgets", () => {
  it("reads the usual date shapes, day first", () => {
    for (const s of ["2027-02-14", "14/02/2027", "14-2-2027", "14.02.2027", "14 Feb 2027", "14 February 2027", " 14 Feb 2027 "]) assert.equal(parseDateCell(s), "2027-02-14", s);
    assert.equal(parseDateCell("01/02/2027"), "2027-02-01");
  });
  it("refuses impossible and out-of-range dates", () => {
    for (const s of ["2027-02-30", "31/04/2027", "1999-12-31", "2101-01-01", "tomorrow", "02/14/2027", "", "45000"]) assert.equal(parseDateCell(s), null, s);
  });
  it("reads rupee amounts", () => {
    assert.equal(parseBudgetCell("₹2,50,000"), 250000);
    assert.equal(parseBudgetCell("Rs. 250000"), 250000);
    assert.equal(parseBudgetCell("250000.60"), 250001);
    for (const s of ["12abc", "-5", "", "1e6", "99999999999999"]) assert.equal(parseBudgetCell(s), null, s);
  });
});

describe("rowResult", () => {
  it("accepts a good row and normalises it", () => {
    const r = row(["  Asha   Verma ", "98200 12345", "Asha@Example.COM", "Jaipur", "14/02/2027", "₹2,50,000", "line1\nline2", "05/01/2027"]);
    assert.equal(r.kind, "ok");
    if (r.kind === "ok") assert.deepEqual(r.value, { name: "Asha Verma", partner_name: null, phone: "+919820012345", email: "asha@example.com", city: "Jaipur", wedding_date: "2027-02-14", budget: 250000, events_note: null, notes: "line1\nline2", follow_up_on: "2027-01-05" });
  });
  it("skips blank rows quietly", () => assert.equal(row(["", " ", "", "", "", "", "", ""]).kind, "blank"));
  it("explains every problem on a row", () => {
    const r = row(["x", "123", "nope", "", "31/02/2027", "abc", "", "later"]);
    assert.equal(r.kind, "error");
    if (r.kind === "error") for (const t of ["Name", "Phone", "Email", "Wedding date", "Budget", "Follow-up date"]) assert.ok(r.errors.some((e) => e.startsWith(t)), t);
  });
  it("needs a phone or an email", () => {
    const r = row(["Asha", "", "", "", "", "", "", ""]);
    assert.equal(r.kind, "error");
    if (r.kind === "error") assert.match(r.errors.join(), /phone number or an email/);
  });
  it("an email alone is enough", () => assert.equal(row(["Asha", "", "a@b.co", "", "", "", "", ""]).kind, "ok"));
  it("catches Excel scientific-notation phone numbers", () => {
    const r = row(["Asha", "9.82E+11", "", "", "", "", "", ""]);
    assert.equal(r.kind, "error");
    if (r.kind === "error") assert.match(r.errors.join(), /Excel/);
  });
  it("keeps formula-looking text as plain text and flags it", () => {
    const r = row(["=HYPERLINK(\"http://x\")", "+919820012345", "", "@city", "", "", "-1+1", ""]);
    assert.equal(r.kind, "ok");
    if (r.kind === "ok") {
      assert.equal(r.value.name, '=HYPERLINK("http://x")');
      assert.equal(r.value.notes, "-1+1");
      assert.deepEqual([...r.flags].sort(), ["city", "name", "notes"]);
      assert.equal(r.value.phone, "+919820012345"); // a leading + on a phone is normal, not a formula flag
    }
  });
  it("strips control characters and refuses oversized text", () => {
    const ok = row(["As\u0000ha\u0007", "9820012345", "", "", "", "", "", ""]);
    assert.equal(ok.kind === "ok" && ok.value.name, "Asha");
    const long = row(["Asha", "9820012345", "", "c".repeat(81), "", "", "n".repeat(4001), ""]);
    assert.equal(long.kind, "error");
  });
  it("refuses a row with more cells than headers", () => assert.equal(rowResult(["A B", "9820012345", "", "", "", "", "", "", "extra"], map, 2, 8).kind, "error"));
});

describe("planImport", () => {
  const existing = { phones: new Set(["+919820000001"]), emails: new Set(["old@x.com"]), names: new Map([["+919820000001", "Old Phone Lead"], ["old@x.com", "Old Mail Lead"]]) };
  const rows = [
    ["Asha", "9820000002", "", "", "", "", "", ""],
    ["Asha Again", "9820000002", "", "", "", "", "", ""],
    ["Phone Dup", "9820000001", "", "", "", "", "", ""],
    ["Email Dup", "", "OLD@x.com", "", "", "", "", ""],
    ["Broken", "123", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    ["=Cmd", "9820000003", "", "", "", "", "", ""],
  ];
  const plan = planImport(allRows(rows, map, 8), existing);
  it("imports new rows, skips duplicates of the file and of existing enquiries", () => {
    assert.deepEqual(plan.toImport.map((r) => r.value.name), ["Asha", "=Cmd"]);
    assert.deepEqual(plan.duplicates.map((d) => [d.row, d.reason]), [
      [3, "Same phone or email as row 2 in this file"],
      [4, "Already in your enquiries: Old Phone Lead"],
      [5, "Already in your enquiries: Old Mail Lead"],
    ]);
  });
  it("reports bad rows with their spreadsheet row number, counts blanks, lists flagged cells", () => {
    assert.deepEqual(plan.errors.map((e) => [e.row, e.name]), [[6, "Broken"]]);
    assert.equal(plan.blank, 1);
    assert.deepEqual(plan.flagged.map((f) => [f.row, f.fields]), [[8, ["name"]]]);
  });
});
