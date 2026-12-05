import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyPackage, emptyEvent } from "./fromPackage.ts";
import { computeQuoteTotals } from "./totals.ts";
import { flattenLines, savePayload, totalsInput } from "./lines.ts";

const CANDID = "00000000-0000-4000-8000-000000000001";
const CINE = "00000000-0000-4000-8000-000000000002";
const GONE = "00000000-0000-4000-8000-000000000009";
const LED = "00000000-0000-4000-8000-000000000003";
const PHOTOS = "00000000-0000-4000-8000-000000000004";

const catalog = {
  roles: [
    { id: CANDID, name: "Candid Photographer", full_day_rate: 25000, half_day_rate: 15000 },
    { id: CINE, name: "Cinematographer", full_day_rate: 30000, half_day_rate: 18000 },
  ],
  services: [{ id: LED, name: "LED Screen", input_type: "checkbox", price: 20000 }],
  deliverables: [{ id: PHOTOS, name: "Edited Photos", default_spec: "500 photos", price: 0 }],
};

const pkg = {
  price: null,
  items: {
    events: [
      { name: "Haldi", crew: [{ crew_role_id: CANDID, qty: 1, day: "half" as const }] },
      {
        name: "Wedding",
        crew: [
          { crew_role_id: CANDID, qty: 2, day: "full" as const },
          { crew_role_id: CINE, qty: 1, day: "full" as const },
          { crew_role_id: GONE, qty: 1, day: "full" as const },
        ],
      },
    ],
    services: [{ service_id: LED, qty: 1 }],
    deliverables: [{ deliverable_type_id: PHOTOS, spec: "" }],
  },
};

function keys() {
  let n = 0;
  return () => `k${++n}`;
}

describe("applyPackage", () => {
  it("prices crew from full/half day rates and skips deleted catalog items", () => {
    const r = applyPackage([], pkg, catalog, keys());
    assert.deepEqual(r.events.map((e) => e.name), ["Haldi", "Wedding"]);
    assert.deepEqual(r.events[0].crew, [{ role_id: CANDID, description: "Candid Photographer", qty: 1, day: "half", unit_price: 15000 }]);
    assert.deepEqual(r.events[1].crew.map((c) => `${c.description}x${c.qty}@${c.unit_price}`), [
      "Candid Photographerx2@25000",
      "Cinematographerx1@30000",
    ]);
    assert.deepEqual(r.services, [{ service_id: LED, description: "LED Screen", qty: 1, unit_price: 20000 }]);
    assert.equal(r.deliverables[0].spec, "500 photos", "falls back to the default spec");
    assert.equal(r.total_override, null);
  });

  it("keeps date, venue and key of an existing event with the same name", () => {
    const wedding = { ...emptyEvent("wedding ", "lead-wedding"), date: "2027-01-12", city: "Jaipur" };
    const r = applyPackage([wedding], pkg, catalog, keys());
    const w = r.events[1];
    assert.equal(w.key, "lead-wedding");
    assert.equal(w.date, "2027-01-12");
    assert.equal(w.city, "Jaipur");
    assert.equal(w.name, "Wedding");
    assert.notEqual(r.events[0].key, "lead-wedding");
  });

  it("uses a fixed package price as the override; 0 or null means calculated", () => {
    assert.equal(applyPackage([], { ...pkg, price: 250000 }, catalog, keys()).total_override, 250000);
    assert.equal(applyPackage([], { ...pkg, price: 0 }, catalog, keys()).total_override, null);
  });

  it("feeds straight into the totals and the save payload", () => {
    const r = applyPackage([], pkg, catalog, keys());
    const values = { title: "T", valid_until: "2027-01-01", notes: "", terms: "", discount: 0, tax_percent: 18, ...r };
    const t = computeQuoteTotals(totalsInput(values));
    assert.ok(t.ok);
    // 15,000 + 50,000 + 30,000 + 20,000 + 0 = 1,15,000 ; +18% = 1,35,700
    assert.equal(t.totals.subtotal, 115000);
    assert.equal(t.totals.total, 135700);

    const lines = flattenLines(values);
    assert.deepEqual(lines.map((l) => l.kind), ["crew", "crew", "crew", "service", "deliverable"]);
    const p = savePayload(values, t.totals);
    assert.deepEqual(p.p_lines.map((l) => l.amount), [15000, 50000, 30000, 20000, 0]);
    assert.equal(p.p_lines[0].event_key, p.p_events[0].key);
    assert.equal(p.p_events[0].date, null, "blank date is sent as null");
    assert.equal(p.p_quote.total, 135700);
  });
});
