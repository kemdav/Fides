import { expect, test } from "@playwright/test";
import { createApprovedBusiness, type NewBusiness } from "./support/data";
import { signIn } from "./support/session";

let business: NewBusiness;

test.beforeAll(async () => {
  business = await createApprovedBusiness();
});

test.afterAll(async () => {
  await business.cleanup();
});

test("a newly approved owner starts the website setup", async ({ page }) => {
  await signIn(page, business.slug, business.email, business.password);
  await page.goto(`/${business.slug}/dashboard/onboarding`);

  await expect(page.getByRole("heading", { name: "Let's Get Your Website Ready" })).toBeVisible();
  await page.getByRole("button", { name: "Start setup" }).click();
  await expect(page.getByRole("heading", { name: "Brand Identity" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save & continue" })).toBeVisible();

  // leaving keeps the draft and returns to the dashboard
  await page.getByRole("button", { name: "Finish later" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Draft Saved" })).toBeVisible();
});
