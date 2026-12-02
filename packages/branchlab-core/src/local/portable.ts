/**
 * Portable replay envelope v1, kind "tree" (03 §§4, 6; 04 §8 "Portable action log"). Pure
 * codec: canonical rows `[i, issueTick, parentPrefix, verbId, args]` in chunks of at most 32,
 * each stored as expanded length, SHA-256 of the expanded JCS bytes and unpadded base64url raw
 * DEFLATE. Chunks are deduplicated by digest across branches. Decoding checks every size
 * before allocation and rejects anything it cannot verify; replay verification of boundary
 * digests happens in the session layer, which owns the engine adapter.
 */
import { Inflate, deflateSync, inflateSync } from "fflate";
import type { Json } from "../contracts/canonical.ts";
import { CanonicalError, isJsonArray, isJsonObject, jcsBytes, parseCanonicalJson, sha256Hex } from "../contracts/canonical.ts";
import { DecodeError, arr, int, literal, nullable, obj, oneOf, seat as seatDecoder } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import { inputPrefix, rootPrefix } from "../contracts/replay.ts";
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Seat } from "../contracts/scenario.ts";
import { cursor as cursorDecoder, digest, json, localId, text } from "./journal.ts";

export const ENVELOPE_FORMAT = "branchlab-replay";
export const ENVELOPE_VERSION = 1;
export const SUMMARY_VERSION = 1;
export const CHUNK_ROWS = 32;
export const MAX_ROW_BYTES = 2048;
export const MAX_DECISIONS = 4096;
export const MAX_BRANCH_EXPANDED = 16 * 1024 * 1024;
export const MAX_CHUNK_EXPANDED = CHUNK_ROWS * MAX_ROW_BYTES + 64;
export const MAX_FILE_BYTES = 32 * 1024 * 1024;
export const MAX_BRANCHES = 512;
export const MAX_SCENARIO_TEXT = 256 * 1024;
export const REPLAY_FILE_SUFFIX = ".branchlab-replay.json";

export type PortableErrorCode = "too-large" | "malformed" | "unsupported" | "digest" | "sequence" | "trailing";

export class PortableError extends Error {
  readonly code: PortableErrorCode;
  readonly path: string;
  constructor(code: PortableErrorCode, path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = "PortableError";
    this.code = code;
    this.path = path;
  }
}

export type BoundaryKind = "start" | "predecision" | "tick" | "endpoint";

export interface PortableBoundary {
  readonly index: number;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly kind: BoundaryKind;
  readonly digest: string;
}

export interface StartFields {
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly contentHash: string;
  readonly incidentId: string;
  readonly engineVersion: string;
  readonly rulesDigest: string;
  readonly generatorVersion: string;
  readonly rubricVersion: string;
  readonly seed: string;
  readonly seat: Seat;
  readonly entryProfile: string;
  readonly difficulty: string;
  readonly dailyDate: string | null;
  readonly dailyEdition: string | null;
}

export interface Summary {
  readonly incident: string;
  readonly scenario: string;
  readonly seat: Seat;
  readonly seed: string;
  readonly tick: number;
  readonly outcome: string;
  readonly openWork: number;
  readonly branches: number;
}

export interface PortableRow {
  readonly index: number;
  readonly issueTick: number;
  readonly parentPrefix: string;
  readonly verb: string;
  readonly args: Json;
}

export interface TreeBranchInput {
  readonly branchId: string;
  readonly name: string;
  readonly parent: { readonly branchId: string; readonly cursor: Cursor } | null;
  readonly boundary: PortableBoundary;
  /** Journal rows 1…boundary.index of this branch's path. */
  readonly rows: readonly JournalRow[];
}

export interface TreeInput {
  readonly rootId: string;
  readonly start: StartTuple;
  readonly branches: readonly TreeBranchInput[];
  readonly summary: Summary;
  readonly scenarioSnapshot: { readonly contentHash: string; readonly text: string } | null;
}

