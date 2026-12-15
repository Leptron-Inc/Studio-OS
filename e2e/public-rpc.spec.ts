import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { loadTestEnv, readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Day 14 step 3: the six public functions are server-only (service_role), behind a per-IP and
 * per-token rate limit. Local Supabase only (loadTestEnv refuses anything else).
 *  1. A direct call with the public anon key is refused, for all six.
 *  2. A seeded, sent quote end to end through the server path: view, request changes, accept; plus the enquiry form.
 *  3. The limit page: friendly, no-store, noindex; one IP over its limit doesn't affect another IP or a visitor with no IP.
 * Limit tests use fake client IPs (x-forwarded-for) so they never touch the shared "unknown" bucket the rest of the suite uses.
 */
const fakeIp = () => `203.0.113.${1 + Math.floor(Math.random() * 250)}`;

test.describe("direct REST calls with the anon key", () => {
  const calls: [string, Record<string, unknown>][] = [
    ["get_public_studio", { p_slug: "x" }],
    ["submit_enquiry", { p_slug: "x", p_name: "A", p_phone: "+919820011111", p_client_key: "forged-random-key" }],
    ["get_public_quote", { p_token: "0".repeat(32) }],
    ["mark_quote_viewed", { p_token: "0".repeat(32) }],
    ["accept_quote", { p_token: "0".repeat(32), p_name: "A B", p_expected_total: 1 }],
    ["request_quote_changes", { p_token: "0".repeat(32), p_message: "hi" }],
    ["_public_allow", { p_kind: "quote_read", p_subject: "x", p_key: "y" }],
  ];
  for (const [fn, body] of calls) {
    test(`${fn} is refused`, async ({ request }) => {
      const env = loadTestEnv();
      const res = await request.post(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
        data: body,
      });
      expect([401, 403]).toContain(res.status());
      expect(await res.text()).toMatch(/permission denied/i);
      // the same call with the service-role key is not a permission error (control: the function exists and is reachable)
      const ok = await request.post(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
        data: body,
      });
      expect(await ok.text()).not.toMatch(/permission denied/i);
    });
  }
});

/** A signed-out browser with this project's device settings and its own fake IP. */
async function guestPage(browser: Browser, info: TestInfo, ip = fakeIp()) {
  const use = info.project.use;
  const ctx = await browser.newContext({
    viewport: use.viewport ?? undefined,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    baseURL: use.baseURL,
    storageState: { cookies: [], origins: [] },
    extraHTTPHeaders: { "x-forwarded-for": ip },
  });
  return ctx.newPage();
}

const phoneFor = (info: TestInfo, n: number) => `9${String(Date.now()).slice(-7)}${info.project.name.startsWith("mobile") ? 3 : 4}${n}`;

async function submitEnquiry(page: Page, name: string, phone: string) {
  const studio = readTestStudio();
  await page.goto(`/e/${studio.slug}`);
  await expect(page.getByRole("heading", { name: studio.name }).first()).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("WhatsApp number").fill(phone);
  await page.getByLabel("City").fill("Jaipur");
  await page.waitForTimeout(2200); // the form treats instant submits as bots
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByRole("heading", { name: /^Thanks/ })).toBeVisible();
  const { data } = await localAdmin().from("leads").select("id").eq("studio_id", studio.studioId)
    .eq("phone", `+91${phone.replace(/\D/g, "")}`).order("created_at", { ascending: false }).limit(1).single();
  expect(data?.id).toBeTruthy();
  return data!.id;
}

async function createAndSendQuote(page: Page, leadId: string) {
  const studio = readTestStudio();
  await page.goto(`/app/enquiries/${leadId}`);
  await page.getByRole("button", { name: "Create quote" }).click();
  await page.waitForURL(/\/app\/quotes\/[0-9a-f-]{36}$/);
  const quoteId = page.url().split("/").pop()!;
  await page.getByRole("button", { name: "Apply package" }).click();
  await page.getByRole("menuitem", { name: new RegExp(studio.packageName) }).click();
  await expect(page.getByRole("textbox", { name: "Event name" }).first()).toHaveValue("Haldi");
  await page.getByRole("button", { name: /^Send$/ }).click();
  const link = page.getByRole("textbox", { name: "Quote link" });
  await expect(link).toBeVisible();
  const url = await link.inputValue();
  expect(url).toMatch(/^http:\/\/localhost:3100\/q\/[0-9a-f]{32}$/);
  await page.keyboard.press("Escape");
  return { quoteId, url };
}

