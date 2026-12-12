import http from "node:http";
import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * Day 14 step 9: the CSV import upload is a route handler (POST /app/enquiries/import/upload), not a Server Action.
 * Owner session from global-setup. These tests send what a browser sends (Origin + Sec-Fetch-Site: same-origin) unless a test
 * is about leaving them out. The wizard itself, preview, confirm and undo through the UI are in leads-import.spec.ts.
 */
const PORT = 3100;
const ORIGIN = `http://localhost:${PORT}`;
const URL_PATH = "/app/enquiries/import/upload";
const BROWSER = { origin: ORIGIN, "sec-fetch-site": "same-origin" };
const MAX = 2 * 1024 * 1024;
const phone = () => `+9198${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const csv = (rows: string[]) => ["Name,Phone,City", ...rows].join("\n") + "\n";
const file = (text: string | Buffer, name = "leads.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) });

async function send(request: APIRequestContext, step: string, f: ReturnType<typeof file>, extra: Record<string, string> = {}, headers: Record<string, string> = BROWSER) {
  const res = await request.post(URL_PATH, { headers, multipart: { step, file: f, ...extra }, maxRedirects: 0 });
  return { status: res.status(), type: res.headers()["content-type"] ?? "", text: await res.text() };
}
const mapping = JSON.stringify({ name: 0, partner_name: null, phone: 1, email: null, city: 2, wedding_date: null, budget: null, events_note: null, notes: null, follow_up_on: null });

test("signed out: a plain 401 for POST and GET, never a redirect or a 500", async ({ playwright }) => {
  const anon = await playwright.request.newContext({ baseURL: ORIGIN, storageState: { cookies: [], origins: [] } });
  const post = await anon.post(URL_PATH, { headers: BROWSER, multipart: { step: "analyze", file: file(csv([`A,${phone()},Pune`])) }, maxRedirects: 0 });
  expect(post.status()).toBe(401);
  expect(post.headers()["content-type"]).toMatch(/text\/plain/);
  expect(await post.text()).toBe("Unauthorized");
  const get = await anon.get(URL_PATH, { maxRedirects: 0 });
  expect(get.status()).toBe(401);
  await anon.dispose();
});

test("the same-origin check needs Origin and Sec-Fetch-Site: same-origin", async ({ request }) => {
  const f = file(csv([`A,${phone()},Pune`]));
  for (const [label, headers] of [
    ["no headers", {}],
    ["no Origin", { "sec-fetch-site": "same-origin" }],
    ["no Sec-Fetch-Site", { origin: ORIGIN }],
    ["cross-site", { origin: ORIGIN, "sec-fetch-site": "cross-site" }],
    ["same-site", { origin: ORIGIN, "sec-fetch-site": "same-site" }],
    ["other origin", { origin: "https://evil.example", "sec-fetch-site": "same-origin" }],
  ] as const) {
    const r = await send(request, "analyze", f, {}, { ...headers });
    expect(r.status, label).toBe(403);
    expect(r.text, label).toBe("Forbidden");
  }
  expect((await send(request, "analyze", f)).status).toBe(200);
});

test("not multipart, a missing file and an unknown step are refused with a readable message", async ({ request }) => {
  const json = await request.post(URL_PATH, { headers: { ...BROWSER, "content-type": "application/json" }, data: "{}" });
  expect(json.status()).toBe(415);
  expect(await json.json()).toMatchObject({ ok: false });
  const noFile = await request.post(URL_PATH, { headers: BROWSER, multipart: { step: "analyze" } });
  expect(noFile.status()).toBe(400);
  const badStep = await send(request, "delete-everything", file(csv([`A,${phone()},Pune`])));
  expect(badStep.status).toBe(400);
  const get = await request.get(URL_PATH, { maxRedirects: 0 });
  expect(get.status()).toBe(405);
});

test("analyze and preview give what the old actions gave: columns guessed, good rows counted, bad rows listed", async ({ request }) => {
  const text = csv([`Asha Rao,${phone()},Pune`, `Ravi Shah,${phone()},Delhi`, `,${phone()},Goa`]);
  const a = await send(request, "analyze", file(text));
  expect(a.status).toBe(200);
  const analysis = JSON.parse(a.text);
  expect(analysis.ok).toBe(true);
  expect(analysis.data.headers).toEqual(["Name", "Phone", "City"]);
  expect(analysis.data.rowCount).toBe(3);
  expect(analysis.data.mapping).toMatchObject({ name: 0, phone: 1, city: 2 });
  const p = JSON.parse((await send(request, "preview", file(text), { mapping })).text);
  expect(p.ok).toBe(true);
  expect(p.data).toMatchObject({ total: 3, willImport: 2, errorCount: 1, duplicateCount: 0 });
  // a mapping that points at a column the file does not have is refused by the same check as before
  const bad = JSON.parse((await send(request, "preview", file(text), { mapping: mapping.replace('"city":2', '"city":9') })).text);
  expect(bad.ok).toBe(false);
  const notJson = await send(request, "preview", file(text), { mapping: "{nope" });
  expect(notJson.status).toBe(400);
});

test("confirm imports through import_leads and the batch can be undone (the same RPCs as before)", async ({ page, request }) => {
  const p = phone();
  const name = `route-test-${Date.now().toString(36)}.csv`; // a fresh file name each run: earlier runs leave their batches in the list
  const text = csv([`Upload Route Test,${p},Pune`]);
  const c = JSON.parse((await send(request, "confirm", file(text, name), { mapping })).text);
  expect(c).toMatchObject({ ok: true, data: { imported: 1, skipped: 0 } });
  expect(c.data.batchId).toBeTruthy();
  const again = JSON.parse((await send(request, "confirm", file(text, name), { mapping })).text);
  expect(again.ok).toBe(false); // the same phone is now a duplicate: nothing new to import
  await page.goto("/app/enquiries/import");
  await expect(page.getByText(name)).toBeVisible();
  await page.getByRole("button", { name: /undo/i }).first().click();
  await page.getByRole("button", { name: /^undo/i }).last().click();
  await expect(page.getByText(/Undone/i).first()).toBeVisible();
});

test("a file over 2 MB is a 413 with the same message, by Content-Length, by size, and with no Content-Length at all", async ({ request }) => {
  const filler = (n: number) => Buffer.from(csv([`Big File,${phone()},Pune`]) + "x".repeat(n));
  // 3 MB: refused from the Content-Length header, before a byte of the body is read
  const huge = await send(request, "analyze", file(filler(3 * 1024 * 1024)));
  expect(huge.status).toBe(413);
  expect(JSON.parse(huge.text)).toEqual({ ok: false, error: "That file is too big (2 MB is the limit)." });
  // 2 MB + a little: passes the envelope allowance, refused on the file size
  const just = await send(request, "analyze", file(filler(MAX - 20 + 1000)));
  expect(just.status).toBe(413);
  // exactly at the limit still works
  const atLimit = await send(request, "analyze", file(filler(MAX - csv([`Big File,${phone()},Pune`]).length - 1)));
  expect(atLimit.status).toBe(200);

  // no Content-Length (chunked), 5 MB: the server stops reading at the cap and answers 413
  const state = await request.storageState();
  const cookie = state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const boundary = "----e2eboundary";
  const status = await new Promise<number>((resolve, reject) => {
    const req = http.request({ host: "localhost", port: PORT, path: URL_PATH, method: "POST", headers: { cookie, origin: ORIGIN, "sec-fetch-site": "same-origin", "content-type": `multipart/form-data; boundary=${boundary}`, "transfer-encoding": "chunked" } }, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on("error", (e) => (/EPIPE|ECONNRESET/.test(String(e)) ? undefined : reject(e)));
    req.write(`--${boundary}\r\nContent-Disposition: form-data; name="step"\r\n\r\nanalyze\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="x.csv"\r\nContent-Type: text/csv\r\n\r\nName,Phone\r\n`);
    for (let i = 0; i < 5; i++) req.write("y".repeat(1024 * 1024));
    req.end(`\r\n--${boundary}--\r\n`);
  });
  expect(status).toBe(413);
});

test("the wizard says 'Reload the page and try again.' when the server does not answer as expected", async ({ page }) => {
  await page.route("**/app/enquiries/import/upload", (route) => route.fulfill({ status: 404, contentType: "text/html", body: "<html>gone</html>" }));
  await page.goto("/app/enquiries/import");
  await page.waitForLoadState("networkidle");
  // retried as a whole: a dev server can hydrate the page after the first file is chosen
  await expect(async () => {
    await page.getByLabel("CSV file").setInputFiles(file(csv([`A,${phone()},Pune`])));
    await expect(page.getByText("Reload the page and try again.")).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
});