export interface DecodedBranch {
  readonly branchId: string;
  readonly name: string;
  readonly parent: { readonly branchId: string; readonly cursor: Cursor } | null;
  readonly boundary: PortableBoundary;
  readonly rows: readonly PortableRow[];
  /** P0…P_n recomputed from the rows. */
  readonly prefixes: readonly string[];
}

export interface DecodedTree {
  readonly rootId: string;
  readonly start: StartTuple;
  readonly p0: string;
  readonly branches: readonly DecodedBranch[];
  readonly summary: Summary;
  readonly scenarioSnapshot: { readonly contentHash: string; readonly text: string } | null;
  /** Order-independent identity of the tree's content: root, start and every branch boundary digest. */
  readonly identity: string;
}

export function startFields(start: StartTuple): StartFields {
  return {
    scenarioId: start[0], scenarioVersion: start[1], contentHash: start[2], incidentId: start[3], engineVersion: start[4], rulesDigest: start[5],
    generatorVersion: start[6], rubricVersion: start[7], seed: start[8], seat: start[9], entryProfile: start[10], difficulty: start[11],
    dailyDate: start[12], dailyEdition: start[13],
  };
}

export function startTupleOf(f: StartFields): StartTuple {
  return [f.scenarioId, f.scenarioVersion, f.contentHash, f.incidentId, f.engineVersion, f.rulesDigest, f.generatorVersion, f.rubricVersion, f.seed, f.seat, f.entryProfile, f.difficulty, f.dailyDate, f.dailyEdition];
}

// ---------------------------------------------------------------- base64url

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const LOOKUP = new Map([...ALPHABET].map((ch, i) => [ch, i]));

export function base64url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    out += ALPHABET[(n >> 18) & 63] ?? "";
    out += ALPHABET[(n >> 12) & 63] ?? "";
    if (i + 1 < bytes.length) out += ALPHABET[(n >> 6) & 63] ?? "";
    if (i + 2 < bytes.length) out += ALPHABET[n & 63] ?? "";
  }
  return out;
}

