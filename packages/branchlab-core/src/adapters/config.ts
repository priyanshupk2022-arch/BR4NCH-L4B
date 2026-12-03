/**
 * Explicit, independent adapter enablement (07 M9 "default disabled"). The composition root
 * passes the deployment's build-time values; an empty value leaves that capability unconfigured
 * and the product fully playable. Only public function URLs and a publishable key can appear
 * here, never a secret.
 */
import type { Endpoint } from "./http.ts";

export interface AdapterConfig {
  readonly share: Endpoint | null;
  readonly benchmark: Endpoint | null;
  readonly verify: Endpoint | null;
}

export interface RawConfig {
  readonly shareUrl?: string | undefined;
  readonly benchmarkUrl?: string | undefined;
  readonly verifyUrl?: string | undefined;
  readonly publishableKey?: string | undefined;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

function endpoint(name: string, url: string | undefined, key: string | null): Endpoint | null {
  if (url === undefined || url.trim() === "") return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch (error) {
    if (error instanceof TypeError) throw new ConfigError(`${name} is not a URL`);
    throw error;
  }
  const loopback = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
  if (parsed.protocol !== "https:" && !(loopback && parsed.protocol === "http:")) throw new ConfigError(`${name} must use HTTPS`);
  if (parsed.search !== "" || parsed.hash !== "" || parsed.username !== "" || parsed.password !== "") throw new ConfigError(`${name} must be a plain function URL`);
  return { url: parsed.href, publishableKey: key };
}

export function adapterConfig(raw: RawConfig): AdapterConfig {
  const key = raw.publishableKey === undefined || raw.publishableKey.trim() === "" ? null : raw.publishableKey.trim();
  return {
    share: endpoint("share URL", raw.shareUrl, key),
    benchmark: endpoint("benchmark URL", raw.benchmarkUrl, key),
    verify: endpoint("verify URL", raw.verifyUrl, key),
  };
}
