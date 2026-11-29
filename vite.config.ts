import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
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
    rollupOptions: {
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});
