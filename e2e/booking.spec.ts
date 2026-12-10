import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { bookingStatusFor, removeCustomersByEmail, SEED } from "./support/data";

const email = `e2e-guest-${randomUUID().slice(0, 8)}@example.test`;

test.afterAll(async () => {
  await removeCustomersByEmail(email);
});

// picks the first open day that still has a free time, looking a few months ahead
async function pickFirstFreeSlot(page: Page): Promise<void> {
  const days = page.getByRole("button", { name: /^\w+day, \w+ \d{1,2}, \d{4}$/ });
  const times = page.getByRole("button", { name: /^\d{1,2}:\d{2} [AP]M$/ });
  for (let month = 0; month < 3; month += 1) {
    const total = await days.count();
    for (let index = 0; index < total; index += 1) {
      const day = days.nth(index);
      if (await day.isDisabled()) continue;
      await day.click();
      const time = times.first();
      try {
        await time.waitFor({ state: "visible", timeout: 3_000 });
      } catch {
        continue;
      }
      await time.click();
      return;
    }
    await page.getByRole("button", { name: "Next month" }).click();
  }
  throw new Error("no free time in the next three months");
}

test("a guest books a service through all four steps", async ({ page }) => {
  await page.goto(`/${SEED.slug}/book?service=${SEED.haircutServiceId}`);

  // 1 service, chosen through the link
  await page.getByRole("button", { name: "Continue" }).click();
  // 2 staff
  await expect(page.getByRole("radio", { name: /Any available staff member/ })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  // 3 date and time
  await expect(page.getByRole("heading", { name: "Choose a date and time" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review appointment" })).toBeDisabled();
  await pickFirstFreeSlot(page);
  await page.getByRole("button", { name: "Review appointment" }).click();
  // 4 review and confirm
  await expect(page.getByRole("heading", { name: "Review your appointment" })).toBeVisible();
  await page.getByLabel("Full name").fill("E2E Guest");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Mobile number").fill("09171234567");
  await page.getByRole("button", { name: "Confirm booking" }).click();

  await expect(page.getByRole("heading", { name: "Booking Request Received" })).toBeVisible();
  // new online bookings wait for the business to confirm them
  expect(await bookingStatusFor(email)).toBe("pending_approval");
});
