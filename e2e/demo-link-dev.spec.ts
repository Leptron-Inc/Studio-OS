import { expect, test } from "@playwright/test";
import { localAdmin } from "./supabase";

/**
 * Day 14 step 8: /auth/demo exists only on a development server (route.demo.ts, chosen by the Next phase in next.config.ts)
 * and answers only on the demo stack (`npm run demo:dev`: DEMO_LINK=1, local Supabase). This spec proves the demo link still works
 * there. Run it with `npx playwright test -c playwright.demo.config.ts`. On any other dev server (DEMO_LINK unset) it skips;
 * e2e/demo-link.spec.ts proves the 404 there, and a production build has no such route at all (see docs/SESSIONS.md).
 */
test("a demo link signs crew1 in once on the demo dev server, and only once", async ({ browser, request }) => {
  const probe = await request.get("/auth/demo", { maxRedirects: 0 });
  test.skip(probe.status() === 404, "needs `npm run demo:dev` (DEMO_LINK=1)");
  // the same call `npm run demo:link -- crew1` makes (scripts/demoLink.ts), on the local stack only
  const { data, error } = await localAdmin().auth.admin.generateLink({ type: "magiclink", email: "crew1@demo-studio.example.com" });
  test.skip(!!error || !data.properties?.hashed_token, "the demo crew1 login is not seeded on this stack");
  const target = `/auth/demo?token_hash=${encodeURIComponent(data!.properties!.hashed_token)}`;

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const first = await ctx.request.get(target, { maxRedirects: 0 });
  expect(first.status()).toBe(307);
  expect(first.headers()["location"]).toMatch(/\/app$/);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app$/);
  const cal = await page.goto("/app/calendar"); // signed in: the page opens, it does not bounce to /login
  expect(cal?.status()).toBe(200);
  await expect(page).toHaveURL(/\/app\/calendar$/);

  const again = await (await browser.newContext()).request.get(target, { maxRedirects: 0 });
  expect(again.status()).toBe(307);
  expect(again.headers()["location"]).toMatch(/\/login\?error=auth/);
  await ctx.close();
});
