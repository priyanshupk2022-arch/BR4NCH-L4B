import { defineConfig, devices } from "@playwright/test";

/**
 * M9 BYOK Maker suite (07 V8: test:maker). The default release build under a renamed path; the
 * provider origin is intercepted so CI needs no credential, and every other request is recorded.
 */
const PORT = 4195;

export default defineConfig({
  testDir: "tests/maker",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/maker",
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 180_000,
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
