import { defineConfig, devices } from "@playwright/test";

/**
 * M9 release browser suites (07 M9: test:compat, test:first-use) on the default release build
 * under a renamed project path, with no optional service configured.
 */
const PORT = 4196;

export default defineConfig({
  testDir: "tests/release",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/release",
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 120_000,
  expect: { timeout: 15_000 },
  globalSetup: "./tests/local/global-setup.ts",
  use: { baseURL: `http://127.0.0.1:${String(PORT)}`, acceptDownloads: true },
  webServer: {
    command: "node tools/qa/serve.mjs",
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${String(PORT)}/healthz`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
