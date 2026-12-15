const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testIgnore: ["firestore-rules.test.mjs", "asset-store.spec.js"],
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["github"], ["html", { outputFolder: "root-playwright-report", open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "allow"
  },
  projects: [
    {
      name: "root-mobile",
      testMatch: ["root-app.spec.js", "root-ui-audit.spec.js"],
      use: { ...devices["Pixel 7"] }
    },
    {
      name: "root-desktop-ui-audit",
      testMatch: "root-ui-audit.spec.js",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: "NODE_ENV=production bun server.ts",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
