import { expect, test } from "@playwright/test";

test("renders the primary explorer regions", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator('[data-test-id="directory-tree"]')).toBeVisible();
  await expect(page.locator('[data-test-id="breadcrumbs"]')).toBeVisible();
  await expect(page.locator('[data-test-id="file-list-view"]')).toBeVisible();
  await expect(page.locator('[data-test-id="preview-panel"]')).toBeVisible();
});
