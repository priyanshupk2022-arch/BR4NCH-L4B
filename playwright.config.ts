import { defineConfig, devices } from "@playwright/test";

const requested = (process.env["BRANCHLAB_BROWSERS"] ?? "chromium").split(",").map((name) => name.trim());
const catalogue = {
  chromium: devices["Desktop Chrome"],
  firefox: devices["Desktop Firefox"],
  webkit: devices["Desktop Safari"],
} as const;

export default defineConfig({
  testDir: "tests/bootstrap",
  forbidOnly: true,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:4173" },
  webServer: {
    command: "node tools/qa/serve.mjs",
    url: "http://127.0.0.1:4173/healthz",
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: requested.map((name) => {
    if (name !== "chromium" && name !== "firefox" && name !== "webkit") {
      throw new Error(`Unknown BRANCHLAB_BROWSERS entry "${name}". Use chromium, firefox or webkit.`);
    }
    return { name, use: catalogue[name] };
  }),
});
