/**
 * Moment envelopes for handoff and return (03 §6 replay envelope, 04 §8 portable action log and
 * "Return import identity"). Pure codec, same chunk format as the tree envelope.
 *
 *   kind "original": one branch path to the sender's selected boundary. The recipient verifies it
 *                    by replay and plays a copy on a new branch.
 *   kind "return":   the recipient's continuation, carrying the common ancestor boundary it forked
 *                    from. The sender verifies the rows against local ancestry and attaches it once.
 *
 * Every envelope carries the summary capsule so a reader can show the sender's summary even when
 * the runner is missing. Notes, drafts, prompts and keys have no field here.
 */
import { Inflate, deflateSync } from "fflate";
import type { Json } from "../contracts/canonical.ts";
import { CanonicalError, isJsonObject, jcsBytes, parseCanonicalJson, sha256Hex } from "../contracts/canonical.ts";
import { arr, literal, nullable, obj, oneOf } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import { inputPrefix, rootPrefix } from "../contracts/replay.ts";
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Capsule } from "./capsule.ts";
import { capsuleValue, decodeCapsuleValue } from "./capsule.ts";
import { cursor as cursorDecoder, digest, localId } from "./journal.ts";
import type { PortableBoundary, PortableRow, RawChunk, StartFields } from "./portable.ts";
import {
  CHUNK_ROWS, MAX_BRANCH_EXPANDED, MAX_DECISIONS, PortableError, asPortable, base64url, boundaryDecoder, chunkDecoder, chunkRows, expandChunk,
  fromBase64url, inflateExactly, startDecoder, startFields, startTupleOf,
} from "./portable.ts";

export const MOMENT_FORMAT = "branchlab-moment";
export const MOMENT_VERSION = 1;
/** 04 §8: compact self-contained URL at most 6,000 UTF-8 bytes, else export a file. */
export const MAX_LINK_BYTES = 6000;
export const MAX_MOMENT_BYTES = 4 * 1024 * 1024;
export const LINK_PREFIX = "#/r/";
export const CAPSULE_LINK_PREFIX = "#/p/";

export type MomentKind = "original" | "return";

export interface AncestorRef {
  readonly index: number;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly digest: string;
}

export interface MomentInput {
  readonly kind: MomentKind;
  readonly rootId: string;
  readonly branchId: string;
  readonly start: StartTuple;
  readonly boundary: PortableBoundary;
  /** Journal rows 1…boundary.index of the shared path. */
  readonly rows: readonly JournalRow[];
  /** Return only: the boundary on the sender's tree this continuation forked from. */
  readonly ancestor: AncestorRef | null;
  readonly capsule: Capsule;
}

export interface DecodedMoment {
  readonly kind: MomentKind;
  readonly rootId: string;
  readonly branchId: string;
  readonly start: StartTuple;
  readonly p0: string;
  readonly boundary: PortableBoundary;
  readonly rows: readonly PortableRow[];
  readonly prefixes: readonly string[];
  readonly ancestor: AncestorRef | null;
  /** First continuation index of a return (ancestor index + 1), null for an original. */
  readonly firstContinuation: number | null;
  readonly capsule: Capsule;
  /** Original: (rootId, boundary digest). Return: (rootId, ancestor digest, continuation digest). */
  readonly identity: string;
}

function boundaryJson(b: PortableBoundary): Json {
  return { index: b.index, cursor: [b.cursor[0], b.cursor[1]], tick: b.tick, kind: b.kind, digest: b.digest };
}

function ancestorJson(a: AncestorRef): Json {
  return { index: a.index, cursor: [a.cursor[0], a.cursor[1]], tick: a.tick, digest: a.digest };
}

export function momentIdentity(kind: MomentKind, rootId: string, boundaryDigest: string, ancestorDigest: string | null): string {
  return sha256Hex(jcsBytes(kind === "return" ? ["bl.return.1", rootId, ancestorDigest ?? "", boundaryDigest] : ["bl.moment.1", rootId, boundaryDigest]));
}

/** Encode a moment as canonical UTF-8 JSON bytes. */
export function encodeMoment(input: MomentInput): Uint8Array {
  if (input.rows.length !== input.boundary.index) throw new PortableError("sequence", "moment", `has ${String(input.rows.length)} rows for boundary index ${String(input.boundary.index)}`);
  if (input.kind === "return" && input.ancestor === null) throw new PortableError("sequence", "lineage", "a return names its common ancestor");
  if (input.kind === "original" && input.ancestor !== null) throw new PortableError("sequence", "lineage", "an original has no ancestor");
  if (input.ancestor !== null && input.ancestor.index > input.boundary.index) throw new PortableError("sequence", "lineage", "the ancestor lies after the continuation");
  const p0 = rootPrefix(input.start);
  const chunks = new Map<string, Json>();
  const refs = chunkRows(p0, input.rows, "moment", chunks);
  const envelope: Json = {
    format: MOMENT_FORMAT, envelopeVersion: MOMENT_VERSION, summaryVersion: 1, kind: input.kind, rootId: input.rootId, branchId: input.branchId,
    start: { ...startFields(input.start) }, p0, boundary: boundaryJson(input.boundary),
    lineage: { ancestor: input.ancestor === null ? null : ancestorJson(input.ancestor), firstContinuation: input.ancestor === null ? null : input.ancestor.index + 1 },
    chunks: refs, data: [...chunks.values()], capsule: capsuleValue(input.capsule),
  };
  return jcsBytes(envelope);
}

