import { expect, test } from "@playwright/test";
import { SEED } from "./support/data";
import { withWorkspaceOwner } from "./support/session";

test("an owner signs in and lands on the business dashboard", async ({ page }) => {
  await withWorkspaceOwner(page, async () => {
    await expect(page).toHaveURL(new RegExp(`/${SEED.slug}/dashboard`));
    await expect(page.getByRole("button", { name: "QR check in" }).first()).toBeVisible();
  });
});

test("a wrong password is refused with a clear message", async ({ page }) => {
  await page.goto(`/${SEED.slug}/login`);
  await page.locator("#customer-login-email").fill(SEED.owner);
  await page.locator("#customer-login-password").fill("not-the-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/${SEED.slug}/login`));
});

test("a signed-out visitor is sent to sign in before the dashboard", async ({ page }) => {
  await page.goto(`/${SEED.slug}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${SEED.slug}/login`));
  await expect(page.locator("#customer-login-email")).toBeVisible();
});
