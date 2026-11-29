import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { branchlabCatalogue } from "./tools/catalogue/vite-plugin.ts";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: "./",
  // Zero-edit discovery of scenarios/*.scenario.json; BRANCHLAB_SCENARIOS_DIR points a disposable trial elsewhere.
  plugins: [branchlabCatalogue({ root, dir: process.env["BRANCHLAB_SCENARIOS_DIR"] })],
  define: {
    __BRANCHLAB_BUILD_ID__: JSON.stringify(process.env["BRANCHLAB_BUILD_ID"] ?? "dev"),
  },
  esbuild: { jsx: "automatic" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2022",
    cssCodeSplit: false,
    modulePreload: false,
    // One self-contained IIFE carries both seats, the engine and the admitted scenario text by design.
    chunkSizeWarningLimit: 1024,
    rollupOptions: {
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
