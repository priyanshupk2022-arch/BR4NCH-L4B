import { defineConfig, devices } from "@playwright/test";

/**
 * M7 studio suites (07 M7: test:talk, test:diagnosis). Serves the release build under a renamed
 * project path and drives the real TalkTrack studio and the shared S4 verification through their
 * normal controls. Global setup rebuilds dist/ when it does not match the current sources.
 */
const PORT = 4181;

export default defineConfig({
  testDir: "tests/talk",
  testMatch: /\.spec\.ts$/,
  outputDir: "test-results/talk",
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
