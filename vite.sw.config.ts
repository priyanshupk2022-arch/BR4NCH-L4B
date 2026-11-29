import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = dirname(fileURLToPath(import.meta.url));

/**
 * The offline-preparation service worker as one classic script at `dist/sw.js`, so its scope is
 * the installation base (03 §8 "repository-scoped service worker"). Built after the site.
 */
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "es2022",
    copyPublicDir: false,
    lib: {
      entry: join(root, "packages", "branchlab-core", "src", "browser", "sw-entry.ts"),
      formats: ["iife"],
      name: "BranchLabOffline",
      fileName: () => "sw.js",
    },
  },
});
