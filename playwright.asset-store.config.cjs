const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "asset-store.spec.js",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["github"], ["html", { outputFolder: "asset-store-playwright-report", open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4174",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block"
  },
  webServer: {
    command: "bunx vite --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174/tests/asset-store-harness.html",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
