/**
 * Scenario packs (03 §3 "Open-source portability"): a versioned JSON envelope of complete
 * scenario documents with ordered identities, licences and content hashes. Pure. Each item's
 * exact text is re-parsed so its content hash is recomputed, never trusted. Admission through
 * the solvability gate happens in the importer, through the same `admitScenario` as discovery.
 */
import type { Json } from "../contracts/canonical.ts";
import { CanonicalError, decodeUtf8Strict, encodeUtf8, isJsonObject, jcsBytes, parseCanonicalJson } from "../contracts/canonical.ts";
import { DecodeError, arr, literal, obj } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import type { Seat } from "../contracts/scenario.ts";
import { MAX_SCENARIO_BYTES, parseScenarioBytes } from "./parse.ts";

export const PACK_FORMAT = "branchlab-pack";
export const PACK_VERSION = 1;
export const MAX_PACK_ITEMS = 64;
export const PACK_FILE_SUFFIX = ".branchlab-pack.json";

export class PackError extends Error {
  readonly path: string;
  readonly reason: string;
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = "PackError";
    this.path = path;
    this.reason = reason;
  }
}

export interface PackItem {
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly contentHash: string;
  readonly seat: Seat;
  readonly license: "MIT";
  readonly text: string;
}

export interface InstalledIdentity {
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly contentHash: string;
}

export type PackPlanEntry =
  | { readonly kind: "new"; readonly item: PackItem }
  | { readonly kind: "installed"; readonly item: PackItem }
  | { readonly kind: "conflict"; readonly item: PackItem; readonly installedHash: string };

/** Parse one scenario document's exact text into a pack item. Throws PackError with the JSON path. */
export function packItem(textValue: string, path = "scenario"): PackItem {
  const bytes = encodeUtf8(textValue);
  if (bytes.length > MAX_SCENARIO_BYTES) throw new PackError(path, `is ${String(bytes.length)} bytes; a scenario may have at most ${String(MAX_SCENARIO_BYTES)}`);
  try {
    const parsed = parseScenarioBytes(bytes);
    if (parsed.doc.license !== "MIT") throw new PackError(`${path}.license`, "only MIT scenarios can be packed");
    return { scenarioId: parsed.doc.scenarioId, scenarioVersion: parsed.doc.scenarioVersion, contentHash: parsed.contentHash, seat: parsed.doc.seat, license: "MIT", text: textValue };
  } catch (error) {
    if (error instanceof PackError) throw error;
    if (error instanceof CanonicalError) throw new PackError(path, error.message);
    if (error instanceof DecodeError) throw new PackError(`${path} ${error.path}`, error.reason);
    throw error;
  }
}

function order(a: PackItem, b: PackItem): number {
  const x = `${a.scenarioId}\u0000${a.scenarioVersion}`;
  const y = `${b.scenarioId}\u0000${b.scenarioVersion}`;
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Encode scenario texts as one canonical pack, ordered by scenario ID then revision. */
export function encodePack(texts: readonly string[]): Uint8Array {
  const items = texts.map((t, i) => packItem(t, `items[${String(i)}]`)).sort(order);
  for (let i = 1; i < items.length; i += 1) {
    const a = items[i - 1];
    const b = items[i];
    if (a !== undefined && b !== undefined && a.scenarioId === b.scenarioId && a.scenarioVersion === b.scenarioVersion) {
      throw new PackError(`items.${b.scenarioId}`, "a pack holds one document per scenario revision");
    }
  }
  const envelope: Json = {
    format: PACK_FORMAT,
    packVersion: PACK_VERSION,
    items: items.map((it) => ({ scenarioId: it.scenarioId, scenarioVersion: it.scenarioVersion, contentHash: it.contentHash, seat: it.seat, license: it.license, text: it.text })),
  };
  return jcsBytes(envelope);
}

interface RawItem { readonly scenarioId: string; readonly scenarioVersion: string; readonly contentHash: string; readonly seat: Seat; readonly license: "MIT"; readonly text: string }
const rawString: D<string> = (v, path) => {
  if (typeof v !== "string") throw new DecodeError(path, "expected text");
  return v;
};
const rawItem: D<RawItem> = obj<RawItem>({
  scenarioId: rawString, scenarioVersion: rawString, contentHash: rawString,
  seat: (v, path) => {
    if (v !== "ops" && v !== "talk") throw new DecodeError(path, "expected ops or talk");
    return v;
  },
  license: literal("MIT"), text: rawString,
});
const rawPack: D<{ format: string; packVersion: number; items: RawItem[] }> = obj({ format: literal(PACK_FORMAT), packVersion: literal(PACK_VERSION), items: arr(rawItem, MAX_PACK_ITEMS, 1) });

export function looksLikePack(value: Json): boolean {
  return isJsonObject(value) && value["format"] === PACK_FORMAT;
}

/** Decode a pack and recompute every item's identity from its exact text. */
export function decodePack(bytes: Uint8Array): readonly PackItem[] {
  const limit = MAX_PACK_ITEMS * (MAX_SCENARIO_BYTES * 2 + 1024);
  let value: Json;
  try {
    value = parseCanonicalJson(bytes, { maxBytes: limit, maxDepth: 8 });
  } catch (error) {
    if (error instanceof CanonicalError) throw new PackError("file", error.message);
    throw error;
  }
  if (isJsonObject(value) && value["format"] === PACK_FORMAT && value["packVersion"] !== PACK_VERSION) {
    throw new PackError("packVersion", `pack version ${JSON.stringify(value["packVersion"] ?? null)} is not supported (supports ${String(PACK_VERSION)})`);
  }
  let raw: { items: RawItem[] };
  try {
    raw = rawPack(value, "pack");
  } catch (error) {
    if (error instanceof DecodeError) throw new PackError(error.path, error.reason);
    throw error;
  }
  const items = raw.items.map((r, i) => {
    const path = `items[${String(i)}]`;
    const item = packItem(r.text, path);
    if (item.contentHash !== r.contentHash) throw new PackError(`${path}.contentHash`, `declares ${r.contentHash.slice(0, 12)} but the text hashes to ${item.contentHash.slice(0, 12)}`);
    if (item.scenarioId !== r.scenarioId || item.scenarioVersion !== r.scenarioVersion || item.seat !== r.seat) throw new PackError(path, "declared identity differs from the document");
    return item;
  });
  const seen = new Set<string>();
  for (const it of items) {
    const key = `${it.scenarioId}@${it.scenarioVersion}`;
    if (seen.has(key)) throw new PackError(`items.${it.scenarioId}`, "a pack holds one document per scenario revision");
    seen.add(key);
  }
  return items;
}

/** Classify each item against installed content: new, already installed, or a same-revision conflict. */
export function planPackImport(items: readonly PackItem[], installed: readonly InstalledIdentity[]): readonly PackPlanEntry[] {
  return items.map((item) => {
    const same = installed.find((i) => i.scenarioId === item.scenarioId && i.scenarioVersion === item.scenarioVersion);
    if (same === undefined) return { kind: "new", item };
    if (same.contentHash === item.contentHash) return { kind: "installed", item };
    return { kind: "conflict", item, installedHash: same.contentHash };
  });
}

/** Read UTF-8 text strictly, for a single `.scenario.json` file. */
export function scenarioText(bytes: Uint8Array): string {
  try {
    return decodeUtf8Strict(bytes);
  } catch (error) {
    if (error instanceof CanonicalError) throw new PackError("file", error.message);
    throw error;
  }
}

export function scenarioFileName(scenarioId: string): string {
  return `${scenarioId}.scenario.json`;
}
