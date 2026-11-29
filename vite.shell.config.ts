import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/**
 * QA shell build (07 M4): the seven screens from labelled visual fixtures, relative base so it
 * runs under any renamed directory, one IIFE so tools/edition/portable.mjs can make a single
 * offline test file. Output dist-shell/ is separate from the release dist/.
 */
const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: join(root, "tools", "qa", "browser"),
  base: "./",
  publicDir: false,
  define: {
    __BRANCHLAB_BUILD_ID__: JSON.stringify(process.env["BRANCHLAB_BUILD_ID"] ?? "dev"),
  },
  esbuild: { jsx: "automatic" },
  server: { fs: { allow: [root] } },
  build: {
    outDir: join(root, "dist-shell"),
    emptyOutDir: true,
    target: "es2022",
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 2048,
    rollupOptions: {
      input: join(root, "tools", "qa", "browser", "index.html"),
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
