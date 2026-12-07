import { createServerClient } from "@supabase/ssr";
import { expect, test, type Page } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { addDays, todayIST } from "../scripts/dates";
import { loadTestEnv, readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 10: post-production table, footage log, client requests, and the crew view.
 * Local Supabase only. Everything is seeded with the service-role client and removed afterwards.
 */
const admin = localAdmin();
const run = Date.now().toString(36);
const today = todayIST();

let studioId = "";
let projectId = "";
let clientId = "";
let eventId = "";
let ownSlotId = "";
let crewUserId = "";
let crewMemberId = "";
let crewEmail = "";
const crewPassword = `pp-${run}-pw`;
const ids: Record<string, string> = {};

function must<T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
  return r.data as NonNullable<T>;
}

test.beforeAll(async () => {
  ({ studioId } = readTestStudio());
  clientId = must("client", await admin.from("clients").insert({ studio_id: studioId, name: "PP Client" }).select("id").single()).id;
  projectId = must("project", await admin.from("projects").insert({ studio_id: studioId, client_id: clientId, name: `PP Wedding ${run}`, type: "wedding" }).select("id").single()).id;
  eventId = must("event", await admin.from("events").insert({ studio_id: studioId, project_id: projectId, name: "PP Haldi", date: addDays(today, -1) }).select("id").single()).id;

  // a crew login linked to a roster row
  crewEmail = `pp-crew-${run}@example.test`;
  const u = await admin.auth.admin.createUser({ email: crewEmail, password: crewPassword, email_confirm: true, user_metadata: { full_name: "PP Crew" } });
  if (u.error || !u.data.user) throw new Error(`crew user: ${u.error?.message}`);
  crewUserId = u.data.user.id;
  must("member row", await admin.from("studio_members").insert({ studio_id: studioId, user_id: crewUserId, role: "crew" }).select("id").single());
  crewMemberId = must("team member", await admin.from("team_members").insert({ studio_id: studioId, name: `PP Crew ${run}`, member_type: "in_house", user_id: crewUserId }).select("id").single()).id;

  // two slots: one is the crew's, the other belongs to nobody (the trigger creates their footage rows)
  ownSlotId = must("slot", await admin.from("event_crew").insert({ studio_id: studioId, event_id: eventId, slot_label: "PP Own Slot", team_member_id: crewMemberId }).select("id").single()).id;
  await admin.from("event_crew").insert({ studio_id: studioId, event_id: eventId, slot_label: "PP Other Slot" });

  const dels = [
    { key: "photos", name: "PP Photos", due: addDays(today, -1), status: "not_started" as const },
    { key: "film", name: "PP Film", due: today, status: "in_progress" as const },
    { key: "album", name: "PP Album", due: addDays(today, 5), status: "not_started" as const },
    { key: "mine", name: "PP Crew Mine", due: addDays(today, 3), status: "not_started" as const, to: crewMemberId },
  ];
  for (const d of dels) {
    ids[d.key] = must("deliverable", await admin.from("deliverables").insert({ studio_id: studioId, project_id: projectId, name: d.name, due_date: d.due, status: d.status, assigned_to: d.to ?? null }).select("id").single()).id;
  }
  ids.reqMine = must("request", await admin.from("client_requests").insert({ studio_id: studioId, project_id: projectId, category: "photos", description: "PP request for crew", assigned_to: crewMemberId, source: "portal" }).select("id").single()).id;
  ids.reqOther = must("request", await admin.from("client_requests").insert({ studio_id: studioId, project_id: projectId, category: "album", description: "PP request not for crew", source: "portal" }).select("id").single()).id;
});

test.afterAll(async () => {
  if (projectId) await admin.from("projects").delete().eq("id", projectId); // events, slots, footage, deliverables, requests cascade
  if (clientId) await admin.from("clients").delete().eq("id", clientId);
  if (crewMemberId) await admin.from("team_members").delete().eq("id", crewMemberId);
  if (crewUserId) await admin.auth.admin.deleteUser(crewUserId);
});

const row = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text }).first();

test("owner: overdue pill, inline status, gallery link, visibility, bulk change", async ({ page }) => {
  await page.goto(`/app/post-production?q=PP&project=${projectId}`);
  const photos = row(page, "PP Photos");
  await expect(photos.getByText("Overdue")).toBeVisible();
  await expect(row(page, "PP Film").getByText("Overdue")).toHaveCount(0); // due today is not overdue

  // inline status: Not started -> Ready (PRD wording for done); completed_at is stamped
  await photos.getByRole("combobox").filter({ hasText: "Not started" }).click();
  await page.getByRole("option", { name: "Ready" }).click();
  await expect.poll(async () => (await admin.from("deliverables").select("status, completed_at").eq("id", ids.photos).single()).data?.status).toBe("done");
  const done = (await admin.from("deliverables").select("completed_at").eq("id", ids.photos).single()).data;
  expect(done?.completed_at).not.toBeNull();
  await expect(photos.getByText("Overdue")).toHaveCount(0); // done is never overdue

  // gallery link: javascript: is refused, https opens in a new tab safely
  const film = row(page, "PP Film");
  await film.getByRole("button", { name: /Add gallery link/ }).click();
  await page.getByRole("textbox", { name: "Gallery link" }).fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert")).toContainText("http");
  await page.getByRole("textbox", { name: "Gallery link" }).fill("https://example.com/pp-gallery");
  await page.getByRole("button", { name: "Save" }).click();
  const open = row(page, "PP Film").getByRole("link", { name: /Open gallery/ });
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toHaveAttribute("rel", /noopener/);
  await expect(open).toHaveAttribute("rel", /noreferrer/);
  expect((await admin.from("deliverables").select("gallery_url").eq("id", ids.film).single()).data?.gallery_url).toBe("https://example.com/pp-gallery");

  // visible to client
  await row(page, "PP Album").getByRole("switch").click();
  await expect.poll(async () => (await admin.from("deliverables").select("visible_to_client").eq("id", ids.album).single()).data?.visible_to_client).toBe(false);

  // bulk: select two, confirm shows the count and the action, both change
  await row(page, "PP Film").getByRole("checkbox").check();
  await row(page, "PP Album").getByRole("checkbox").check();
  const bar = page.getByRole("region", { name: "Bulk actions" });
  await expect(bar).toContainText("2 selected");
  await bar.getByRole("combobox").first().click();
  await page.getByRole("option", { name: "Review" }).click();
  await bar.getByRole("button", { name: "Apply" }).first().click();
  await expect(page.getByRole("alertdialog")).toContainText('Change 2 deliverables to "Review"?');
  await page.getByRole("alertdialog").getByRole("button", { name: "Apply" }).click();
  await expect.poll(async () => (await admin.from("deliverables").select("status").in("id", [ids.film, ids.album])).data?.map((d) => d.status).join()).toBe("review,review");
});