test("seeded sent quote: enquiry form, view, request changes, accept", async ({ page, browser }, info) => {
  const guest = await guestPage(browser, info);
  const admin = localAdmin();

  // enquiry form (submit_enquiry through the server path, key derived on the server)
  const leadId = await submitEnquiry(guest, "Gate E2E", phoneFor(info, 1));
  const { quoteId, url } = await createAndSendQuote(page, leadId);

  // studio-side preview opens the same link and doesn't count as the couple viewing it
  const previewPage = await page.context().newPage();
  await previewPage.goto(`${url}?preview=1`);
  await expect(previewPage.getByText(/Studio preview/)).toBeVisible();
  await previewPage.close();
  expect((await admin.from("quotes").select("viewed_at").eq("id", quoteId).single()).data?.viewed_at).toBeNull();

  // the couple view it: server render + mark_quote_viewed from the page's JavaScript
  await guest.goto(url);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Gate E2E Wedding");
  await expect(guest.getByText("₹85,000").first()).toBeVisible();
  await expect.poll(async () => (await admin.from("quotes").select("viewed_at").eq("id", quoteId).single()).data?.viewed_at).not.toBeNull();

  // request changes
  await guest.getByRole("button", { name: "Request changes" }).click();
  await guest.getByLabel("Your message").fill("Can we add a drone for the baraat?");
  await guest.getByRole("button", { name: /^Send to / }).click();
  await expect(guest.getByRole("heading", { name: "Request sent" })).toBeVisible();
  await expect.poll(async () => (await admin.from("quotes").select("status").eq("id", quoteId).single()).data?.status).toBe("changes_requested");

  // accept (still possible after a change request)
  await guest.reload();
  await guest.getByRole("button", { name: "Accept & book" }).click();
  await guest.getByLabel("Type your full name to accept").fill("Gate Rao");
  await guest.getByRole("dialog").getByRole("button", { name: "Accept & book" }).click();
  await expect(guest.getByRole("heading", { name: /You're booked/ })).toBeVisible();
  expect((await admin.from("quotes").select("status, accepted_via").eq("id", quoteId).single()).data).toMatchObject({ status: "accepted", accepted_via: "client" });

  // an unknown quote link is still a real 404, not a limit page
  const missing = await guest.request.get(`/q/${"0".repeat(32)}`);
  expect(missing.status()).toBe(404);
  await guest.context().close();
});

test("a quote stored as expired explains itself and offers neither Accept nor Request changes", async ({ page, browser }, info) => {
  const guest = await guestPage(browser, info);
  const admin = localAdmin();
  const leadId = await submitEnquiry(guest, "Expired E2E", phoneFor(info, 2));
  const { quoteId, url } = await createAndSendQuote(page, leadId);

  // While it is live, both actions are there (control).
  await guest.goto(url);
  await expect(guest.getByRole("button", { name: "Accept & book" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "Request changes" })).toBeVisible();

  const stored = await admin.from("quotes").update({ status: "expired" }).eq("id", quoteId);
  expect(stored.error).toBeNull();

  await guest.reload();
  await expect(guest.getByText(/This quote expired/)).toBeVisible();
  await expect(guest.getByRole("button", { name: "Accept & book" })).toHaveCount(0);
  await expect(guest.getByRole("button", { name: "Request changes" })).toHaveCount(0);
  await guest.context().close();
});

test("over the limit: friendly page, no-store, noindex; other visitors are unaffected", async ({ browser, request }, info) => {
  test.setTimeout(120_000);
  const studio = readTestStudio();
  const noisy = fakeIp();
  const url = `/e/${studio.slug}`;
  const get = (ip?: string) => request.get(url, { headers: ip ? { "x-forwarded-for": ip } : {}, maxRedirects: 0 });

  // studio_read: 120 per IP per 10 minutes
  let limitedAt = 0;
  for (let i = 1; i <= 130; i++) {
    const res = await get(noisy);
    const body = await res.text();
    if (body.includes("Please try again in a few minutes")) { limitedAt = i; break; }
    expect(res.status()).toBe(200);
  }
  expect(limitedAt).toBe(121);

  const limited = await get(noisy);
  const html = await limited.text();
  expect(html).toContain("Please try again in a few minutes");
  // Visible markup only: the root not-found page's text also travels inside Next's script data on every page.
  expect(html.replace(/<script[\s\S]*?<\/script>/g, "")).not.toMatch(/not found/i);
  expect(limited.headers()["cache-control"]).toMatch(/no-store/);
  expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  // The App Router can't set a status from a page: it stays 200. (Documented in docs/SESSIONS.md.)
  expect(limited.status()).toBe(200);

  // another visitor, and a visitor with no IP header at all, are not affected
  const other = await get(fakeIp());
  expect(await other.text()).toContain(studio.name);
  const noIp = await request.get(url, { headers: { "x-forwarded-for": "" } });
  expect(await noIp.text()).toContain(studio.name);

  // a normal browser from the noisy IP sees the page as a person would
  const page = await guestPage(browser, info, noisy);
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Please try again in a few minutes" })).toBeVisible();
  await page.context().close();
});
