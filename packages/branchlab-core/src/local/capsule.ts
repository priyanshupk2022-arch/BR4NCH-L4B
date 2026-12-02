/**
 * Summary capsule v1 (03 §6 "Durable view", 04 §8 link capsule ≤ 1 KiB canonical). A small,
 * independently readable record of a shared moment: what the sender's history showed at that
 * boundary. It never carries the cause, decisive inputs, later evidence, notes, drafts or keys.
 * Pure codec with a bounded reader; a damaged capsule is a typed error, never a guess.
 */
import type { Json } from "../contracts/canonical.ts";
import { CanonicalError, isJsonObject, jcsBytes, parseCanonicalJson } from "../contracts/canonical.ts";
import { DecodeError, arr, int, literal, nullable, obj, oneOf, seat as seatDecoder } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import type { Seat } from "../contracts/scenario.ts";
import { digest, text } from "./journal.ts";

export const CAPSULE_VERSION = 1;
export const MAX_CAPSULE_BYTES = 1024;
/** Open items carried by value; the rest are a count (03 §6 "a count for additional open items"). */
export const CAPSULE_OPEN_ITEMS = 2;

export type CapsuleKind = "start" | "predecision" | "tick" | "endpoint";

export interface CapsuleOpenItem {
  /** duty, promise or feature. */
  readonly kind: string;
  readonly what: string;
  readonly owner: string | null;
  readonly due: number | null;
}

export interface Capsule {
  readonly v: 1;
  readonly incident: string;
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly seat: Seat;
  readonly seed: string;
  /** First 12 hex digits of the content hash: the edition identity a reader can match. */
  readonly edition: string;
  readonly tick: number;
  readonly kind: CapsuleKind;
  readonly decision: number;
  /** Seat outcome at the boundary, or "in-progress". */
  readonly outcome: string;
  /** Restoration (Ops) or first delivered update (Talk) in ticks after onset, null when none. */
  readonly time: number | null;
  readonly blast: { readonly count: number; readonly unit: string; readonly label: string } | null;
  /** One observed trade-off line composed from public fields, or null when nothing was measured. */
  readonly cost: string | null;
  readonly open: readonly CapsuleOpenItem[];
  readonly more: number;
  /** Boundary digest of the shared moment. */
  readonly digest: string;
  /** Seat route a reader offers for a fresh start. */
  readonly target: string;
}

export class CapsuleError extends Error {
  readonly path: string;
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = "CapsuleError";
    this.path = path;
  }
}

const label = (n: number): D<string> => text(n);
const openItem: D<CapsuleOpenItem> = obj<CapsuleOpenItem>({ kind: oneOf(["duty", "promise", "feature"] as const), what: label(64), owner: nullable(label(64)), due: nullable(int(0, 240)) });
const capsuleDecoder: D<Capsule> = obj<Capsule>({
  v: literal(1), incident: label(96), scenarioId: label(64), scenarioVersion: label(32), seat: seatDecoder, seed: label(10), edition: label(12),
  tick: int(0, 240), kind: oneOf(["start", "predecision", "tick", "endpoint"] as const), decision: int(0, 4096), outcome: label(32), time: nullable(int(0, 240)),
  blast: nullable(obj<{ count: number; unit: string; label: string }>({ count: int(0, 1_000_000_000), unit: label(16), label: label(64) })),
  cost: nullable(label(160)), open: arr(openItem, CAPSULE_OPEN_ITEMS), more: int(0, 4096), digest, target: label(32),
});

function capsuleJson(c: Capsule): Json {
  return {
    v: c.v, incident: c.incident, scenarioId: c.scenarioId, scenarioVersion: c.scenarioVersion, seat: c.seat, seed: c.seed, edition: c.edition,
    tick: c.tick, kind: c.kind, decision: c.decision, outcome: c.outcome, time: c.time,
    blast: c.blast === null ? null : { count: c.blast.count, unit: c.blast.unit, label: c.blast.label },
    cost: c.cost, open: c.open.map((o) => ({ kind: o.kind, what: o.what, owner: o.owner, due: o.due })), more: c.more, digest: c.digest, target: c.target,
  };
}

/**
 * Build a capsule from full open work: the first items go by value, the rest become a count.
 * Fields are bounded by type; an over-long label is a CapsuleError, never silently trimmed.
 */
export function makeCapsule(fields: Omit<Capsule, "v" | "open" | "more">, open: readonly CapsuleOpenItem[]): Capsule {
  const capsule: Capsule = { v: 1, ...fields, open: open.slice(0, CAPSULE_OPEN_ITEMS), more: Math.max(0, open.length - CAPSULE_OPEN_ITEMS) };
  // Round-trip through the decoder so the writer obeys exactly the reader's bounds.
  return decodeCapsuleValue(capsuleJson(capsule), "capsule");
}

export function capsuleValue(c: Capsule): Json {
  const value = capsuleJson(c);
  const size = jcsBytes(value).length;
  if (size > MAX_CAPSULE_BYTES) throw new CapsuleError("capsule", `is ${String(size)} canonical bytes; the limit is ${String(MAX_CAPSULE_BYTES)}`);
  return value;
}

export function decodeCapsuleValue(value: Json | undefined, path: string): Capsule {
  try {
    const c = capsuleDecoder(value, path);
    const size = jcsBytes(capsuleJson(c)).length;
    if (size > MAX_CAPSULE_BYTES) throw new CapsuleError(path, `is ${String(size)} canonical bytes; the limit is ${String(MAX_CAPSULE_BYTES)}`);
    return c;
  } catch (error) {
    if (error instanceof DecodeError) throw new CapsuleError(error.path, error.reason);
    throw error;
  }
}

/** Bounded reader for capsule bytes (a `#/p/…` payload or a file member). */
export function readCapsule(bytes: Uint8Array): Capsule {
  if (bytes.length > MAX_CAPSULE_BYTES * 2) throw new CapsuleError("capsule", `is ${String(bytes.length)} bytes; the limit is ${String(MAX_CAPSULE_BYTES)} canonical bytes`);
  let value: Json;
  try {
    value = parseCanonicalJson(bytes, { maxBytes: MAX_CAPSULE_BYTES * 2, maxDepth: 8 });
  } catch (error) {
    if (error instanceof CanonicalError) throw new CapsuleError("capsule", error.message);
    throw error;
  }
  if (!isJsonObject(value)) throw new CapsuleError("capsule", "is not an object");
  return decodeCapsuleValue(value, "capsule");
}

export function capsuleBytes(c: Capsule): Uint8Array {
  return jcsBytes(capsuleValue(c));
}
