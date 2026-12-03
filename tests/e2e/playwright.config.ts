import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  outputDir: "../../reports/playwright/results",
  reporter: [["list"], ["html", { outputFolder: "../../reports/playwright/html", open: "never" }], ["json", { outputFile: "../../reports/playwright/results.json" }]],
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: process.env.WEB_URL ?? "http://localhost:3000", trace: "retain-on-failure", screenshot: "only-on-failure" },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
