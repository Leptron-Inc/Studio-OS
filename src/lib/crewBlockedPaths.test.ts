import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isCrewBlockedPath } from "./crewBlockedPaths.ts";

describe("isCrewBlockedPath", () => {
  it("blocks finances, enquiries, quotes, team, settings, new project and the calendar export, with everything below them", () => {
    for (const p of [
      "/app/finances", "/app/finances/", "/app/finances/export",
      "/app/enquiries", "/app/enquiries/", "/app/enquiries/abc", "/app/enquiries/import", "/app/enquiries/import/", "/app/enquiries/import/upload",
      "/app/quotes", "/app/quotes/abc", "/app/quotes/abc/pdf",
      "/app/team", "/app/team/",
      "/app/settings", "/app/settings/studio", "/app/settings/services", "/app/settings/packages", "/app/settings/packages/abc", "/app/settings/payments", "/app/settings/deliverables", "/app/settings/team",
      "/app/projects/new", "/app/projects/new/",
      "/app/calendar/export", "/app/calendar/export/",
      "/app/projects/abc-123/payments", "/app/projects/abc/expenses/", "/app/projects/abc/payments/x", "/app/projects/abc/notes", "/app/projects/abc/notes/",
    ]) assert.ok(isCrewBlockedPath(p), p);
  });
  it("blocks the same paths written with escapes, repeated slashes, dots and backslashes", () => {
    for (const p of [
      "/app/%65nquiries", "/app/enquiries%2Fimport", "/app//enquiries", "/app///settings//studio", "/app/./team", "/app/calendar/../team",
      "/app/projects/./new", "/app/%71uotes/abc/pdf", "/app/enquiries/../finances", "/app\\team", "/app/enquiries/%2e%2e/team", "/app/%zz",
    ]) assert.ok(isCrewBlockedPath(p), p);
  });
  it("leaves every page crew use alone", () => {
    for (const p of [
      "/app", "/app/", "/app/projects", "/app/projects/abc", "/app/projects/abc/crew", "/app/projects/abc/events", "/app/projects/abc/deliverables", "/app/projects/abc/footage", "/app/projects/abc/requests",
      "/app/calendar", "/app/post-production", "/app/requests", "/app/not-found-for-crew",
      "/app/finances-old", "/app/enquiries-old", "/app/team-up", "/app/teams", "/app/quotes2", "/app/settingsx", "/app/projects/newer", "/app/calendar/exports", "/app/enquiries/../calendar",
      "/q/abc", "/p/abc/payments", "/login",
    ]) assert.ok(!isCrewBlockedPath(p), p);
  });
});
