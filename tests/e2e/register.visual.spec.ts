import { test, expect } from "@playwright/test";

test("register page looks right", async ({ page }) => {
  await page.goto("/register");
  await expect(page).toHaveScreenshot("register.png", { fullPage: true });
});
