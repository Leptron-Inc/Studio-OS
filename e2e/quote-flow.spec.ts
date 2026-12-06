import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { readTestStudio } from "./env";
import { localAdmin } from "./supabase";

/**
 * Critical flow 1: enquiry -> quote -> send -> accept -> advance shown.
 * Local Supabase only. The studio (rates, UPI, "E2E Gold" package) comes from global-setup:
 * Haldi 1 half-day Candid (15,000) + Wedding 2 full-day Candid (50,000) + LED (20,000) = ₹85,000,
 * advance 50% = ₹42,500.
 */
const shots = process.env.E2E_SCREENSHOT_DIR;

async function shot(page: Page, info: TestInfo, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}-${info.project.name}.png`, fullPage: true });
}

/** A signed-out browser with the same device settings as this project. */
async function guestPage(browser: Browser, info: TestInfo) {
  const use = info.project.use;
  const ctx = await browser.newContext({
    viewport: use.viewport ?? undefined,
    isMobile: use.isMobile,
    hasTouch: use.hasTouch,
    baseURL: use.baseURL,
    storageState: { cookies: [], origins: [] },
  });
  return ctx.newPage();
}

/** Couple fills the public enquiry form; returns the new lead's id. */
async function submitEnquiry(page: Page, name: string, phone: string) {
  const studio = readTestStudio();
  await page.goto(`/e/${studio.slug}`);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("WhatsApp number").fill(phone);
  await page.getByLabel("City").fill("Jaipur");
  await page.waitForTimeout(2200); // the form treats instant submits as bots
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByRole("heading", { name: /^Thanks/ })).toBeVisible();

  const { data } = await localAdmin()
    .from("leads")
    .select("id")
    .eq("studio_id", studio.studioId)
    .eq("phone", `+91${phone.replace(/\D/g, "")}`)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(data?.id).toBeTruthy();
  return data!.id;
}

/** Studio: Create quote on the lead, apply the package, Send. Returns quote id + link. */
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

const phoneFor = (info: TestInfo, n: number) => `9${String(Date.now()).slice(-7)}${info.project.name.startsWith("mobile") ? 1 : 2}${n}`;

test("enquiry -> quote -> send -> accept -> advance shown", async ({ page, browser }, info) => {
  const guest = await guestPage(browser, info);
  const leadId = await submitEnquiry(guest, "Asha E2E", phoneFor(info, 1));
  const { quoteId, url } = await createAndSendQuote(page, leadId);
  await shot(page, info, "builder-sent");

  const admin = localAdmin();
  // A link preview (HTML only, no JavaScript) must not mark it viewed
  const preview = await guest.request.get(url);
  expect(preview.status()).toBe(200);
  expect(preview.headers()["referrer-policy"]).toBe("no-referrer");
  expect((await admin.from("quotes").select("viewed_at").eq("id", quoteId).single()).data?.viewed_at).toBeNull();

  // The couple opens the link
  await guest.goto(url);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Asha E2E Wedding");
  await expect(guest.getByText("₹85,000").first()).toBeVisible();
  await expect(guest.getByText("2 Candid Photographers")).toBeVisible();
  await expect(guest.getByText("500 photos")).toBeVisible();
  await expect(guest.getByText("₹25,000")).toHaveCount(0); // no line prices
  await shot(guest, info, "quote-open");
  await expect.poll(async () => (await admin.from("quotes").select("viewed_at").eq("id", quoteId).single()).data?.viewed_at).not.toBeNull();

  // Accept & book
  await guest.getByRole("button", { name: "Accept & book" }).click();
  await guest.getByLabel("Type your full name to accept").fill("Asha Rao");
  await guest.getByRole("dialog").getByRole("button", { name: "Accept & book" }).click();

  await expect(guest.getByRole("heading", { name: /You're booked/ })).toBeVisible();
  await expect(guest.getByText("₹42,500").first()).toBeVisible();
  await expect(guest.getByText(/will confirm your booking once they receive the advance/)).toBeVisible();
  await expect(guest.locator("main")).not.toContainText(/\bpaid\b/i);
  if (info.project.use.isMobile) {
    const pay = guest.getByRole("link", { name: /Pay ₹42,500 with UPI/ });
    await expect(pay).toBeVisible();
    const href = (await pay.getAttribute("href")) ?? "";
    expect(href.startsWith("upi://pay?")).toBe(true);
    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("pa")).toBe("e2e.studio@okhdfcbank");
    expect(params.get("pn")).toBe("E2E Studio");
    expect(params.get("am")).toBe("42500.00");
    expect(params.get("cu")).toBe("INR");
  } else {
    await expect(guest.getByRole("img", { name: /UPI QR code to pay ₹42,500/ })).toBeVisible();
  }
  await expect(guest.getByRole("link", { name: /Share screenshot with E2E Studio/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/919820012345\?text=/);
  await shot(guest, info, "booked");

  // Studio side: accepted banner, project + payments, PDF
  await page.reload();
  await expect(page.getByText(/Accepted by Asha Rao/)).toBeVisible();
  const q = (await admin.from("quotes").select("status, accepted_via, total").eq("id", quoteId).single()).data;
  expect(q).toMatchObject({ status: "accepted", accepted_via: "client" });
  const { data: pays } = await admin.from("payments").select("amount, projects!inner(quote_id)").eq("projects.quote_id", quoteId).order("sort_order");
  expect((pays ?? []).map((p) => Number(p.amount))).toEqual([42500, 34000, 8500]);
  expect((await admin.from("leads").select("status").eq("id", leadId).single()).data?.status).toBe("won");

  const pdf = await page.request.get(`/app/quotes/${quoteId}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  const body = await pdf.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  expect(body.includes(Buffer.from("Inter"))).toBe(true); // ₹-capable font embedded
  if (shots) await info.attach("quote.pdf", { body, contentType: "application/pdf" });
  await guest.context().close();
});

