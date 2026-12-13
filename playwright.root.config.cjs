const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "root-app.spec.js",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["github"], ["html", { outputFolder: "root-playwright-report", open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "allow"
  },
  webServer: {
    command: "NODE_ENV=production QENGINE_UNIVERSAL_DNA_ENABLED=true QENGINE_AGENT_API_KEY=qengine-playwright-test-token-0123456789 AI_PROVIDER=openai OPENAI_API_KEY=qengine-test-only-not-a-real-key REQUIRE_SHARED_RATE_LIMIT=false node --import tsx --import ./tests/mock-openai-provider.mjs server.ts",
    url: "http://127.0.0.1:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  }
});
