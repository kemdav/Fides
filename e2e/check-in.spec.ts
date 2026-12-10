import { expect, test } from "@playwright/test";
import { appointmentStatus, createConfirmedAppointment, removeCustomer, SEED, type ConfirmedAppointment } from "./support/data";
import { signIn } from "./support/session";

let booking: ConfirmedAppointment;

test.beforeAll(async () => {
  booking = await createConfirmedAppointment();
});

test.afterAll(async () => {
  await removeCustomer(booking.customerId);
});

test("the front desk checks a customer in with their code", async ({ page }) => {
  await signIn(page, SEED.slug, SEED.owner, SEED.password);
  await page.goto(`/${SEED.slug}/dashboard/appointments`);

  await page.getByRole("button", { name: "QR check in" }).click();
  const scanner = page.getByRole("dialog", { name: "QR Check In" });
  await scanner.getByLabel("Appointment check-in code").fill(booking.appointmentId);
  await scanner.getByRole("button", { name: "Verify code" }).click();

  await page.getByRole("button", { name: "Confirm check in" }).click();
  await expect(page.getByText("Appointment checked in successfully.")).toBeVisible();
  await expect.poll(() => appointmentStatus(booking.appointmentId)).toBe("checked_in");

  // the same code cannot be used twice
  await page.getByRole("button", { name: "Check in another appointment" }).click();
  await scanner.getByLabel("Appointment check-in code").fill(booking.appointmentId);
  await scanner.getByRole("button", { name: "Verify code" }).click();
  await expect(page.getByText("Couldn’t Check In")).toBeVisible();
});
