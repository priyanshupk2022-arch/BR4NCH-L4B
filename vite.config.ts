import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { branchlabCatalogue } from "./tools/catalogue/vite-plugin.ts";

const root = dirname(fileURLToPath(import.meta.url));
/**
 * Two outputs from one source tree (03 §§8–9): the hosted site is ES modules with the seats,
 * debrief, exports and scenario data in on-demand chunks (entry JS ≤ 200 KiB gzip); the portable
 * pass is one IIFE with every dynamic import inlined, which tools/edition/portable.mjs embeds in
 * dist/offline/branchlab.html so the file stays self-contained.
 */
const portable = process.env["BRANCHLAB_TARGET"] === "portable";

export default defineConfig({
  base: "./",
  // Zero-edit discovery of scenarios/*.scenario.json; BRANCHLAB_SCENARIOS_DIR points a disposable trial elsewhere.
  plugins: [branchlabCatalogue({ root, dir: process.env["BRANCHLAB_SCENARIOS_DIR"] })],
  define: {
    __BRANCHLAB_BUILD_ID__: JSON.stringify(process.env["BRANCHLAB_BUILD_ID"] ?? "dev"),
  },
  esbuild: { jsx: "automatic" },
  build: {
    outDir: portable ? "dist-portable" : "dist",
    emptyOutDir: true,
    target: "es2022",
    cssCodeSplit: false,
    modulePreload: false,
    // The portable IIFE carries every chunk in one file by design.
    chunkSizeWarningLimit: portable ? 4096 : 1024,
    rollupOptions: {
      output: portable
        ? { format: "iife", inlineDynamicImports: true }
        : { format: "es", entryFileNames: "assets/[name]-[hash].js", chunkFileNames: "assets/[name]-[hash].js" },
    },
  },
});
