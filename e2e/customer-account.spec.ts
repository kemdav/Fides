import { expect, test } from "@playwright/test";
import { createCustomerAccount, E2E_FIXTURE, type CustomerAccount } from "./support/data";
import { signIn } from "./support/session";

let customer: CustomerAccount;

test.beforeAll(async () => {
  customer = await createCustomerAccount();
});

test.afterAll(async () => {
  await customer.cleanup();
});

test("a customer signs in to their own dashboard and cannot open the business dashboard", async ({ page }) => {
  await signIn(page, E2E_FIXTURE.slug, customer.email, customer.password);
  await expect(page).toHaveURL(new RegExp(`/${E2E_FIXTURE.slug}/customer/dashboard`));
  await expect(page.getByRole("heading", { name: "Welcome Back, E2E" })).toBeVisible();

  // the workspace address sends a customer back to their own dashboard, without any staff tools
  await page.goto(`/${E2E_FIXTURE.slug}/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/${E2E_FIXTURE.slug}/customer/dashboard`));
  await expect(page.getByRole("button", { name: "QR check in" })).toHaveCount(0);

  // staff pages still answer not found
  await page.goto(`/${E2E_FIXTURE.slug}/dashboard/appointments`);
  await expect(page.getByText("We can’t find that page")).toBeVisible();
  await expect(page.getByRole("button", { name: "QR check in" })).toHaveCount(0);
});
