import { defineConfig, devices } from "@playwright/test";

/**
 * M5 local-first suites (07 M5: test:storage, test:daily, test:offline, test:packs). Serves the
 * release build under a renamed project path so stores, workers and downloads resolve relative
 * to the installation base. Global setup rebuilds dist/ when it does not match the sources.
 * Storage failures are injected only at the browser storage boundary (IndexedDB) by init scripts.
 */
const PORT = 4177;

export default defineConfig({
  testDir: "tests/local",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/local",
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 90_000,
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
