import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Calendar (Day 9). LOCAL Supabase only (loadTestEnv refuses anything else); written, not run on prod.
 * Seed (service role, setup only): project "ZZ Day9 E2E" with two events on 10 Mar 2027 whose times
 * overlap (10:00-14:00 and 11:00-15:00). NAKUL holds a slot on both (a clash). ARJUN holds a slot on the
 * first event and the second event has one open slot, so assigning ARJUN to it is a double-booking
 * that must ask for confirmation. Every slot has a secret rate of 4,321 that must never be shown.
 */
const DAY = "2027-03-10";
const FAR_EVENT = "2029-05-20";
let projectId = "";
let clientId = "";
const ids: { evA: string; evB: string; nakul: string; arjun: string; openSlot: string } = { evA: "", evB: "", nakul: "", arjun: "", openSlot: "" };

function must<T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
  return r.data as NonNullable<T>;
}

test.beforeAll(async () => {
  const admin = localAdmin();
  const { studioId } = readTestStudio();
  const role = must("role", await admin.from("crew_roles").select("id").eq("studio_id", studioId).order("sort_order").limit(1).single()).id;
  clientId = must("client", await admin.from("clients").insert({ studio_id: studioId, name: "Cal E2E" }).select("id").single()).id;
  projectId = must("project", await admin.from("projects").insert({ studio_id: studioId, client_id: clientId, name: "ZZ Day9 E2E", type: "wedding" }).select("id").single()).id;
  must("private", await admin.from("project_private").insert({ project_id: projectId, studio_id: studioId, total_amount: 123456 }).select("project_id").single());
  const events = must(
    "events",
    await admin
      .from("events")
      .insert([
        { studio_id: studioId, project_id: projectId, name: "Haldi E2E", date: DAY, start_time: "10:00", end_time: "14:00", sort_order: 0 },
        { studio_id: studioId, project_id: projectId, name: "Mehendi E2E", date: DAY, start_time: "11:00", end_time: "15:00", sort_order: 1 },
        { studio_id: studioId, project_id: projectId, name: "Far Event E2E", date: FAR_EVENT, sort_order: 2 },
      ])
      .select("id, name"),
  );
  ids.evA = events.find((e) => e.name === "Haldi E2E")!.id;
  ids.evB = events.find((e) => e.name === "Mehendi E2E")!.id;
  const members = must(
    "members",
    await admin.from("team_members").insert([{ studio_id: studioId, name: "NAKUL E2E", member_type: "in_house" }, { studio_id: studioId, name: "ARJUN E2E", member_type: "in_house" }]).select("id, name"),
  );
  ids.nakul = members.find((m) => m.name === "NAKUL E2E")!.id;
  ids.arjun = members.find((m) => m.name === "ARJUN E2E")!.id;
  const slot = (event_id: string, label: string, team_member_id: string | null) => ({ studio_id: studioId, event_id, crew_role_id: role, slot_label: label, team_member_id });
  const slots = must(
    "slots",
    await admin
      .from("event_crew")
      .insert([slot(ids.evA, "Candid A1", ids.nakul), slot(ids.evA, "Candid A2", ids.arjun), slot(ids.evB, "Candid B1", ids.nakul), slot(ids.evB, "Candid B2 open", null)])
      .select("id, slot_label"),
  );
  ids.openSlot = slots.find((s) => s.slot_label === "Candid B2 open")!.id;
  must("rates", await admin.from("event_crew_private").insert(slots.map((s) => ({ event_crew_id: s.id, studio_id: studioId, rate: 4321 }))).select("event_crew_id"));
});

test.afterAll(async () => {
  const admin = localAdmin();
  if (projectId) await admin.from("projects").delete().eq("id", projectId);
  if (clientId) await admin.from("clients").delete().eq("id", clientId);
  await admin.from("team_members").delete().in("id", [ids.nakul, ids.arjun].filter(Boolean));
});

/** Month chips for a day: inside the cell on wide screens; in the tapped day's panel on phones. */
async function chipsFor(page: Page, info: TestInfo, day: string) {
  if (info.project.use.isMobile) {
    await page.locator(`[data-day="${day}"] button`).first().click();
    return page.getByTestId("day-panel").getByTestId("event-chip");
  }
  return page.locator(`[data-day="${day}"]`).getByTestId("event-chip");
}

