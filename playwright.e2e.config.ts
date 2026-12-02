import { defineConfig, devices } from "@playwright/test";

/**
 * M9 end-to-end suite (07 M9: test:e2e). Two builds behind one static server: the default
 * release (no optional service configured, zero network) under /renamed-project-path/ and the
 * local acceptance deployment under /hosted-acceptance/, wired to an ephemeral database and the
 * actual Deno Edge functions started by the global setup.
 */
const PORT = 4194;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/e2e",
  forbidOnly: true,
  workers: 1,
  reporter: [["list"]],
  timeout: 240_000,
  expect: { timeout: 15_000 },
  globalSetup: "./tests/e2e/global-setup.ts",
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
