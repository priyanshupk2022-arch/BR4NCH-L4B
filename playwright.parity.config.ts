import { defineConfig, devices } from "@playwright/test";

/** V1 browser-worker parity. Offline: every page request is routed and nothing reaches the network. */
const requested = (process.env["BRANCHLAB_PARITY_BROWSERS"] ?? process.env["BRANCHLAB_BROWSERS"] ?? "chromium").split(",").map((name) => name.trim());
const catalogue = {
  chromium: devices["Desktop Chrome"],
  firefox: devices["Desktop Firefox"],
  webkit: devices["Desktop Safari"],
} as const;

export default defineConfig({
  testDir: "tests/parity-browser",
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 120_000,
  projects: requested.map((name) => {
    if (name !== "chromium" && name !== "firefox" && name !== "webkit") {
      throw new Error(`Unknown BRANCHLAB_BROWSERS entry "${name}". Use chromium, firefox or webkit.`);
    }
    return { name, use: catalogue[name] };
  }),
});
