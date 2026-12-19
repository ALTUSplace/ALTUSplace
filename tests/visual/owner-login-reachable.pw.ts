import { expect, test } from "playwright/test";

/**
 * The owner login is the only way into the admin without an existing session.
 *
 * It was wrapped in an AuthOnlyRoute guard and listed in the server's
 * AUTH_ONLY_PATHS, so an anonymous visitor - the owner on a fresh browser -
 * was redirected to "/" before the DirectLogin chunk was ever requested. A
 * login page that anonymous visitors cannot open is not a guard; it is a locked
 * door with the key inside.
 *
 * This spec is the check that would have caught it: open the URL the way a
 * person does, and look for the password field.
 */
for (const path of ["/owner-login", "/owner-login?next=/admin"]) {
  test(`the owner login form is reachable at ${path}`, async ({ page }) => {
    // The form asks the API whether a password is already configured. Stub that
    // one call so this spec measures the route guard, not the backend.
    await page.route("**/api/auth/owner-status*", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ configured: true, setupAvailable: false }) }),
    );
    await page.goto(path, { waitUntil: "domcontentloaded" });
    // The form is a lazy chunk; if a guard above the route turns the visitor
    // away the URL changes and this never appears.
    await expect(page.locator('input[type="password"]').first()).toBeVisible({ timeout: 20_000 });
    expect(new URL(page.url()).pathname).toBe("/owner-login");
  });
}