interface RawLineage { readonly ancestor: AncestorRef | null; readonly firstContinuation: number | null }
interface RawMoment {
  readonly format: string; readonly envelopeVersion: number; readonly summaryVersion: number; readonly kind: MomentKind; readonly rootId: string; readonly branchId: string;
  readonly start: StartFields; readonly p0: string; readonly boundary: PortableBoundary; readonly lineage: RawLineage; readonly chunks: readonly string[];
  readonly data: readonly RawChunk[]; readonly capsule: Json;
}

const ancestorDecoder: D<AncestorRef> = obj<AncestorRef>({ index: (v, p) => boundaryIndex(v, p), cursor: cursorDecoder, tick: (v, p) => tickValue(v, p), digest });
const boundaryIndex: D<number> = (v, p) => {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0 || v > MAX_DECISIONS) throw new PortableError("malformed", p, "expected a decision index");
  return v;
};
const tickValue: D<number> = (v, p) => {
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0 || v > 240) throw new PortableError("malformed", p, "expected a tick 0–240");
  return v;
};
const capsuleField: D<Json> = (v, p) => {
  if (!isJsonObject(v ?? null)) throw new PortableError("malformed", p, "the summary capsule is missing");
  return v ?? null;
};
const momentDecoder: D<RawMoment> = obj<RawMoment>({
  format: literal(MOMENT_FORMAT), envelopeVersion: literal(MOMENT_VERSION), summaryVersion: literal(1), kind: oneOf(["original", "return"] as const),
  rootId: localId, branchId: localId, start: startDecoder, p0: digest, boundary: boundaryDecoder,
  lineage: obj<RawLineage>({ ancestor: nullable(ancestorDecoder), firstContinuation: nullable(boundaryIndex) }),
  chunks: arr(digest, Math.ceil(MAX_DECISIONS / CHUNK_ROWS)), data: arr(chunkDecoder, Math.ceil(MAX_DECISIONS / CHUNK_ROWS)), capsule: capsuleField,
});

export function looksLikeMoment(value: Json): boolean {
  return isJsonObject(value) && value["format"] === MOMENT_FORMAT;
}

