import { expect, test } from "@playwright/test";
import { SEED } from "./support/data";
import { overflowsSideways, withWorkspaceOwner } from "./support/session";

// the smallest phone width the screens are checked at, see docs/FRONTEND.md
test.use({ viewport: { width: 390, height: 844 } });

const publicPages = [
  `/${SEED.slug}`,
  `/${SEED.slug}/book?service=${SEED.haircutServiceId}`,
  `/${SEED.slug}/login`,
  "/",
  "/contact",
  "/request-account",
  "/help",
  "/privacy",
  "/terms",
];

const dashboardPages = [
  `/${SEED.slug}/dashboard`,
  `/${SEED.slug}/dashboard/appointments`,
  `/${SEED.slug}/dashboard/customers`,
  `/${SEED.slug}/dashboard/services`,
  `/${SEED.slug}/dashboard/staff`,
  `/${SEED.slug}/dashboard/payments`,
];

test("public pages fit a 390px screen", async ({ page }) => {
  const wide: string[] = [];
  for (const path of publicPages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(400);
    if (await overflowsSideways(page)) wide.push(path);
    if (path === `/${SEED.slug}`) {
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
