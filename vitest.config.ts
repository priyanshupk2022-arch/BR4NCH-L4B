import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __BRANCHLAB_BUILD_ID__: JSON.stringify("test") },
  esbuild: { jsx: "automatic" },
  test: { include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"], passWithNoTests: false },
});