test("owner: footage log shows progress and saves storage + recorded", async ({ page }) => {
  await page.goto(`/app/projects/${projectId}/footage`);
  await expect(page.getByText("0/2 recorded").first()).toBeVisible();
  const slot = page.getByRole("listitem").filter({ hasText: "PP Own Slot" });
  await slot.getByLabel(/Storage location/).fill("SSD 7");
  await slot.getByLabel(/Storage location/).blur();
  await slot.getByRole("checkbox", { name: "Recorded" }).check();
  await expect(page.getByText("1/2 recorded").first()).toBeVisible();
  const log = (await admin.from("footage_logs").select("storage_location, recorded").eq("event_crew_id", ownSlotId).single()).data;
  expect(log).toEqual({ storage_location: "SSD 7", recorded: true });
});

test("owner: log a request, badge counts it, mark done moves it to Done", async ({ page }) => {
  test.skip(test.info().project.name.startsWith("mobile"), "the sidebar badge is in the drawer on phones");
  await page.goto("/app/requests");
  const badge = page.locator('a[href="/app/requests"] [aria-label$="pending"]');
  const count = async () => Number(((await badge.getAttribute("aria-label")) ?? "0 pending").split(" ")[0]);
  const before = await count();

  await page.getByRole("button", { name: "Log a request" }).first().click();
  await page.getByLabel(/Project/).click();
  await page.getByRole("option", { name: new RegExp(`PP Wedding ${run}`) }).click();
  await page.getByLabel(/What did they ask for/).fill("PP logged by hand");
  await page.getByRole("dialog").getByRole("button", { name: "Log request" }).click();
  const created = page.getByTestId("request-row").filter({ hasText: "PP logged by hand" });
  await expect(created).toBeVisible();
  await expect(created.getByText("Studio")).toBeVisible(); // source stays "studio"
  await expect.poll(count).toBe(before + 1);

  await created.getByRole("button", { name: "Mark done" }).click();
  await expect.poll(count).toBe(before);
  await page.getByRole("link", { name: /^Done \(/ }).click();
  await expect(page.getByTestId("request-row").filter({ hasText: "PP logged by hand" })).toBeVisible();
});

test("crew: only their own rows, status and footage editable, no studio controls, no money", async ({ browser }) => {
  const env = loadTestEnv();
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) },
  });
  const { error } = await ssr.auth.signInWithPassword({ email: crewEmail, password: crewPassword });
  if (error) throw new Error(error.message);
  const ctx = await browser.newContext({
    storageState: { cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
  });
  const page = await ctx.newPage();
  await admin.from("footage_logs").update({ recorded: false }).eq("event_crew_id", ownSlotId); // the owner test ticked it

  await page.goto("/app/post-production");
  await expect(page.getByText("PP Crew Mine")).toBeVisible();
  for (const hidden of ["PP Photos", "PP Film", "PP Album"]) await expect(page.getByText(hidden)).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0); // no visible-to-client toggle
  await expect(page.getByRole("button", { name: /gallery/i })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /Select/ })).toHaveCount(0); // no bulk selection
  expect(await page.locator("body").innerText()).not.toContain("₹");

  // their own status is editable
  await page.getByRole("combobox").filter({ hasText: "Not started" }).first().click();
  await page.getByRole("option", { name: "Editing" }).click();
  await expect.poll(async () => (await admin.from("deliverables").select("status").eq("id", ids.mine).single()).data?.status).toBe("in_progress");

  // footage: only their slot (the event was yesterday)
  await expect(page.getByLabel("Storage location for PP Own Slot")).toBeVisible();
  await expect(page.getByText("PP Other Slot")).toHaveCount(0);
  await page.getByRole("listitem").filter({ hasText: "PP Own Slot" }).getByRole("checkbox", { name: "Recorded" }).check();
  await expect.poll(async () => (await admin.from("footage_logs").select("recorded").eq("event_crew_id", ownSlotId).single()).data?.recorded).toBe(true);

  // requests: only the one assigned to them; can mark it done; cannot log new ones
  await page.goto("/app/requests");
  await expect(page.getByText("PP request for crew")).toBeVisible();
  await expect(page.getByText("PP request not for crew")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Log a request" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect.poll(async () => (await admin.from("client_requests").select("status").eq("id", ids.reqMine).single()).data?.status).toBe("done");

  // money pages stay closed
  await page.goto("/app/finances");
  await expect(page.getByText(/Page not found|could not be found/)).toBeVisible();
  expect(await page.locator("body").innerText()).not.toContain("₹");
  await ctx.close();
});
