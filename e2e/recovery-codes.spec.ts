import { expect, test } from "@playwright/test";
import { createWorkspaceOwner, E2E_FIXTURE } from "./support/data";
import { signIn } from "./support/session";
import { totpCode } from "./support/totp";

test("an owner who lost the authenticator app signs in with a recovery code, once", async ({ page }) => {
  const owner = await createWorkspaceOwner();
  try {
    await signIn(page, E2E_FIXTURE.slug, owner.email, owner.password);
    await page.goto(`/${E2E_FIXTURE.slug}/dashboard/account`);

    await page.getByRole("button", { name: "Set up" }).click();
    const setup = page.getByRole("dialog");
    // the key for typing by hand is shown on the first step
    const secret = (await setup.locator(".select-all").first().innerText()).replace(/\s/g, "");
    await setup.getByRole("button", { name: "Next" }).click();
    await setup.getByRole("textbox", { name: "Digit 1 of 6" }).focus();
    await page.keyboard.type(totpCode(secret));

    const codes = page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem");
    await expect(codes).toHaveCount(10);
    const first = (await codes.first().innerText()).trim();
    await page.getByRole("button", { name: "I've saved them" }).click();
    await expect(page.getByText("9 of 10 recovery codes left").or(page.getByText("10 of 10 recovery codes left"))).toBeVisible();

    // a fresh browser session has to prove the second step
    await page.context().clearCookies();
    const attempt = async (code: string): Promise<void> => {
      await page.goto(`/${E2E_FIXTURE.slug}/login`);
      await page.locator("#customer-login-email").fill(owner.email);
      await page.locator("#customer-login-password").fill(owner.password);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.getByRole("button", { name: "Lost your app? Use a recovery code" }).click();
      await page.getByLabel("Recovery code").fill(code);
      await page.getByRole("button", { name: "Verify and sign in" }).click();
    };

    await attempt(first);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.context().clearCookies();
    await attempt(first);
    await expect(page.getByText("That recovery code is not right or was already used.")).toBeVisible();
  } finally {
    await owner.cleanup();
  }
});
