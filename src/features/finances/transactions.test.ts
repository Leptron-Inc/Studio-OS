import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compareTx, mergeTxPage, netOf, type Tx } from "./transactions.ts";

const tx = (id: string, date: string, type: Tx["type"] = "received", amount = 100, sortKey = date): Tx => ({
  id, type, date, sortKey, amount, project_id: null, project_name: null, description: "", method: null, reference: null,
});

describe("transactions merge", () => {
  it("sorts newest first and breaks ties stably", () => {
    const rows = [tx("a", "2026-12-01"), tx("c", "2026-12-03"), tx("b", "2026-12-03", "expense", 5, "2026-12-03T10")];
    const sorted = rows.sort(compareTx).map((r) => r.id);
    assert.deepEqual(sorted, ["b", "c", "a"]);
  });
  it("a page of the merge equals the page of the full list", () => {
    const rec = [tx("r1", "2026-12-05"), tx("r2", "2026-12-02"), tx("r3", "2026-11-20")];
    const exp = [tx("e1", "2026-12-04", "expense"), tx("e2", "2026-11-25", "expense")];
    const pay = [tx("p1", "2026-12-03", "payout")];
    const full = [...rec, ...exp, ...pay].sort(compareTx).map((r) => r.id);
    assert.deepEqual(mergeTxPage([rec, exp, pay], 1, 3).map((r) => r.id), full.slice(0, 3));
    assert.deepEqual(mergeTxPage([rec, exp, pay], 2, 3).map((r) => r.id), full.slice(3, 6));
    assert.deepEqual(mergeTxPage([rec, exp, pay], 3, 3), []);
  });
  it("net is in minus out", () => {
    assert.equal(netOf([tx("a", "2026-12-01", "received", 1000), tx("b", "2026-12-01", "expense", 300), tx("c", "2026-12-01", "payout", 200)]), 500);
    assert.equal(netOf([]), 0);
  });
});
