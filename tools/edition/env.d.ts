declare const __BRANCHLAB_BUILD_ID__: string;

declare module "virtual:branchlab-catalogue" {
  const catalogue: import("../../packages/branchlab-core/src/browser/catalogue.ts").CatalogueModule;
  export default catalogue;
}

/** Optional hosted adapters (07 M9): empty or absent leaves each one unconfigured. Public URLs and a publishable key only. */
interface ImportMetaEnv {
  readonly VITE_BRANCHLAB_SHARE_URL?: string;
  readonly VITE_BRANCHLAB_BENCHMARK_URL?: string;
  readonly VITE_BRANCHLAB_VERIFY_URL?: string;
  readonly VITE_BRANCHLAB_PUBLISHABLE_KEY?: string;
}