test("accept is refused when the studio changed the total after the couple opened it", async ({ page, browser }, info) => {
  const guest = await guestPage(browser, info);
  const leadId = await submitEnquiry(guest, "Neha E2E", phoneFor(info, 2));
  const { url } = await createAndSendQuote(page, leadId);

  await guest.goto(url);
  await expect(guest.getByText("₹85,000").first()).toBeVisible();

  // Studio adds 18% GST and saves: ₹85,000 -> ₹1,00,300
  await page.getByLabel("GST %").fill("18");
  await page.getByRole("button", { name: /^Save( draft)?$/ }).click();
  await expect(page.getByText("Quote saved")).toBeVisible();

  // The couple accepts the old price: refused, page reloads with the new total
  await guest.getByRole("button", { name: "Accept & book" }).click();
  await guest.getByLabel("Type your full name to accept").fill("Neha Shah");
  await guest.getByRole("dialog").getByRole("button", { name: "Accept & book" }).click();
  await expect(guest.getByText("The studio updated this quote. Please review it.")).toBeVisible();
  await expect(guest.getByText("₹1,00,300").first()).toBeVisible();
  await shot(guest, info, "quote-changed");

  // Accepting the new total works (wait for the sheet's exit animation so only one "Accept & book" remains)
  await expect(guest.getByRole("dialog")).toBeHidden();
  await guest.getByRole("button", { name: "Accept & book" }).click();
  await guest.getByLabel("Type your full name to accept").fill("Neha Shah");
  await guest.getByRole("dialog").getByRole("button", { name: "Accept & book" }).click();
  await expect(guest.getByRole("heading", { name: /You're booked/ })).toBeVisible();
  await expect(guest.getByText("₹50,150").first()).toBeVisible();
  await guest.context().close();
});

test("bad and unknown quote links are a real 404", async ({ browser }, info) => {
  const guest = await guestPage(browser, info);
  for (const path of ["/q/abc", `/q/${"f".repeat(32)}`]) {
    const res = await guest.goto(path);
    expect(res?.status()).toBe(404);
    await expect(guest.getByRole("heading", { name: "This quote link doesn't work" })).toBeVisible();
  }
  await guest.context().close();
});
