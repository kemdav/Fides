import { expect, test } from "@playwright/test";
import { E2E_FIXTURE } from "./support/data";
import { overflowsSideways, withWorkspaceOwner } from "./support/session";

// the smallest phone width the screens are checked at, see docs/FRONTEND.md
test.use({ viewport: { width: 390, height: 844 } });

const publicPages = [
  `/${E2E_FIXTURE.slug}`,
  `/${E2E_FIXTURE.slug}/book?service=${E2E_FIXTURE.haircutServiceId}`,
  `/${E2E_FIXTURE.slug}/login`,
  "/",
  "/contact",
  "/request-account",
  "/help",
  "/privacy",
  "/terms",
];

const dashboardPages = [
  `/${E2E_FIXTURE.slug}/dashboard`,
  `/${E2E_FIXTURE.slug}/dashboard/appointments`,
  `/${E2E_FIXTURE.slug}/dashboard/customers`,
  `/${E2E_FIXTURE.slug}/dashboard/services`,
  `/${E2E_FIXTURE.slug}/dashboard/staff`,
  `/${E2E_FIXTURE.slug}/dashboard/payments`,
];

test("public pages fit a 390px screen", async ({ page }) => {
  const wide: string[] = [];
  for (const path of publicPages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(400);
    if (await overflowsSideways(page)) wide.push(path);
    if (path === `/${E2E_FIXTURE.slug}`) {
      const tourButton = page.getByRole("button", { name: /Quick tour:/ });
      const [buttonBox, circleBox] = await Promise.all([
        tourButton.boundingBox(),
        tourButton.locator("span").first().boundingBox(),
      ]);
      expect(buttonBox).not.toBeNull();
      expect(circleBox).not.toBeNull();
      if (buttonBox && circleBox) {
        expect(circleBox.y).toBeGreaterThanOrEqual(buttonBox.y - 0.5);
        expect(circleBox.y + circleBox.height).toBeLessThanOrEqual(buttonBox.y + buttonBox.height + 0.5);
      }
    }
  }
  expect(wide).toEqual([]);
});

test("dashboard pages fit a 390px screen", async ({ page }) => {
  await withWorkspaceOwner(page, async () => {
    const wide: string[] = [];
    for (const path of dashboardPages) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBeLessThan(400);
      if (await overflowsSideways(page)) wide.push(path);
    }
    expect(wide).toEqual([]);
  });
});