/** Decode and statically verify a moment. Replay verification of digests happens in the session host. */
export function decodeMoment(bytes: Uint8Array): DecodedMoment {
  if (bytes.length > MAX_MOMENT_BYTES) throw new PortableError("too-large", "file", `is ${String(bytes.length)} bytes; the limit is ${String(MAX_MOMENT_BYTES)}`);
  let raw: Json;
  try {
    raw = parseCanonicalJson(bytes, { maxBytes: MAX_MOMENT_BYTES, maxDepth: 24 });
  } catch (error) {
    throw asPortable(error, "file");
  }
  if (!isJsonObject(raw) || raw["format"] !== MOMENT_FORMAT) throw new PortableError("malformed", "format", "this is not a BranchLab shared moment");
  if (raw["envelopeVersion"] !== MOMENT_VERSION) throw new PortableError("unsupported", "envelopeVersion", `envelope version ${JSON.stringify(raw["envelopeVersion"] ?? null)} is not supported by this edition (supports ${String(MOMENT_VERSION)})`);
  let env: RawMoment;
  try {
    env = momentDecoder(raw, "moment");
  } catch (error) {
    throw asPortable(error, "moment");
  }
  let capsule: Capsule;
  try {
    capsule = decodeCapsuleValue(env.capsule, "moment.capsule");
  } catch (error) {
    if (error instanceof Error) throw new PortableError("malformed", "moment.capsule", error.message);
    throw error;
  }
  const start = startTupleOf(env.start);
  const p0 = rootPrefix(start);
  if (p0 !== env.p0) throw new PortableError("digest", "p0", "the start prefix does not match the start fields");
  if (env.boundary.cursor[0] !== env.boundary.index) throw new PortableError("sequence", "boundary", "cursor index differs from the boundary index");
  const ancestor = env.lineage.ancestor;
  if (env.kind === "return" && ancestor === null) throw new PortableError("sequence", "lineage", "a return must name its common ancestor");
  if (env.kind === "original" && ancestor !== null) throw new PortableError("sequence", "lineage", "an original has no ancestor");
  if (ancestor !== null && (ancestor.index > env.boundary.index || env.lineage.firstContinuation !== ancestor.index + 1)) {
    throw new PortableError("sequence", "lineage", "the ancestor and first continuation index do not line up with the continuation");
  }
  if (ancestor !== null && ancestor.cursor[0] !== ancestor.index) throw new PortableError("sequence", "lineage.ancestor", "cursor index differs from the ancestor index");
  const byId = new Map<string, RawChunk>();
  for (const c of env.data) {
    if (byId.has(c.digest)) throw new PortableError("sequence", "data", "duplicate chunk");
    byId.set(c.digest, c);
  }
  let next = 1;
  let declared = 0;
  const rows: PortableRow[] = [];
  for (const ref of env.chunks) {
    const c = byId.get(ref);
    if (c === undefined) throw new PortableError("sequence", "chunks", `chunk ${ref.slice(0, 12)} is missing`);
    if (c.first !== next) throw new PortableError("sequence", "chunks", `chunk starts at ${String(c.first)}, expected ${String(next)}`);
    declared += c.bytes;
    if (declared > MAX_BRANCH_EXPANDED) throw new PortableError("too-large", "chunks", `declares more than ${String(MAX_BRANCH_EXPANDED)} expanded bytes`);
    next += c.count;
    rows.push(...expandChunk(c, `data.${ref.slice(0, 12)}`));
  }
  if (byId.size !== new Set(env.chunks).size) throw new PortableError("trailing", "data", "a chunk is not used by the path");
  if (next - 1 !== env.boundary.index) throw new PortableError("sequence", "chunks", `chunks hold ${String(next - 1)} decisions, the boundary names ${String(env.boundary.index)}`);
  const prefixes = [p0];
  let prefix = p0;
  rows.forEach((r, k) => {
    if (r.index !== k + 1) throw new PortableError("sequence", "rows", `row ${String(k + 1)} has index ${String(r.index)}`);
    if (r.parentPrefix !== prefix) throw new PortableError("digest", `rows[${String(r.index)}]`, "parent prefix does not chain to the previous decision");
    prefix = inputPrefix(prefix, r.index, r.issueTick, r.verb, r.args);
    prefixes.push(prefix);
  });
  return {
    kind: env.kind, rootId: env.rootId, branchId: env.branchId, start, p0, boundary: env.boundary, rows, prefixes, ancestor,
    firstContinuation: env.lineage.firstContinuation, capsule,
    identity: momentIdentity(env.kind, env.rootId, env.boundary.digest, ancestor?.digest ?? null),
  };
}

// ---------------------------------------------------------------- compact link

/** `#/r/<base64url raw DEFLATE of the canonical envelope>`, or null when it would exceed the limit. */
export function momentLink(bytes: Uint8Array, base: string): { readonly href: string; readonly bytes: number } | { readonly tooLarge: number } {
  const fragment = `${LINK_PREFIX}${base64url(deflateSync(bytes, { level: 9 }))}`;
  const size = new TextEncoder().encode(`${base}${fragment}`).length;
  if (size > MAX_LINK_BYTES) return { tooLarge: size };
  return { href: fragment, bytes: size };
}

/** Expand a `#/r/` payload with the same bounded inflate as files. */
export function momentFromLink(payload: string): Uint8Array {
  if (payload.length > MAX_LINK_BYTES) throw new PortableError("too-large", "link", `is ${String(payload.length)} characters; links hold at most ${String(MAX_LINK_BYTES)} bytes`);
  const compressed = fromBase64url(payload, "link");
  // The expanded size is not declared in a link; bound it by the moment limit and accept the exact stream.
  return inflateBounded(compressed, MAX_MOMENT_BYTES, "link");
}

function inflateBounded(data: Uint8Array, limit: number, path: string): Uint8Array {
  let total = 0;
  let finished = false;
  const inflater = new Inflate((chunk, final) => {
    total += chunk.length;
    if (total > limit) throw new PortableError("too-large", path, `expands beyond ${String(limit)} bytes`);
    if (final) finished = true;
  });
  try {
    inflater.push(data, true);
  } catch (error) {
    if (error instanceof PortableError) throw error;
    throw new PortableError("malformed", path, `compressed data is damaged: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!finished) throw new PortableError("malformed", path, "compressed data ends early");
  // Second pass with the now-known size also rejects bytes after the final block.
  return inflateExactly(data, total, path);
}

/** Text for errors that callers show beside the import and seat exits. */
export function momentProblem(error: unknown): string | null {
  if (error instanceof PortableError) return `${error.code} at ${error.path}: ${error.message.slice(error.path.length + 2)}`;
  if (error instanceof CanonicalError) return error.message;
  return null;
}