/** Strict unpadded base64url: alphabet only, no padding, zero unused bits. */
export function fromBase64url(textValue: string, path: string): Uint8Array {
  if (textValue.length % 4 === 1) throw new PortableError("malformed", path, "base64url length is impossible");
  const out = new Uint8Array(Math.floor((textValue.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < textValue.length; i += 4) {
    const group = textValue.slice(i, i + 4);
    let n = 0;
    for (let k = 0; k < 4; k += 1) {
      const ch = group[k];
      if (ch === undefined) {
        n <<= 6;
        continue;
      }
      const v = LOOKUP.get(ch);
      if (v === undefined) throw new PortableError("malformed", path, `invalid base64url character at ${String(i + k)}`);
      n = (n << 6) | v;
    }
    const bytes = group.length === 4 ? 3 : group.length - 1;
    const unused = n & (group.length === 2 ? 0xffff : group.length === 3 ? 0xff : 0);
    if (unused !== 0) throw new PortableError("malformed", path, "base64url has nonzero padding bits");
    if (bytes >= 1) out[o++] = (n >> 16) & 0xff;
    if (bytes >= 2) out[o++] = (n >> 8) & 0xff;
    if (bytes >= 3) out[o++] = n & 0xff;
  }
  return out.subarray(0, o);
}

// ---------------------------------------------------------------- bounded inflate

/** Inflate raw DEFLATE to exactly `expected` bytes, aborting as soon as output exceeds it. */
export function inflateExactly(data: Uint8Array, expected: number, path: string): Uint8Array {
  const parts: Uint8Array[] = [];
  let total = 0;
  let finished = false;
  const inflater = new Inflate((chunk, final) => {
    total += chunk.length;
    if (total > expected) throw new PortableError("too-large", path, `expands beyond its declared ${String(expected)} bytes`);
    parts.push(chunk);
    if (final) finished = true;
  });
  const STEP = 1024;
  try {
    for (let i = 0; i < data.length; i += STEP) inflater.push(data.subarray(i, Math.min(data.length, i + STEP)), i + STEP >= data.length);
    if (data.length === 0) inflater.push(data, true);
  } catch (error) {
    if (error instanceof PortableError) throw error;
    throw new PortableError("malformed", path, `compressed data is damaged: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!finished || total !== expected) throw new PortableError("sequence", path, `expands to ${String(total)} bytes, declared ${String(expected)}`);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  // DEFLATE decoders ignore bytes after the final block. Find the shortest complete stream.
  let lo = 1;
  let hi = data.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (completes(data.subarray(0, mid), expected)) hi = mid;
    else lo = mid + 1;
  }
  if (lo !== data.length) throw new PortableError("trailing", path, `${String(data.length - lo)} bytes follow the compressed stream`);
  return out;
}

function completes(prefix: Uint8Array, expected: number): boolean {
  try {
    return inflateSync(prefix).length === expected;
  } catch (error) {
    if (error instanceof Error) return false;
    throw error;
  }
}

// ---------------------------------------------------------------- encode

/**
 * Chain journal rows to canonical portable rows and store them as 32-row chunks in `chunks`
 * (deduplicated by digest). Returns the ordered chunk digests of this path.
 */
export function chunkRows(p0: string, journal: readonly JournalRow[], path: string, chunks: Map<string, Json>): string[] {
  const rows: PortableRow[] = [];
  let prefix = p0;
  journal.forEach((r, k) => {
    if (r.index !== k + 1) throw new PortableError("sequence", path, `row ${String(k + 1)} has index ${String(r.index)}`);
    rows.push({ index: r.index, issueTick: r.issueTick, parentPrefix: prefix, verb: r.verb, args: r.args });
    prefix = inputPrefix(prefix, r.index, r.issueTick, r.verb, r.args);
  });
  const refs: string[] = [];
  for (let i = 0; i < rows.length; i += CHUNK_ROWS) {
    const slice = rows.slice(i, i + CHUNK_ROWS);
    for (const row of slice) {
      if (jcsBytes(rowJson(row)).length > MAX_ROW_BYTES) throw new PortableError("too-large", `row ${String(row.index)}`, `exceeds ${String(MAX_ROW_BYTES)} canonical bytes`);
    }
    const expanded = jcsBytes(slice.map(rowJson));
    const id = sha256Hex(expanded);
    refs.push(id);
    if (!chunks.has(id)) {
      chunks.set(id, { digest: id, first: slice[0]?.index ?? 0, count: slice.length, bytes: expanded.length, data: base64url(deflateSync(expanded, { level: 9 })) });
    }
  }
  return refs;
}

function rowJson(row: PortableRow): Json {
  return [row.index, row.issueTick, row.parentPrefix, row.verb, row.args];
}

function boundaryJson(b: PortableBoundary): Json {
  return { index: b.index, cursor: [b.cursor[0], b.cursor[1]], tick: b.tick, kind: b.kind, digest: b.digest };
}

/** Encode a whole run tree as canonical UTF-8 JSON bytes. */
export function encodeTree(input: TreeInput): Uint8Array {
  const p0 = rootPrefix(input.start);
  const chunks = new Map<string, Json>();
  const branches: Json[] = [];
  for (const b of input.branches) {
    if (b.rows.length !== b.boundary.index) throw new PortableError("sequence", `branches.${b.branchId}`, `has ${String(b.rows.length)} rows for boundary index ${String(b.boundary.index)}`);
    const refs = chunkRows(p0, b.rows, `branches.${b.branchId}`, chunks);
    branches.push({ branchId: b.branchId, name: b.name, parent: b.parent === null ? null : { branchId: b.parent.branchId, cursor: [b.parent.cursor[0], b.parent.cursor[1]] }, boundary: boundaryJson(b.boundary), chunks: refs });
  }
  const s = input.summary;
  const envelope: Json = {
    format: ENVELOPE_FORMAT, envelopeVersion: ENVELOPE_VERSION, summaryVersion: SUMMARY_VERSION, kind: "tree", rootId: input.rootId,
    start: { ...startFields(input.start) }, p0, branches, chunks: [...chunks.values()],
    summary: { incident: s.incident, scenario: s.scenario, seat: s.seat, seed: s.seed, tick: s.tick, outcome: s.outcome, openWork: s.openWork, branches: s.branches },
    scenarioSnapshot: input.scenarioSnapshot === null ? null : { contentHash: input.scenarioSnapshot.contentHash, text: input.scenarioSnapshot.text },
  };
  return jcsBytes(envelope);
}

// ---------------------------------------------------------------- decode

export interface RawChunk { readonly digest: string; readonly first: number; readonly count: number; readonly bytes: number; readonly data: string }
interface RawBranch { readonly branchId: string; readonly name: string; readonly parent: { readonly branchId: string; readonly cursor: Cursor } | null; readonly boundary: PortableBoundary; readonly chunks: readonly string[] }
interface RawEnvelope {
  readonly format: string; readonly envelopeVersion: number; readonly summaryVersion: number; readonly kind: "tree"; readonly rootId: string;
  readonly start: StartFields; readonly p0: string; readonly branches: readonly RawBranch[]; readonly chunks: readonly RawChunk[];
  readonly summary: Summary; readonly scenarioSnapshot: { readonly contentHash: string; readonly text: string } | null;
}

const short = (n: number): D<string> => text(n);
export const startDecoder: D<StartFields> = obj<StartFields>({
  scenarioId: short(64), scenarioVersion: short(32), contentHash: digest, incidentId: short(64), engineVersion: short(32), rulesDigest: digest,
  generatorVersion: short(32), rubricVersion: short(32), seed: short(10), seat: seatDecoder, entryProfile: short(32), difficulty: short(32),
  dailyDate: nullable(short(10)), dailyEdition: nullable(digest),
});
export const boundaryDecoder: D<PortableBoundary> = obj<PortableBoundary>({
  index: int(0, MAX_DECISIONS), cursor: cursorDecoder, tick: int(0, 240), kind: oneOf(["start", "predecision", "tick", "endpoint"] as const), digest,
});
export const chunkDecoder: D<RawChunk> = obj<RawChunk>({ digest, first: int(1, MAX_DECISIONS), count: int(1, CHUNK_ROWS), bytes: int(2, MAX_CHUNK_EXPANDED), data: text(MAX_CHUNK_EXPANDED * 2) });
const branchDecoder: D<RawBranch> = obj<RawBranch>({
  branchId: localId, name: text(160), parent: nullable(obj<{ branchId: string; cursor: Cursor }>({ branchId: localId, cursor: cursorDecoder })),
  boundary: boundaryDecoder, chunks: arr(digest, Math.ceil(MAX_DECISIONS / CHUNK_ROWS)),
});
const summaryDecoder: D<Summary> = obj<Summary>({
  incident: text(160), scenario: text(160), seat: seatDecoder, seed: short(10), tick: int(0, 240), outcome: short(32), openWork: int(0, 4096), branches: int(0, MAX_BRANCHES),
});
const envelopeDecoder: D<RawEnvelope> = obj<RawEnvelope>({
  format: literal(ENVELOPE_FORMAT), envelopeVersion: literal(ENVELOPE_VERSION), summaryVersion: literal(SUMMARY_VERSION), kind: literal("tree"), rootId: localId,
  start: startDecoder, p0: digest, branches: arr(branchDecoder, MAX_BRANCHES, 1), chunks: arr(chunkDecoder, MAX_BRANCHES * 128),
  summary: summaryDecoder, scenarioSnapshot: nullable(obj<{ contentHash: string; text: string }>({ contentHash: digest, text: text(MAX_SCENARIO_TEXT) })),
});

export function asPortable(error: unknown, path: string): PortableError {
  if (error instanceof PortableError) return error;
  if (error instanceof DecodeError) return new PortableError("malformed", error.path, error.reason);
  if (error instanceof CanonicalError) return new PortableError("malformed", path, error.message);
  return new PortableError("malformed", path, error instanceof Error ? error.message : String(error));
}

/** Cheap shape probe used to name a file before full verification. */
export function looksLikeTree(value: Json): boolean {
  return isJsonObject(value) && value["format"] === ENVELOPE_FORMAT;
}

/** Decode and statically verify a tree envelope. Throws PortableError with the first failed check. */
export function decodeTree(bytes: Uint8Array): DecodedTree {
  if (bytes.length > MAX_FILE_BYTES) throw new PortableError("too-large", "file", `is ${String(bytes.length)} bytes; the limit is ${String(MAX_FILE_BYTES)}`);
  let raw: Json;
  try {
    raw = parseCanonicalJson(bytes, { maxBytes: MAX_FILE_BYTES, maxDepth: 24 });
  } catch (error) {
    throw asPortable(error, "file");
  }
  if (!isJsonObject(raw) || raw["format"] !== ENVELOPE_FORMAT) throw new PortableError("malformed", "format", "this is not a BranchLab replay file");
  const version = raw["envelopeVersion"];
  if (version !== ENVELOPE_VERSION) throw new PortableError("unsupported", "envelopeVersion", `envelope version ${JSON.stringify(version ?? null)} is not supported by this edition (supports ${String(ENVELOPE_VERSION)})`);
  if (raw["kind"] !== "tree") throw new PortableError("unsupported", "kind", `replay kind ${JSON.stringify(raw["kind"] ?? null)} is not supported here; export the whole tree`);
  let env: RawEnvelope;
  try {
    env = envelopeDecoder(raw, "envelope");
  } catch (error) {
    throw asPortable(error, "envelope");
  }
  const start = startTupleOf(env.start);
  const p0 = rootPrefix(start);
  if (p0 !== env.p0) throw new PortableError("digest", "p0", "the start prefix does not match the start fields");

  const chunkById = new Map<string, RawChunk>();
  env.chunks.forEach((c, i) => {
    if (chunkById.has(c.digest)) throw new PortableError("sequence", `chunks[${String(i)}]`, "duplicate chunk");
    chunkById.set(c.digest, c);
  });
  const ids = new Set<string>();
  for (const b of env.branches) {
    if (ids.has(b.branchId)) throw new PortableError("sequence", `branches.${b.branchId}`, "duplicate branch");
    ids.add(b.branchId);
  }
  const used = new Set<string>();
  const expandedRows = new Map<string, readonly PortableRow[]>();
  const branches: DecodedBranch[] = [];
  for (const b of env.branches) {
    const path = `branches.${b.branchId}`;
    if (b.parent !== null && !ids.has(b.parent.branchId)) throw new PortableError("sequence", `${path}.parent`, "names a branch that is not in this file");
    if (b.parent !== null && b.parent.branchId === b.branchId) throw new PortableError("sequence", `${path}.parent`, "a branch cannot be its own parent");
    let declared = 0;
    let next = 1;
    const rows: PortableRow[] = [];
    for (const ref of b.chunks) {
      const c = chunkById.get(ref);
      if (c === undefined) throw new PortableError("sequence", `${path}.chunks`, `chunk ${ref.slice(0, 12)} is missing`);
      if (c.first !== next) throw new PortableError("sequence", `${path}.chunks`, `chunk starts at ${String(c.first)}, expected ${String(next)}`);
      declared += c.bytes;
      if (declared > MAX_BRANCH_EXPANDED) throw new PortableError("too-large", path, `declares more than ${String(MAX_BRANCH_EXPANDED)} expanded bytes`);
      next += c.count;
      used.add(ref);
    }
    if (next - 1 !== b.boundary.index) throw new PortableError("sequence", path, `chunks hold ${String(next - 1)} decisions, the boundary names ${String(b.boundary.index)}`);
    if (b.boundary.cursor[0] !== b.boundary.index) throw new PortableError("sequence", `${path}.boundary`, "cursor index differs from the boundary index");
    for (const ref of b.chunks) {
      const cached = expandedRows.get(ref);
      const expandedChunk = cached ?? expandChunk(chunkById.get(ref), `chunks.${ref.slice(0, 12)}`);
      expandedRows.set(ref, expandedChunk);
      rows.push(...expandedChunk);
    }
    const prefixes = [p0];
    let prefix = p0;
    rows.forEach((r, k) => {
      if (r.index !== k + 1) throw new PortableError("sequence", path, `row ${String(k + 1)} has index ${String(r.index)}`);
      if (r.parentPrefix !== prefix) throw new PortableError("digest", `${path}.rows[${String(r.index)}]`, "parent prefix does not chain to the previous decision");
      prefix = inputPrefix(prefix, r.index, r.issueTick, r.verb, r.args);
      prefixes.push(prefix);
    });
    branches.push({ branchId: b.branchId, name: b.name, parent: b.parent, boundary: b.boundary, rows, prefixes });
  }
  for (const id of chunkById.keys()) if (!used.has(id)) throw new PortableError("trailing", "chunks", `chunk ${id.slice(0, 12)} is not used by any branch`);
  const identity = sha256Hex(jcsBytes([env.rootId, env.p0, [...branches].map((b) => b.boundary.digest).sort()]));
  return { rootId: env.rootId, start, p0, branches, summary: env.summary, scenarioSnapshot: env.scenarioSnapshot, identity };
}

export function expandChunk(c: RawChunk | undefined, path: string): readonly PortableRow[] {
  if (c === undefined) throw new PortableError("sequence", path, "missing chunk");
  const compressed = fromBase64url(c.data, `${path}.data`);
  const expanded = inflateExactly(compressed, c.bytes, path);
  if (sha256Hex(expanded) !== c.digest) throw new PortableError("digest", path, "expanded bytes do not match the chunk digest");
  let value: Json;
  try {
    value = parseCanonicalJson(expanded, { maxBytes: MAX_CHUNK_EXPANDED, maxDepth: 24 });
  } catch (error) {
    throw asPortable(error, path);
  }
  const canonical = jcsBytes(value);
  if (canonical.length !== expanded.length || sha256Hex(canonical) !== c.digest) throw new PortableError("malformed", path, "rows are not in canonical form");
  if (!isJsonArray(value) || value.length !== c.count) throw new PortableError("sequence", path, `holds ${isJsonArray(value) ? String(value.length) : "no"} rows, declared ${String(c.count)}`);
  return value.map((row, k) => {
    const rp = `${path}[${String(k)}]`;
    if (!isJsonArray(row) || row.length !== 5) throw new PortableError("malformed", rp, "a row is [index, issueTick, parentPrefix, verb, args]");
    if (jcsBytes(row).length > MAX_ROW_BYTES) throw new PortableError("too-large", rp, `exceeds ${String(MAX_ROW_BYTES)} canonical bytes`);
    try {
      const index = int(1, MAX_DECISIONS)(row[0], `${rp}[0]`);
      if (index !== c.first + k) throw new PortableError("sequence", rp, `index ${String(index)} where ${String(c.first + k)} was expected`);
      return { index, issueTick: int(0, 240)(row[1], `${rp}[1]`), parentPrefix: digest(row[2], `${rp}[2]`), verb: text(64)(row[3], `${rp}[3]`), args: json(row[4], `${rp}[4]`) };
    } catch (error) {
      throw asPortable(error, rp);
    }
  });
}

export function journalRows(rows: readonly PortableRow[]): JournalRow[] {
  return rows.map((r) => ({ index: r.index, issueTick: r.issueTick, verb: r.verb, args: r.args }));
}
