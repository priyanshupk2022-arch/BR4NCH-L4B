declare const __BRANCHLAB_BUILD_ID__: string;

declare module "virtual:branchlab-catalogue" {
  const catalogue: import("../../packages/branchlab-core/src/browser/catalogue.ts").CatalogueModule;
  export default catalogue;
}
