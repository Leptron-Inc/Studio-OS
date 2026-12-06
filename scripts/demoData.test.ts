import assert from "node:assert/strict";
import test from "node:test";
import { LEADS, MEMBERS, PROJECTS, ROLE_RATES, slotRate, splitInstalments } from "./demoData.ts";

test("instalments are whole rupees and add up to the price", () => {
  for (const p of PROJECTS) {
    const parts = splitInstalments(p.price);
    assert.equal(parts.reduce((a, b) => a + b, 0), p.price, p.key);
    assert.ok(parts.every((x) => Number.isInteger(x) && x > 0), p.key);
  }
});

test("every slot uses a known role and a known member", () => {
  const names = new Set(MEMBERS.map((m) => m.name));
  for (const p of PROJECTS) for (const e of p.events) for (const s of e.slots) {
    assert.ok(s.role in ROLE_RATES, `${p.key} ${e.name} ${s.role}`);
    if (s.member) assert.ok(names.has(s.member), `${p.key} ${e.name} ${s.member}`);
    assert.ok(slotRate(s.role, s.day) > 0);
  }
});

test("crew double-bookings are exactly the two intended ones (live projects only)", () => {
  const seen = new Map<string, Set<string>>(); // "member|offset" -> projects
  for (const p of PROJECTS) {
    if (p.status === "cancelled") continue; // the clash view ignores cancelled projects
    for (const e of p.events) for (const s of e.slots) {
      if (!s.member) continue;
      const k = `${s.member}|${e.off}`;
      seen.set(k, (seen.get(k) ?? new Set()).add(p.key));
    }
  }
  const clashes = [...seen].filter(([, ps]) => ps.size > 1).map(([k]) => Number(k.split("|")[1]));
  assert.deepEqual([...new Set(clashes)].sort((a, b) => a - b), [2, 60]);
});

test("same-project events on one day never overlap in time", () => {
  for (const p of PROJECTS) for (const a of p.events) for (const b of p.events) {
    if (a === b || a.off !== b.off) continue;
    assert.ok(a.end <= b.start || b.end <= a.start, `${p.key} ${a.name}/${b.name}`);
  }
});

test("the cancelled and archived projects exist, and events cover the heatmap and the next 6 months", () => {
  assert.ok(PROJECTS.some((p) => p.status === "cancelled"));
  assert.ok(PROJECTS.some((p) => p.status === "archived"));
  const offs = PROJECTS.filter((p) => p.status !== "cancelled").flatMap((p) => p.events.map((e) => e.off));
  assert.ok(offs.filter((o) => o >= -84 && o <= 0).length >= 12, "events in the last 12 weeks");
  assert.ok(Math.max(...offs) >= 150 && Math.max(...offs) <= 180, "events reach ~6 months ahead");
});

test("all contact details are obviously fake", () => {
  for (const x of [...LEADS, ...MEMBERS]) assert.match(x.phone, /^\+1202555\d{4}$/, x.name);
  for (const l of LEADS) assert.match(l.email, /@example\.com$/, l.name);
});

test("leads cover every stage; won leads and accepted quotes line up", () => {
  assert.ok(LEADS.length >= 15);
  for (const st of ["new", "contacted", "quoted", "won", "lost"]) assert.ok(LEADS.some((l) => l.status === st), st);
  const won = LEADS.filter((l) => l.status === "won").map((l) => l.project).sort();
  const withQuote = PROJECTS.filter((p) => p.quote).map((p) => p.key).sort();
  assert.deepEqual(won, withQuote);
  for (const l of LEADS.filter((x) => x.status === "lost")) assert.ok(l.lostReason);
});
