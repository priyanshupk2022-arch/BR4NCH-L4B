export interface CoreIdentity {
  readonly package: string;
  readonly version: string;
  readonly milestone: string;
}

export const CORE_IDENTITY: CoreIdentity = {
  package: "@branchlab/core",
  version: "0.1.0",
  milestone: "M2 deterministic engine",
};
