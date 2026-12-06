import { expect, test } from "@playwright/test";

/** The local demo sign-in route must be inert unless the demo dev server (DEMO_LINK=1) runs it. */
test("demo sign-in route is a 404 on a normal server, even with a token", async ({ request }) => {
  for (const url of ["/auth/demo", "/auth/demo?token_hash=abc"]) {
    const res = await request.get(url, { maxRedirects: 0 });
    expect(res.status()).toBe(404);
  }
});
