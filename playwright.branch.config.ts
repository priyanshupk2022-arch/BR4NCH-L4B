import { defineConfig, devices } from "@playwright/test";

/**
 * M8 branch, comparison and export suites (07 M8: test:branch, test:exports). Serves the release
 * build under a renamed project path and drives both seats, the S5 debrief, the S6 reader and the
 * exported documents through their normal controls. Global setup rebuilds dist/ when stale.
 */
const PORT = 4183;

export default defineConfig({
  testDir: "tests/branch",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/branch",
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
