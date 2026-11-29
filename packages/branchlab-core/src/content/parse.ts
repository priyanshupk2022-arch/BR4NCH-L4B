/**
 * Strict scenario parsing (04 §1 canonical bytes, §9 closed vocabulary). The content
 * identity is SHA-256 of the full JCS document, including witnesses and notices.
 */
import { CanonicalError, hashJson, parseCanonicalJson } from "../contracts/canonical.ts";
import type { Json } from "../contracts/canonical.ts";
import { DecodeError, scenario } from "../contracts/decode.ts";
import type { Scenario } from "../contracts/scenario.ts";

export const MAX_SCENARIO_BYTES = 256 * 1024;
export const MAX_SCENARIO_DEPTH = 32;

export interface Parsed {
  readonly doc: Scenario;
  readonly json: Json;
  readonly contentHash: string;
}

export type ParseFailure = { readonly stage: "bytes" | "schema"; readonly path: string; readonly reason: string };

export function parseScenarioBytes(bytes: Uint8Array): Parsed {
  const json = parseCanonicalJson(bytes, { maxBytes: MAX_SCENARIO_BYTES, maxDepth: MAX_SCENARIO_DEPTH });
  const doc = scenario(json, "$");
  return { doc, json, contentHash: hashJson(json) };
}

/** Map a parse exception to a typed failure, or rethrow anything unexpected. */
export function parseFailure(error: unknown): ParseFailure {
  if (error instanceof CanonicalError) return { stage: "bytes", path: `byte ${String(error.offset)}`, reason: error.message };
  if (error instanceof DecodeError) return { stage: "schema", path: error.path, reason: error.reason };
  throw error;
}
