import { expect, test, type Page } from "@playwright/test";

/**
 * Day 14 step 7: a link that looks like a button is a real link (no role="button"). Owner session from global-setup.
 * The old pattern (<Button render={<Link />} nativeButton={false}>) made Base UI add role="button" to the <a>, so screen
 * readers announced a button and getByRole("link") missed it.
 */
const noFakeButtons = async (page: Page, path: string) => {
  await expect(page.locator("a[role='button']"), `${path}: no link may claim to be a button`).toHaveCount(0);
  await expect(page.locator("a[data-slot='button'][tabindex]"), `${path}: no extra tabindex on a link button`).toHaveCount(0);
};

test("Import CSV, Today, Previous, Next and Back to dashboard are links, not buttons", async ({ page }) => {
  await page.goto("/app/enquiries");
  const imp = page.getByRole("link", { name: "Import CSV" });
  await expect(imp).toBeVisible();
  await expect(imp).toHaveAttribute("href", "/app/enquiries/import");
  await expect(page.getByRole("button", { name: "Import CSV" })).toHaveCount(0);
  await noFakeButtons(page, "/app/enquiries");

  await page.goto("/app/calendar");
  for (const name of ["Previous", "Today", "Next"]) {
    await expect(page.getByRole("link", { name, exact: true }), name).toBeVisible();
    await expect(page.getByRole("button", { name, exact: true }), `${name} must not be a button`).toHaveCount(0);
  }
  await noFakeButtons(page, "/app/calendar");

  const gone = "/app/projects/00000000-0000-4000-8000-000000000000"; // a project that does not exist: the in-app not-found page
  await page.goto(gone);
  await expect(page.getByRole("link", { name: "Back to dashboard" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back to dashboard" })).toHaveCount(0);
  await noFakeButtons(page, gone);
});

test("no page the owner opens has a link claiming to be a button", async ({ page }) => {
  for (const path of ["/app", "/app/enquiries", "/app/enquiries/import", "/app/projects", "/app/calendar", "/app/calendar?view=week", "/app/post-production", "/app/requests", "/app/team", "/app/finances", "/app/settings/studio", "/app/settings/services"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await page.waitForLoadState("networkidle");
    await noFakeButtons(page, path);
  }
});

test("a link button follows with Enter, like any link", async ({ page }) => {
  await page.goto("/app/enquiries");
  const imp = page.getByRole("link", { name: "Import CSV" });
  await imp.focus();
  await expect(imp).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/enquiries\/import$/);
  await expect(page.getByRole("link", { name: "Import CSV" })).toHaveCount(0);
});