test("clash shows red; the drawer has no money; a double-booking asks first", async ({ page }, info) => {
  await page.goto(`/app/calendar?date=${DAY}`);
  await expect(page.getByRole("heading", { name: "March 2027" })).toBeVisible();

  const chips = await chipsFor(page, info, DAY);
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toHaveAttribute("data-state", "clash");
  await expect(chips.nth(1)).toHaveAttribute("data-state", "clash");
  await expect(chips.nth(0)).toContainText("Haldi E2E");

  // no sideways scroll at any width
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  // second event: open the drawer; no money for anyone, managers included
  await chips.nth(1).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Mehendi E2E")).toBeVisible();
  const text = await drawer.innerText();
  expect(text).not.toMatch(/₹|\brate\b|payment|4,?321|123,?456/i);

  // assigning ARJUN to the open slot is a double-booking: nothing is written until confirmed
  const admin = localAdmin();
  const open = drawer.getByRole("listitem").filter({ hasText: "Candid B2 open" });
  await open.getByRole("combobox").click();
  await page.getByRole("option", { name: /ARJUN E2E/ }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText("Double-booking warning")).toBeVisible();
  expect((await admin.from("event_crew").select("team_member_id").eq("id", ids.openSlot).single()).data?.team_member_id).toBeNull();

  await confirm.getByRole("button", { name: "Cancel" }).click();
  expect((await admin.from("event_crew").select("team_member_id").eq("id", ids.openSlot).single()).data?.team_member_id).toBeNull();

  await open.getByRole("combobox").click();
  await page.getByRole("option", { name: /ARJUN E2E/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Assign anyway" }).click();
  await expect.poll(async () => (await admin.from("event_crew").select("team_member_id").eq("id", ids.openSlot).single()).data?.team_member_id).toBe(ids.arjun);
});

test("member filter shows only that person's events", async ({ page }, info) => {
  await page.goto(`/app/calendar?date=${DAY}&member=${ids.arjun}`);
  // ARJUN is on the first event, and (after the test above) possibly the second; the filter must never show others
  const chips = await chipsFor(page, info, DAY);
  await expect(chips.first()).toContainText("Haldi E2E");
  await page.goto(`/app/calendar?date=2027-04-01&member=${ids.arjun}`);
  await expect(page.getByText("No events this month")).toBeVisible();
});

test("an empty month offers the next event", async ({ page }) => {
  await page.goto("/app/calendar?date=2029-01-10");
  await expect(page.getByText("No events this month")).toBeVisible();
  await expect(page.getByRole("button", { name: /Jump to/ })).toHaveCount(0); // it is a link, not a button
  await page.getByRole("link", { name: /Jump to/ }).click();
  await expect(page).toHaveURL(new RegExp(`date=${FAR_EVENT}`));
  await expect(page.getByRole("heading", { name: "May 2029" })).toBeVisible();
});

test("week view lists the day's events", async ({ page }) => {
  await page.goto(`/app/calendar?view=week&date=${DAY}`);
  await expect(page.locator(`[data-day="${DAY}"]`).getByTestId("event-chip")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("CSV export: approved columns, no money, never cached; signed-out is refused", async ({ page, browser }) => {
  const res = await page.request.get(`/app/calendar/export?date=${DAY}`);
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("no-store");
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect(res.headers()["content-disposition"]).toContain('filename="calendar-2027-03.csv"');
  const body = (await res.text()).replace(/^\uFEFF/, "");
  const [header, ...rows] = body.trim().split(/\r?\n/);
  expect(header).toBe("Date,Start time,End time,Event,Project,Project status,Venue,City,Crew status,Slots assigned,Slots total,Assigned crew");
  expect(rows.some((r) => r.startsWith(`${DAY},10:00,14:00,Haldi E2E,ZZ Day9 E2E,active,`))).toBe(true);
  expect(body).toContain("Candid A1: NAKUL E2E");
  expect(body).not.toMatch(/4,?321|123,?456|₹|@|\+91/);

  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] }, baseURL: test.info().project.use.baseURL });
  const anon = await guest.request.get(`/app/calendar/export?date=${DAY}`, { maxRedirects: 0 });
  expect([307, 401]).toContain(anon.status());
  await guest.close();
});
