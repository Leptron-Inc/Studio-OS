import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarHref, parseCalendarParams } from "./schemas.ts";

const TODAY = "2026-12-06";
describe("parseCalendarParams", () => {
  it("defaults to the month of today", () =>
    assert.deepEqual(parseCalendarParams({}, TODAY), { view: "month", date: TODAY, member: undefined, archived: false }));
  it("keeps good values", () => {
    const m = "11111111-1111-4111-8111-111111111111";
    assert.deepEqual(parseCalendarParams({ view: "week", date: "2027-01-05", member: m, archived: "1" }, TODAY), { view: "week", date: "2027-01-05", member: m, archived: true });
  });
  it("drops junk instead of failing", () =>
    assert.deepEqual(parseCalendarParams({ view: "year", date: "x", member: "not-a-uuid", archived: "yes" }, TODAY), { view: "month", date: TODAY, member: undefined, archived: false }));
});
describe("calendarHref", () => {
  it("leaves defaults out", () => assert.equal(calendarHref({ view: "month", date: TODAY }, TODAY), "/app/calendar"));
  it("carries view, date, filter", () =>
    assert.equal(calendarHref({ view: "week", date: "2027-01-05", archived: true }, TODAY), "/app/calendar?view=week&date=2027-01-05&archived=1"));
});
