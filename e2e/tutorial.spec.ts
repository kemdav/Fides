import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { createCustomerAccount, createTutorialOwner, customerTourProgress, SEED } from "./support/data";
import { overflowsSideways, signIn } from "./support/session";

const home = `/${SEED.slug}`;
const dashboard = `${home}/customer/dashboard`;

async function overlaps(first: Locator, second: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  if (!a || !b) return true;
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test("customer progress does not transfer between accounts in the same browser", async ({ page, context }) => {
  const first = await createCustomerAccount();
  try {
    const second = await createCustomerAccount();
    try {
      await signIn(page, SEED.slug, first.email, first.password);
      await page.goto(dashboard);
      expect((await page.request.get("/api/account-photo?audience=customer&v=0")).status()).toBe(204);
      await page.getByRole("button", { name: "How booking works" }).click();
      const dialog = page.getByRole("dialog");
      for (const title of ["Your upcoming visits", "Browse services", "Manage your bookings"]) {
        await dialog.getByRole("button", { name: "Next", exact: true }).click();
        await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
      }
      await expect.poll(() => customerTourProgress(first.profileId)).toEqual([
        { tour_key: "booking", step: 3, status: "in_progress" },
      ]);
      await expect.poll(() => overlaps(dialog, page.locator('[data-tour="booking-list"]'))).toBe(false);
      await expect(page.locator('[data-tour-spotlight="booking-list"]')).toBeVisible();
      await page.goto(dashboard);
      await expect(page.locator("#customer-main").getByRole("region", { name: "Booking guide" })).toContainText("Step 4 of 5");

      // switch the active session without clearing origin storage
      await page.evaluate((slug) => {
        localStorage.setItem(`fides:customer-booking-tour:${slug}`, "3");
        localStorage.setItem(`fides:storefront-tour:${slug}`, "done");
        localStorage.setItem(`fides:guest-storefront-tour:v2:${slug}`, "4");
      }, SEED.slug);
      await context.clearCookies();
      await signIn(page, SEED.slug, second.email, second.password);
      await page.goto(dashboard);
      await expect(page.getByRole("region", { name: "Booking guide" })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Manage your bookings" })).toHaveCount(0);
      await page.goto(home);
      await expect(page.getByRole("button", { name: "Quick tour: How booking works" })).toBeVisible();
      expect(await customerTourProgress(second.profileId)).toEqual([]);

      await context.clearCookies();
      await signIn(page, SEED.slug, first.email, first.password);
      await page.goto(dashboard);
      await expect(page.getByRole("region", { name: "Booking guide" })).toContainText("Step 4 of 5");
    } finally {
      await second.cleanup();
    }
  } finally {
    await first.cleanup();
  }
});

test("the guest booking step frames the stepper and leaves Continue clear", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(home);
  await page.getByRole("button", { name: "Quick tour: How booking works" }).click();
  const dialog = page.getByRole("dialog");
  for (const title of ["Ready to book?", "See what is on offer", "Browse every service", "Or book as a guest"]) {
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
  }
  await expect(page.getByRole("list", { name: "Booking steps" })).toBeInViewport();
  await expect(page.locator('[data-tour-spotlight="booking-steps"]')).toBeVisible();
  await expect.poll(() => overlaps(dialog, page.getByRole("list", { name: "Booking steps" }))).toBe(false);
  await expect.poll(() => overlaps(dialog, page.getByRole("button", { name: "Continue", exact: true }))).toBe(false);
});

test("the branding spotlight stays inside the viewport when resized", async ({ page }) => {
  const owner = await createTutorialOwner();
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, SEED.slug, owner.email, owner.password);
    await page.goto(`${home}/dashboard/settings/website`);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Brand your website/)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(async () => {
      const box = await dialog.boundingBox();
      return Boolean(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844);
    }).toBe(true);
    expect(await overflowsSideways(page)).toBe(false);
    await dialog.getByRole("button", { name: "Close branding guide" }).click();

    await page.evaluate(() => { window.open = () => null; });
    await page.getByRole("button", { name: "Preview website", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Website Preview" })).toBeVisible();

    // a normal browser can still open the full preview with its own draft snapshot
    await page.reload();
    const opened = page.waitForEvent("popup");
    await page.getByRole("button", { name: "Preview website", exact: true }).click();
    const preview = await opened;
    await preview.waitForURL("**/website-settings/preview");
    const photo = preview.locator("h3").filter({ hasText: "Signature haircut" })
      .locator("xpath=../..").locator("img");
    await expect(photo).toHaveAttribute("src", /Salon%20Service|Salon%2520Service/);
    await preview.evaluate(() => {
      const key = "fides.website-preview";
      const snapshot: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (!snapshot || typeof snapshot !== "object" || !("services" in snapshot) || !Array.isArray(snapshot.services)) {
        throw new Error("missing full-preview snapshot");
      }
      const service: unknown = snapshot.services[0];
      if (!service || typeof service !== "object") throw new Error("missing preview service");
      // use a different local image as the configured upload without changing the seeded service
      Object.assign(service, { imageUrl: "/images/storefront/hero%20Image.png" });
      sessionStorage.setItem(key, JSON.stringify(snapshot));
    });
    await preview.reload();
    await expect(photo).toHaveAttribute("src", /hero%20Image|hero%2520Image/);
    await preview.close();
  } finally {
    await owner.cleanup();
  }
});
