import { expect, test, type Page } from "@playwright/test";
import { applicationStatus, createPendingApplication, createPlatformAdmin, createWorkspaceOwner } from "./support/data";

async function adminSignIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/admin/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("an administrator approves a business through the review checklist and the confirm dialog", async ({ page }) => {
  const admin = await createPlatformAdmin();
  const application = await createPendingApplication();
  try {
    await adminSignIn(page, admin.email, admin.password);
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto(`/admin/verification?submission=${application.applicationId}`);
    await expect(page.getByRole("heading", { name: application.business })).toBeVisible();

    const approve = page.getByRole("button", { name: "Approve business" });
    // the button stays off until every check is ticked
    await expect(approve).toBeDisabled();
    for (const label of ["Business name matches the permit", "Permit is valid and legible", "Owner identity matches the registration"]) {
      await page.getByLabel(label).check();
    }
    await approve.click();

    await expect(page.getByText("Approve business?")).toBeVisible();
    await page.getByRole("button", { name: "Confirm approval" }).click();

    await expect.poll(() => applicationStatus(application.applicationId)).toBe("approved");
  } finally {
    await application.cleanup();
    await admin.cleanup();
  }
});

test("a business account at the admin sign-in is told it is not an administrator", async ({ page }) => {
  const owner = await createWorkspaceOwner();
  try {
    await adminSignIn(page, owner.email, owner.password);
    await expect(page.getByText("This account is not an administrator")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  } finally {
    await owner.cleanup();
  }
});

test("a wrong password at the admin sign-in gets the generic message", async ({ page }) => {
  await adminSignIn(page, "nobody@example.test", "not-the-password-1");
  await expect(page.getByText("Email or password is incorrect")).toBeVisible();
});
