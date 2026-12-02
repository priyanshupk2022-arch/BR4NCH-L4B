/**
 * Composition root for the optional adapters (03 §§4–7). Loaded only with the debrief, shared
 * routes, so base play never loads network code. The Maker owns its own BYOK adapter. Each hosted capability is enabled only
 * when its URL is configured at build time; the public default build configures none. The
 * installation secret is created on first hosted use and kept in this tab's memory only.
 */
import { Benchmarks, CapabilityBreaker, HostedShares, adapterConfig, random256 } from "@branchlab/core/adapters";

const config = adapterConfig({
  shareUrl: import.meta.env.VITE_BRANCHLAB_SHARE_URL,
  benchmarkUrl: import.meta.env.VITE_BRANCHLAB_BENCHMARK_URL,
  verifyUrl: import.meta.env.VITE_BRANCHLAB_VERIFY_URL,
  publishableKey: import.meta.env.VITE_BRANCHLAB_PUBLISHABLE_KEY,
});

let secret: string | null = null;
const installSecret = (): string => (secret ??= random256());
const now = () => Date.now();
const fetchImpl = (input: string, init: RequestInit) => fetch(input, init);

export const shares = new HostedShares(new CapabilityBreaker("share", config.share !== null, now), config.share, fetchImpl, installSecret);
export const benchmarks = new Benchmarks(
  new CapabilityBreaker("benchmark", config.benchmark !== null, now),
  new CapabilityBreaker("verify", config.verify !== null, now),
  config.benchmark,
  config.verify,
  fetchImpl,
  installSecret,
);

/** Read capabilities of hosted originals opened in this tab, by root, so a copy can be returned by hosted link. */
export const hostedParents = new Map<string, string>();

/** Identities proposed for publishes in this tab, reused on explicit retry so an indeterminate publish is idempotent. */
export const proposals = new Map<string, { readonly publishId: string; readonly capability: string }>();

export function dateOf(iso: string): string {
  return iso.slice(0, 10);
}

export function untilOf(ms: number): string {
  return new Date(ms).toISOString().slice(11, 16) + " UTC";
}
