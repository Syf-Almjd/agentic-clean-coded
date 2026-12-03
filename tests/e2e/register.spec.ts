import { test, expect } from "@playwright/test";
import { API, uniqueEmail, waitForEmail } from "./helpers";

test.describe("registration", () => {
  test("a new user registers, sees confirmation and gets a welcome email", async ({ page }) => {
    const email = uniqueEmail();
    await page.goto("/register");
    await page.getByLabel("Name").fill("Dana");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("long-enough-pw");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("main").getByRole("status")).toContainText(`Welcome, Dana`);
    expect((await waitForEmail(email)).Subject).toBe("Welcome, Dana");
  });

  test("shows a clear error for a duplicate email", async ({ page, request }) => {
    const email = uniqueEmail();
    await request.post(`${API}/identity/register`, { data: { email, password: "long-enough-pw", name: "X" } });
    await page.goto("/register");
    await page.getByLabel("Name").fill("X");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("long-enough-pw");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("already registered");
  });

  test("blocks a short password before calling the API", async ({ page }) => {
    let called = false;
    page.on("request", (r) => { if (r.url().includes("/identity/register")) called = true; });
    await page.goto("/register");
    await page.getByLabel("Name").fill("X");
    await page.getByLabel("Email").fill(uniqueEmail());
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    expect(called).toBe(false);
  });
});
