/**
 * Narrow HTTPS exchange for the optional gateway (03 §2 "narrow HTTPS adapters"). No cookies,
 * no referrer, no redirects, no cache, bounded response size. The installation secret travels
 * only in its application header; capabilities travel only in the JSON body.
 */
import { INSTALL_HEADER } from "../cloud/limits.ts";
import type { Exchange } from "./breaker.ts";
import { ServiceError } from "./breaker.ts";

export const MAX_RESPONSE_BYTES = 160 * 1024;

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface Endpoint {
  readonly url: string;
  /** Publishable project key, when the deployment requires one. Never a secret. */
  readonly publishableKey: string | null;
}

async function boundedText(response: Response, limit: number): Promise<string> {
  if (response.body === null) return "";
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new ServiceError(`the response exceeds ${String(limit)} bytes`);
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(out);
}

export function exchangeJson(fetchImpl: FetchLike, endpoint: Endpoint, installSecret: string, body: string) {
  return async (signal: AbortSignal): Promise<Exchange> => {
    const headers: Record<string, string> = { "content-type": "application/json", [INSTALL_HEADER]: installSecret };
    if (endpoint.publishableKey !== null) headers["apikey"] = endpoint.publishableKey;
    const response = await fetchImpl(endpoint.url, {
      method: "POST", headers, body, signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", mode: "cors",
    });
    const text = await boundedText(response, MAX_RESPONSE_BYTES);
    let parsed: unknown = null;
    if (text.length > 0) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        throw new ServiceError("the service returned malformed JSON");
      }
    }
    return { status: response.status, body: parsed, retryAfter: response.headers.get("retry-after") };
  };
}

/** Lowercase base64url without padding. */
export function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A fresh random 256-bit value from Web Crypto (capabilities and the installation secret). */
export function random256(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
