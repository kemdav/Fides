import { expect, type Page } from "@playwright/test";
import { createWorkspaceOwner, E2E_FIXTURE } from "./data";

// the same sign-in form serves staff and customers on every business address
export async function signIn(page: Page, slug: string, email: string, password: string): Promise<void> {
  await page.goto(`/${slug}/login`);
  await page.locator("#customer-login-email").fill(email);
  await page.locator("#customer-login-password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login(\?|$)/);
}

/** a disposable owner keeps workspace tests isolated from static accounts and mfa settings */
export async function withWorkspaceOwner(page: Page, run: () => Promise<void>): Promise<void> {
  const owner = await createWorkspaceOwner();
  try {
    await signIn(page, E2E_FIXTURE.slug, owner.email, owner.password);
    await run();
  } finally {
    await owner.cleanup();
  }
}

// true when the page is wider than the screen, which means sideways scrolling on a phone
export async function overflowsSideways(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
}
