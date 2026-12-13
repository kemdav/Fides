import { expect, test } from "@playwright/test";
import { E2E_FIXTURE } from "./support/data";
import { withWorkspaceOwner } from "./support/session";

test("an owner signs in and lands on the business dashboard", async ({ page }) => {
  await withWorkspaceOwner(page, async () => {
    await expect(page).toHaveURL(new RegExp(`/${E2E_FIXTURE.slug}/dashboard`));
    await expect(page.getByRole("button", { name: "QR check in" }).first()).toBeVisible();
  });
});

test("a wrong password is refused with a clear message", async ({ page }) => {
  await page.goto(`/${E2E_FIXTURE.slug}/login`);
  await page.locator("#customer-login-email").fill("nobody@example.test");
  await page.locator("#customer-login-password").fill("not-the-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/${E2E_FIXTURE.slug}/login`));
});

test("a signed-out visitor is sent to sign in before the dashboard", async ({ page }) => {
  await page.goto(`/${E2E_FIXTURE.slug}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${E2E_FIXTURE.slug}/login`));
  await expect(page.locator("#customer-login-email")).toBeVisible();
});
