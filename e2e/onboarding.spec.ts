import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { addService, createApprovedBusiness, E2E_FIXTURE, websiteState, type NewBusiness } from "./support/data";
import { signIn } from "./support/session";

let business: NewBusiness;

test.beforeAll(async () => {
  business = await createApprovedBusiness();
  // a website needs at least one bookable service before it can go live
  await addService(business.tenantId);
});

test.afterAll(async () => {
  await business.cleanup();
});

// a 1x1 png, enough for the upload checks (type and size)
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function upload(page: Page, label: string, name: string): Promise<void> {
  await page.locator(`input[type=file][aria-label="${label}"]`).setInputFiles({ name, mimeType: "image/png", buffer: pixel });
  await expect(page.getByRole("img", { name: label })).toBeVisible();
}

async function saveAndContinue(page: Page, next: string): Promise<void> {
  await page.getByRole("button", { name: "Save & continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: next })).toBeVisible();
}

test("a newly approved owner sets up and publishes their website", async ({ page }) => {
  const address = `e2e-${randomUUID().slice(0, 8)}`;
  const headline = "Fresh cuts, calm afternoons";

  await signIn(page, business.slug, business.email, business.password);
  await page.goto(`/${business.slug}/dashboard/onboarding`);
  await expect(page.getByRole("heading", { name: "Let's Get Your Website Ready" })).toBeVisible();
  await page.getByRole("button", { name: "Start setup" }).click();

  // 1 brand identity
  await expect(page.getByRole("heading", { level: 1, name: "Brand Identity" })).toBeVisible();
  await page.getByLabel("Business display name").fill("E2E Studio");
  await upload(page, "Business logo", "logo.png");
  await saveAndContinue(page, "Homepage Content");

  // 2 homepage
  await page.getByLabel("Headline").fill(headline);
  await upload(page, "Cover photo", "cover.png");
  await saveAndContinue(page, "Business Information");

  // 3 business details
  await page.getByLabel("Business email").fill("hello@e2e-studio.example.test");
  await page.getByLabel("Phone number").fill("+63 917 000 1234");
  await saveAndContinue(page, "Website Address");

  // 4 address, checked against the database before it can be confirmed
  await page.getByLabel("Fides subdomain").fill(address);
  await expect(page.getByText("Address is available")).toBeVisible();
  await page.getByRole("button", { name: "Confirm address" }).click();
  await expect(page.getByText("Address confirmed")).toBeVisible();
  await saveAndContinue(page, "Search & Sharing");

  // 5 search and sharing is optional
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Preview & Publish" })).toBeVisible();

  // 6 publish
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Publish Your First Website?" })).toBeVisible();
  await page.getByRole("button", { name: "Publish website" }).click();
  await expect(page.getByRole("heading", { name: "Your Website Is Live" })).toBeVisible();

  // the business now lives at the chosen address and is public
  await expect.poll(() => websiteState(business.tenantId)).toEqual({ slug: address, published: true });
  await page.goto(`/${address}`);
  await expect(page.getByText(headline)).toBeVisible();
});

test("a taken address cannot be confirmed", async ({ page }) => {
  // the first test published this business, so use a fresh one
  const other = await createApprovedBusiness();
  try {
    await signIn(page, other.slug, other.email, other.password);
    await page.goto(`/${other.slug}/dashboard/onboarding?step=branding`);
    await page.getByRole("button", { name: "Website Address" }).click();
    await page.getByLabel("Fides subdomain").fill(E2E_FIXTURE.slug);
    await expect(page.getByText("This website address is already taken. Try another.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirm address" })).toBeDisabled();
  } finally {
    await other.cleanup();
  }
});
