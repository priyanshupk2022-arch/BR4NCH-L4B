/**
 * Pure headless engine entry. No React, DOM, storage, timers or network.
 * M1 exposes identity only. Deterministic calculations arrive in M2.
 */
export { CORE_IDENTITY } from "./identity.ts";
export type { CoreIdentity } from "./identity.ts";
