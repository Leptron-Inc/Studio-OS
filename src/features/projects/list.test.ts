import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesSearch, paginate, sortProjects, type Searchable } from "./list.ts";

const row = (p: Partial<Searchable> & { name: string }): Searchable => ({ created_at: "2026-12-01T10:00:00Z", first_event: null, cities: [], ...p });

describe("matchesSearch", () => {
  const r = row({
    name: "Asha & Rohan Wedding",
    cities: ["Udaipur"],
    client: { name: "Asha Rao", partner_name: "Rohan", phone: "+919820012345", city: "Mumbai" },
  });
  it("matches project, client, partner and cities, any case", () => {
    for (const q of ["asha", "ROHAN", "udaipur", "mumbai", "rao", "  wedding "]) assert.equal(matchesSearch(r, q), true, q);
    assert.equal(matchesSearch(r, "delhi"), false);
  });
  it("matches phone digits however they are typed", () => {
    for (const q of ["98200 12345", "+91 98200-12345", "09820012345", "12345"]) assert.equal(matchesSearch(r, q), true, q);
    assert.equal(matchesSearch(r, "123"), false); // too short to mean a phone
  });
  it("works for crew rows (no client data)", () => {
    assert.equal(matchesSearch(row({ name: "Mehta Wedding", cities: ["Jaipur"] }), "jaipur"), true);
    assert.equal(matchesSearch(row({ name: "Mehta Wedding" }), "9820"), false);
  });
});

describe("sortProjects", () => {
  const rows = [
    row({ name: "old-no-date", created_at: "2026-01-01T00:00:00Z" }),
    row({ name: "late", first_event: "2027-03-01", created_at: "2026-02-01T00:00:00Z" }),
    row({ name: "new-no-date", created_at: "2026-11-01T00:00:00Z" }),
    row({ name: "soon", first_event: "2027-01-01", created_at: "2026-03-01T00:00:00Z" }),
  ];
  it("date added: newest first", () =>
    assert.deepEqual(sortProjects(rows, "added").map((r) => r.name), ["new-no-date", "soon", "late", "old-no-date"]));
  it("first event: soonest first, undated last", () =>
    assert.deepEqual(sortProjects(rows, "first_event").map((r) => r.name), ["soon", "late", "new-no-date", "old-no-date"]));
});

describe("paginate", () => {
  it("clamps the page into range", () => {
    const xs = Array.from({ length: 30 }, (_, i) => i);
    assert.deepEqual(paginate(xs, 2, 25), { rows: [25, 26, 27, 28, 29], page: 2, total: 30 });
    assert.equal(paginate(xs, 99, 25).page, 2);
    assert.deepEqual(paginate([], 1, 25), { rows: [], page: 1, total: 0 });
  });
});
