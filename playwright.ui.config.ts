import { defineConfig, devices } from "@playwright/test";

/**
 * M4 UI suite (07 M4: test:visual, test:contrast, test:break-ui). Serves the release build at
 * /renamed-project-path/ and the QA shell at /renamed-qa-shell/ from one local server. Chromium
 * only: the rendered-font assertion reads Chromium's DevTools protocol. Global setup rebuilds
 * either output when it does not match the current sources.
 */
const PORT = 4175;

export default defineConfig({
  testDir: "tests/ui",
  outputDir: "test-results/ui",
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 90_000,
  expect: { timeout: 10_000 },
  globalSetup: "./tests/ui/global-setup.ts",
  use: { baseURL: `http://127.0.0.1:${String(PORT)}` },
  webServer: {
    command: "node tools/qa/serve.mjs",
    env: { PORT: String(PORT) },
    url: `http://127.0.0.1:${String(PORT)}/healthz`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
