import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { byProjectCsv, companyCsv, transactionsCsv } from "./csv.ts";
import type { Tx } from "./transactions.ts";

const lines = (csv: string) => csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");

describe("finance CSV", () => {
  it("by project: header, numbers as plain digits, quoting", () => {
    const l = lines(byProjectCsv([{ project: 'Lata, "Nik" Wedding', client: "Lata", contract: 108000, received: 50000, balance_due: 58000, overdue: 0, expenses: 1200, payouts: 3000, profit: 45800 }]));
    assert.equal(l[0], "Project,Client,Contract,Received,Balance due,Overdue,Expenses,Crew payouts,Profit");
    assert.equal(l[1], '"Lata, ""Nik"" Wedding",Lata,108000,50000,58000,0,1200,3000,45800');
  });
  it("formula guard on every text cell", () => {
    const l = lines(companyCsv([{ date: "2026-12-01", category: "rent", description: '=HYPERLINK("http://x")', amount: 500 }]));
    assert.ok(l[1]!.includes("\"'=HYPERLINK"));
    const t = lines(byProjectCsv([{ project: "+cmd", client: "@evil", contract: 1, received: 0, balance_due: 1, overdue: 0, expenses: 0, payouts: 0, profit: 0 }]));
    assert.ok(t[1]!.startsWith("'+cmd,'@evil,"));
  });
  it("transactions: money in and out in separate columns, company rows labelled", () => {
    const base: Tx = { id: "1", type: "received", date: "2026-12-01", sortKey: "x", amount: 25000, project_id: "p", project_name: "Wedding", description: "Advance", method: "upi", reference: "UTR1", };
    const l = lines(transactionsCsv([base, { ...base, id: "2", type: "expense", amount: 300, project_id: null, project_name: null, description: "Cab", method: null, reference: null }]));
    assert.equal(l[0], "Date,Type,Project,Description,Method,Reference,In,Out");
    assert.equal(l[1], "2026-12-01,Received,Wedding,Advance,upi,UTR1,25000,");
    assert.equal(l[2], "2026-12-01,Expense,Company,Cab,,,,300");
  });
  it("never has a phone or email column", () => {
    for (const csv of [byProjectCsv([]), companyCsv([]), transactionsCsv([])]) assert.ok(!/phone|email|whatsapp/i.test(csv));
  });
  it("starts with a BOM and uses CRLF", () => {
    const csv = companyCsv([]);
    assert.ok(csv.startsWith("\uFEFF") && csv.endsWith("\r\n"));
  });
});
