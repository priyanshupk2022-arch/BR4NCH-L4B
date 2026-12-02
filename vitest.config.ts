import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __BRANCHLAB_BUILD_ID__: JSON.stringify("test") },
  esbuild: { jsx: "automatic" },
  test: {
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    passWithNoTests: false,
    // The export documents embed the token and export sheets as `?raw` text, exactly as the build does.
    css: { include: [/packages\/branchlab-core\/src\/(ui\/tokens|browser\/export\/export)\.css/] },
  },
});
