import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Browser } from "@playwright/test";
import type { Database } from "../src/lib/database.types";
import { loadTestEnv } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 13: CSV import of enquiries. Local Supabase only. Own brand-new studio, removed afterwards.
 */
const admin = localAdmin();
const env = loadTestEnv();

let studioId = "";
let ownerEmail = "";
let crewEmail = "";
const password = "import-e2e-pw-1";
const userIds: string[] = [];

function must<T>(label: string, r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error || !r.data) throw new Error(`${label}: ${r.error?.message ?? "no data"}`);
  return r.data as NonNullable<T>;
}

async function createLogin(email: string, name: string) {
  const u = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (u.error || !u.data.user) throw new Error(`user: ${u.error?.message}`);
  userIds.push(u.data.user.id);
  return u.data.user.id;
}

async function signedInContext(browser: Browser, email: string) {
  const jar = new Map<string, string>();
  const ssr = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) },
  });
  const { data, error } = await ssr.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(error?.message);
  return {
    token: data.session.access_token,
    ctx: await browser.newContext({
      storageState: { cookies: [...jar].map(([name, value]) => ({ name, value, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const })), origins: [] },
    }),
  };
}

test.beforeAll(async ({ browser }) => {
  const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  ownerEmail = `imp-owner-${run}@example.test`;
  crewEmail = `imp-crew-${run}@example.test`;
  const ownerId = await createLogin(ownerEmail, "Import Owner");
  const crewId = await createLogin(crewEmail, "Import Crew");
  const { token, ctx } = await signedInContext(browser, ownerEmail);
  await ctx.close();
  const owner = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: sid, error } = await owner.rpc("create_studio", { p_name: "Import E2E Studio", p_slug: `import-e2e-${run}`, p_whatsapp: "+919820012345", p_city: "Mumbai" });
  if (error || !sid) throw new Error(`create_studio: ${error?.message}`);
  studioId = sid;
  await admin.from("studios").update({ onboarding_completed: true, upi_id: "demo.e2e@okhdfcbank", upi_payee_name: "Demo E2E" }).eq("id", studioId);
  must("crew member", await admin.from("studio_members").insert({ studio_id: studioId, user_id: crewId, role: "crew" }).select("id").single());
  expect(ownerId).toBeTruthy();
});

test.afterAll(async () => {
  if (studioId) await admin.from("studios").delete().eq("id", studioId); // cascades to everything in it
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});


const CSV = [
  "Name,Phone,Email,City,Wedding Date,Budget,Notes",
  "Riya Kapoor,98200 11111,riya@example.test,Pune,15/02/2027,\"5,00,000\",Likes candid",
  "Sameer Joshi,+91 98200 22222,,Mumbai,2027-03-01,350000,=HYPERLINK(\"http://x\")",
  "Bad Date,98200 33333,,Delhi,31/02/2027,,",
  "N,98200 44444,,Delhi,,,",
  "Riya Again,98200 11111,,Pune,,,",
  "",
].join("\n");

test.describe.serial("csv import", () => {
  test("preview, bad rows, duplicates, import, undo, and crew 404", async ({ browser }) => {
    const { ctx } = await signedInContext(browser, ownerEmail);
    const page = await ctx.newPage();
    await page.goto("/app/enquiries/import", { waitUntil: "networkidle" });
    await page.getByLabel("CSV file").setInputFiles({ name: "leads.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
    await expect(page.getByRole("heading", { name: "2. Match the columns" })).toBeVisible();
    await page.getByRole("button", { name: "Check the file" }).click();

    // preview: nothing written yet
    await expect(page.getByRole("heading", { name: "3. Check, then import" })).toBeVisible();
    await expect(page.getByText("2 rows have problems and will be left out")).toBeVisible();
    await expect(page.getByText(/1 duplicate will be skipped/)).toBeVisible();
    await expect(page.getByText(/starts? with = \+ - or @/)).toBeVisible();
    expect((await admin.from("leads").select("id").eq("studio_id", studioId)).data).toHaveLength(0);

    // confirm
    await page.getByRole("button", { name: "Import 2 enquiries" }).click();
    await expect(page.getByRole("heading", { name: "Done" })).toBeVisible();
    const { data: leads } = await admin.from("leads").select("name, phone, source, status, budget, notes").eq("studio_id", studioId).order("name");
    expect(leads!.map((l) => l.name)).toEqual(["Riya Kapoor", "Sameer Joshi"]);
    expect(leads![0]!.phone).toBe("+919820011111");
    expect(leads![0]!.source).toBe("csv");
    expect(leads![0]!.budget).toBe(500000);
    expect(leads![1]!.notes).toContain("HYPERLINK"); // kept as text

    // importing the same file again adds nothing
    await page.getByRole("button", { name: "Import another file" }).click();
    await page.getByLabel("CSV file").setInputFiles({ name: "again.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
    await page.getByRole("button", { name: "Check the file" }).click();
    await expect(page.getByRole("button", { name: /Import 0 enquiries/ })).toBeDisabled();

    // undo is refused once an enquiry has been worked on, allowed when untouched
    await page.goto("/app/enquiries/import", { waitUntil: "networkidle" });
    await admin.from("leads").update({ status: "contacted" }).eq("studio_id", studioId).eq("name", "Riya Kapoor");
    await page.getByRole("button", { name: "Undo import" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Undo import" }).click();
    await expect(page.getByText(/been changed or used since the import/)).toBeVisible();
    expect((await admin.from("leads").select("id").eq("studio_id", studioId)).data).toHaveLength(2);
    await admin.from("leads").update({ status: "new" }).eq("studio_id", studioId).eq("name", "Riya Kapoor");
    await admin.from("lead_events").delete().eq("studio_id", studioId).neq("kind", "created");
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Undo import" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Undo import" }).click();
    await expect(page.getByText(/Undone\./)).toBeVisible();
    await expect.poll(async () => (await admin.from("leads").select("id").eq("studio_id", studioId)).data?.length).toBe(0);
    await ctx.close();
  });

  test("a CSV with no usable columns is refused, and crew get a 404", async ({ browser }) => {
    const { ctx } = await signedInContext(browser, ownerEmail);
    const page = await ctx.newPage();
    await page.goto("/app/enquiries/import", { waitUntil: "networkidle" });
    await page.getByLabel("CSV file").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("A,B\n1,2\n") });
    await expect(page.getByRole("button", { name: "Check the file" })).toBeDisabled();
    await ctx.close();

    const crew = await signedInContext(browser, crewEmail);
    const res = await (await crew.ctx.newPage()).goto("/app/enquiries/import");
    expect(res!.status()).toBe(404);
    await crew.ctx.close();
  });
});
