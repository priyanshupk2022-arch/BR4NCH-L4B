import { defineConfig, devices } from "@playwright/test";

/**
 * M6 war-room suites (07 M6: test:ops, test:frames). Serves the release build under a renamed
 * project path and drives the real OpsArena war room through its normal controls. Global setup
 * rebuilds dist/ when it does not match the current sources.
 */
const PORT = 4179;

export default defineConfig({
  testDir: "tests/ops",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/ops",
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
