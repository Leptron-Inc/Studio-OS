import { expect, test } from "@playwright/test";
import { readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Critical flow 2: a project shows its events and a payment schedule that totals the quote.
 * Local Supabase only (loadTestEnv refuses anything else). The project mirrors what accepting
 * the E2E Gold quote creates (see quote-flow.spec.ts): 3 events, ₹85,000 as 42,500 / 34,000 / 8,500.
 * It is seeded with the service-role client (setup only) and removed afterwards.
 */
const PAYMENTS = [42500, 34000, 8500];
const TOTAL = PAYMENTS.reduce((a, b) => a + b, 0);
const EVENTS = ["Haldi", "Sangeet", "Wedding"];

let projectId = "";
let clientId = "";

test.beforeAll(async () => {
  const admin = localAdmin();
  const { studioId } = readTestStudio();
  const must = <T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> => {
    if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
    return r.data as NonNullable<T>;
  };

  clientId = must("client", await admin.from("clients").insert({ studio_id: studioId, name: "Payments E2E", phone: "+919820099999" }).select("id").single()).id;
  projectId = must(
    "project",
    await admin.from("projects").insert({ studio_id: studioId, client_id: clientId, name: "Payments E2E Wedding", type: "wedding" }).select("id").single(),
  ).id;
  must("private", await admin.from("project_private").insert({ project_id: projectId, studio_id: studioId, total_amount: TOTAL }).select("project_id").single());
  must(
    "events",
    await admin.from("events").insert(EVENTS.map((name, i) => ({ studio_id: studioId, project_id: projectId, name, date: `2027-03-0${i + 1}`, sort_order: i })) ).select("id"),
  );
  must(
    "payments",
    await admin
      .from("payments")
      .insert(PAYMENTS.map((amount, i) => ({ studio_id: studioId, project_id: projectId, name: ["Advance", "Before first event", "On delivery"][i], amount, due_date: `2027-0${i + 1}-15`, sort_order: i })))
      .select("id"),
  );
});

test.afterAll(async () => {
  const admin = localAdmin();
  if (projectId) await admin.from("projects").delete().eq("id", projectId); // events, payments, private row cascade
  if (clientId) await admin.from("clients").delete().eq("id", clientId);
});

test("project shows its events and a payment schedule that totals the quote", async ({ page }) => {
  // events
  await page.goto(`/app/projects/${projectId}/events`);
  for (const name of EVENTS) await expect(page.getByText(name, { exact: true }).first()).toBeVisible();

  // payments: project amount, three instalments, and they add up
  await page.goto(`/app/projects/${projectId}/payments`);
  await expect(page.getByText("Project amount")).toBeVisible();
  await expect(page.getByText("₹85,000").first()).toBeVisible();

  const rows = page.getByTestId("payment-row");
  await expect(rows).toHaveCount(3);
  const shown = (await page.getByTestId("payment-amount").allInnerTexts()).map((t) => Number(t.replace(/[^\d]/g, "")));
  expect(shown).toEqual(PAYMENTS);
  expect(shown.reduce((a, b) => a + b, 0)).toBe(TOTAL);
  await expect(rows.first()).toContainText("₹42,500");
  await expect(rows.first()).toContainText("Advance");

  // the schedule matches the project amount, so there is no "short of / over" warning
  await expect(page.getByRole("alert").filter({ hasText: /short of|over the project amount/ })).toHaveCount(0);

  // nothing received yet: every instalment offers Mark received and a WhatsApp reminder
  await expect(page.getByRole("button", { name: "Mark received" })).toHaveCount(3);

  // the database agrees: payments add up to the project total
  const admin = localAdmin();
  const { data: pays } = await admin.from("payments").select("amount").eq("project_id", projectId);
  expect((pays ?? []).reduce((a, p) => a + Number(p.amount), 0)).toBe(TOTAL);

  // phone layout: no sideways scroll
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
