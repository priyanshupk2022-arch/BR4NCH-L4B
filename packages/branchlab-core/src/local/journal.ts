/**
 * Local journal records, strict decoders, commit plans and chain verification (03 §4, 04 §8).
 * Pure: no DOM, storage, timers or network. Every record read back from a device store is
 * decoded here, and anything that fails is reported as a problem rather than dropped.
 */
import type { Json } from "../contracts/canonical.ts";
import { isJsonArray } from "../contracts/canonical.ts";
import { DecodeError, arr, bool, int, literal, nullable, obj, oneOf, seat as seatDecoder } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import { inputPrefix, rootPrefix } from "../contracts/replay.ts";
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Seat } from "../contracts/scenario.ts";

export const LOCAL_FORMAT = 1;
/** Checkpoint cadence in accepted decisions (03 §4, 04 §8). */
export const CHECKPOINT_EVERY = 32;
export const STORE_NAMES = ["runs", "branches", "decisions", "checkpoints", "content", "imports", "practice"] as const;
export type StoreName = (typeof STORE_NAMES)[number];

export type RunMode = "standard" | "replay" | "daily" | "practice";
export type RunOrigin = "local" | "imported";

export interface RunRecord {
  readonly format: 1;
  readonly runId: string;
  readonly start: StartTuple;
  /** Variation ID inside the scenario file. Internal: blind play shows only the neutral seed. */
  readonly startId: string;
  readonly mode: RunMode;
  readonly origin: RunOrigin;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface HeadRef {
  readonly digest: string;
  readonly prefix: string;
  readonly index: number;
  readonly cursor: Cursor;
  readonly tick: number;
}

export interface BranchRecord {
  readonly format: 1;
  readonly branchId: string;
  readonly runId: string;
  readonly name: string;
  readonly parent: { readonly branchId: string; readonly cursor: Cursor } | null;
  readonly head: HeadRef;
  /** The previous validated generation of this branch, kept reachable (03 §4 write policy). */
  readonly prior: HeadRef | null;
  readonly generation: number;
  readonly updatedAt: number;
}

/** One accepted semantic decision plus its receipt sidecar. Keyed by (runId, prefix). */
export interface DecisionRecord {
  readonly format: 1;
  readonly runId: string;
  readonly prefix: string;
  readonly parentPrefix: string;
  readonly index: number;
  readonly issueTick: number;
  readonly verb: string;
  /** Semantic arguments as hashed, including `cutWait` when the previous wait was cut. */
  readonly args: Json;
  readonly requestId: string;
  readonly branchId: string;
  readonly expectedHead: string;
  readonly head: string;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly cost: number;
  readonly events: number;
}

export type CheckpointKind = "start" | "every-32" | "head";

export interface CheckpointRecord {
  readonly format: 1;
  readonly runId: string;
  readonly boundary: string;
  readonly prefix: string;
  readonly index: number;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly kind: CheckpointKind;
  readonly stateDigest: string;
  /** Full canonical logical state at this boundary: pending work, queues, PRNG cursor, evidence, duties. */
  readonly state: Json;
}

export interface ContentRecord {
  readonly format: 1;
  readonly contentHash: string;
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly seat: Seat;
  readonly text: string;
  readonly gateVersion: string;
  /** This installation's own gate receipt (summary of the pass receipts). Importer receipts carry no authority. */
  readonly receipt: Json;
  readonly admittedAt: number;
}

export interface ImportRecord {
  readonly format: 1;
  readonly key: string;
  readonly kind: "tree" | "scenario" | "pack" | "moment";
  readonly target: string;
  readonly importedAt: number;
}

export interface SeatLedger {
  readonly format: 1;
  readonly key: string;
  readonly kind: "seat";
  readonly seat: Seat;
  readonly finished: readonly { readonly runId: string; readonly seed: string; readonly outcome: string; readonly tick: number }[];
}

export interface DailyLedger {
  readonly format: 1;
  readonly key: string;
  readonly kind: "daily";
  readonly date: string;
  readonly seat: Seat;
  readonly edition: string;
  readonly firstRunId: string;
  readonly completed: boolean;
  readonly outcome: string | null;
  readonly exposed: boolean;
}

export interface ExposureLedger {
  readonly format: 1;
  readonly key: string;
  readonly kind: "exposure";
  readonly contentHash: string;
  readonly seed: string;
  readonly via: "reference-play" | "fork";
  readonly firstAt: number;
}

/**
 * Typed measures of one finished branch (04 §6 "Typed measures and rank", AC-26). Rank uses the
 * distinct (incident, seed, seat) set, independent of branch or run IDs and content re-import.
 */
export interface MeasureLedger {
  readonly format: 1;
  readonly key: string;
  readonly kind: "measure";
  readonly runId: string;
  readonly branchId: string;
  readonly seat: Seat;
  readonly incidentId: string;
  readonly contentHash: string;
  readonly seed: string;
  /** The finished case was a release-reviewed file. Private and imported cases are practice feedback only. */
  readonly reviewed: boolean;
  readonly outcome: string;
  /** Ticks from onset to the first qualifying restored pair, null when not restored. */
  readonly ttrTicks: number | null;
  /** Ticks to the first delivered scoped status update, null when none was delivered. */
  readonly firstUpdateTicks: number | null;
  readonly verifiedCause: boolean;
  readonly tick: number;
  readonly finishedAt: number;
}

export type PracticeRecord = SeatLedger | DailyLedger | ExposureLedger | MeasureLedger;

/** Everything one accepted command (or a retry of the unsaved tail) writes in one transaction. */
export interface CommitPlan {
  readonly runId: string;
  /** Written with the branch: creates the run on first commit, refreshes `updatedAt` afterwards. */
  readonly run: RunRecord;
  readonly branchId: string;
  /** Head the stored branch must still have. `null` means the branch must not exist yet. */
  readonly expectedHead: string | null;
  readonly branch: BranchRecord;
  readonly decisions: readonly DecisionRecord[];
  readonly checkpoints: readonly CheckpointRecord[];
  /** Superseded head checkpoints (boundary digests) of this run to remove in the same transaction. */
  readonly dropCheckpoints: readonly string[];
  readonly practice: readonly PracticeRecord[];
}

/** A verified import, attached in one transaction. The run must not already exist. */
export interface ImportPlan {
  readonly run: RunRecord;
  readonly branches: readonly BranchRecord[];
  readonly decisions: readonly DecisionRecord[];
  readonly checkpoints: readonly CheckpointRecord[];
  readonly content: readonly ContentRecord[];
  readonly imports: readonly ImportRecord[];
}

export type StorageErrorCode = "denied" | "quota" | "conflict" | "aborted" | "unavailable" | "corrupt" | "exists";

export class StorageError extends Error {
  readonly code: StorageErrorCode;
  /** Current stored head on a conflict. */
  readonly currentHead: string | null;
  constructor(code: StorageErrorCode, message: string, currentHead: string | null = null) {
    super(message);
    this.name = "StorageError";
    this.code = code;
    this.currentHead = currentHead;
  }
}

export interface RecordProblem {
  readonly store: StoreName;
  readonly key: string;
  readonly reason: string;
}

export interface LoadedRun {
  readonly run: RunRecord;
  readonly branches: readonly BranchRecord[];
  readonly decisions: readonly DecisionRecord[];
  readonly checkpoints: readonly CheckpointRecord[];
  readonly problems: readonly RecordProblem[];
}

export interface RunIndex {
  readonly runs: readonly RunRecord[];
  readonly branches: readonly BranchRecord[];
  readonly problems: readonly RecordProblem[];
}

export interface StorageEstimate {
  readonly usage: number | null;
  readonly quota: number | null;
}

/** The device store contract shared by IndexedDB and the in-memory store. Failures reject with StorageError. */
export interface LocalStore {
  readonly kind: "indexeddb" | "memory";
  readonly name: string;
  commit(plan: CommitPlan): Promise<void>;
  importRun(plan: ImportPlan): Promise<void>;
  putContent(records: readonly ContentRecord[], imports: readonly ImportRecord[]): Promise<void>;
  putPractice(records: readonly PracticeRecord[]): Promise<void>;
  listRuns(): Promise<RunIndex>;
  loadRun(runId: string): Promise<LoadedRun | null>;
  listContent(): Promise<{ readonly records: readonly ContentRecord[]; readonly problems: readonly RecordProblem[] }>;
  getImport(key: string): Promise<ImportRecord | null>;
  listPractice(): Promise<{ readonly records: readonly PracticeRecord[]; readonly problems: readonly RecordProblem[] }>;
  deleteRun(runId: string): Promise<void>;
  /** Remove regenerable every-32 checkpoints (03 §4 space policy). Returns the number removed. */
  pruneCheckpoints(): Promise<number>;
  estimate(): Promise<StorageEstimate>;
  close(): void;
}

// ---------------------------------------------------------------- decoders

const HEX64 = /^[0-9a-f]{64}$/;
const UUIDISH = /^[A-Za-z0-9-]{1,64}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function fail(path: string, reason: string): never {
  throw new DecodeError(path, reason);
}

export const digest: D<string> = (v, path) => {
  if (typeof v !== "string" || !HEX64.test(v)) fail(path, "expected 64 lowercase hex digits");
  return v;
};

export const localId: D<string> = (v, path) => {
  if (typeof v !== "string" || !UUIDISH.test(v)) fail(path, "expected a local identifier");
  return v;
};

export function text(maxLength: number): D<string> {
  return (v, path) => {
    if (typeof v !== "string") fail(path, "expected text");
    if (v.length > maxLength) fail(path, `text longer than ${String(maxLength)} characters`);
    return v;
  };
}

export const utcDate: D<string> = (v, path) => {
  if (typeof v !== "string" || !DATE_RE.test(v)) fail(path, "expected a YYYY-MM-DD date");
  return v;
};

const time: D<number> = int(0, Number.MAX_SAFE_INTEGER);
const tick: D<number> = int(0, 240);
const decisionIndex: D<number> = int(0, 4096);

export const cursor: D<Cursor> = (v, path) => {
  if (!isJsonArray(v) || v.length !== 2) fail(path, "expected [index, elapsed]");
  return [decisionIndex(v[0], `${path}[0]`), int(0, 240)(v[1], `${path}[1]`)] as const;
};

export const json: D<Json> = (v, path) => {
  if (v === undefined) fail(path, "missing value");
  return v;
};

const nullableText = (n: number): D<string | null> => nullable(text(n));

export const startTuple: D<StartTuple> = (v, path) => {
  if (!isJsonArray(v) || v.length !== 14) fail(path, "expected a 14-field start tuple");
  const s = (i: number, n = 96) => text(n)(v[i], `${path}[${String(i)}]`);
  return [
    s(0), s(1), digest(v[2], `${path}[2]`), s(3), s(4), digest(v[5], `${path}[5]`), s(6), s(7), s(8),
    seatDecoder(v[9], `${path}[9]`), s(10), s(11), nullableText(10)(v[12], `${path}[12]`), nullable(digest)(v[13], `${path}[13]`),
  ] as const;
};

const headRef: D<HeadRef> = obj<HeadRef>({ digest, prefix: digest, index: decisionIndex, cursor, tick });

export const runRecord: D<RunRecord> = obj<RunRecord>({
  format: literal(1), runId: localId, start: startTuple, startId: text(64), mode: oneOf(["standard", "replay", "daily", "practice"] as const),
  origin: oneOf(["local", "imported"] as const), createdAt: time, updatedAt: time,
});

export const branchRecord: D<BranchRecord> = obj<BranchRecord>({
  format: literal(1), branchId: localId, runId: localId, name: text(160),
  parent: nullable(obj<{ branchId: string; cursor: Cursor }>({ branchId: localId, cursor })),
  head: headRef, prior: nullable(headRef), generation: int(0, Number.MAX_SAFE_INTEGER), updatedAt: time,
});

export const decisionRecord: D<DecisionRecord> = obj<DecisionRecord>({
  format: literal(1), runId: localId, prefix: digest, parentPrefix: digest, index: int(1, 4096), issueTick: tick, verb: text(64), args: json,
  requestId: localId, branchId: localId, expectedHead: digest, head: digest, cursor, tick, cost: int(0, 240), events: int(0, 1_000_000),
});

export const checkpointRecord: D<CheckpointRecord> = obj<CheckpointRecord>({
  format: literal(1), runId: localId, boundary: digest, prefix: digest, index: decisionIndex, cursor, tick,
  kind: oneOf(["start", "every-32", "head"] as const), stateDigest: digest, state: json,
});

export const contentRecord: D<ContentRecord> = obj<ContentRecord>({
  format: literal(1), contentHash: digest, scenarioId: text(64), scenarioVersion: text(32), seat: seatDecoder, text: text(256 * 1024),
  gateVersion: text(32), receipt: json, admittedAt: time,
});

export const importRecord: D<ImportRecord> = obj<ImportRecord>({
  format: literal(1), key: digest, kind: oneOf(["tree", "scenario", "pack", "moment"] as const), target: text(96), importedAt: time,
});

const seatLedger: D<SeatLedger> = obj<SeatLedger>({
  format: literal(1), key: text(96), kind: literal("seat"), seat: seatDecoder,
  finished: arr(obj<{ runId: string; seed: string; outcome: string; tick: number }>({ runId: localId, seed: text(10), outcome: text(32), tick }), 4096),
});
const dailyLedger: D<DailyLedger> = obj<DailyLedger>({
  format: literal(1), key: text(96), kind: literal("daily"), date: utcDate, seat: seatDecoder, edition: digest, firstRunId: localId,
  completed: bool, outcome: nullableText(32), exposed: bool,
});
const exposureLedger: D<ExposureLedger> = obj<ExposureLedger>({
  format: literal(1), key: text(160), kind: literal("exposure"), contentHash: digest, seed: text(10), via: oneOf(["reference-play", "fork"] as const), firstAt: time,
});

const nullableTick: D<number | null> = nullable(tick);
const measureLedger: D<MeasureLedger> = obj<MeasureLedger>({
  format: literal(1), key: text(160), kind: literal("measure"), runId: localId, branchId: localId, seat: seatDecoder, incidentId: text(64),
  contentHash: digest, seed: text(10), reviewed: bool, outcome: text(32), ttrTicks: nullableTick, firstUpdateTicks: nullableTick,
  verifiedCause: bool, tick, finishedAt: time,
});

export const practiceRecord: D<PracticeRecord> = (v, path) => {
  const kind = typeof v === "object" && v !== null && !Array.isArray(v) ? (v as { readonly kind?: Json }).kind : undefined;
  if (kind === "seat") return seatLedger(v, path);
  if (kind === "daily") return dailyLedger(v, path);
  if (kind === "exposure") return exposureLedger(v, path);
  if (kind === "measure") return measureLedger(v, path);
  return fail(`${path}.kind`, "expected seat, daily, exposure or measure");
};

/** Decode one stored value; a failure becomes a named problem, never a silent drop. */
export function decodeStored<T>(decoder: D<T>, store: StoreName, key: string, value: unknown): { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problem: RecordProblem } {
  try {
    return { ok: true, value: decoder(value as Json, store) };
  } catch (error) {
    if (error instanceof DecodeError) return { ok: false, problem: { store, key, reason: error.message } };
    throw error;
  }
}

// ---------------------------------------------------------------- chain verification

export type ChainResult =
  | { readonly ok: true; readonly rows: readonly JournalRow[]; readonly decisions: readonly DecisionRecord[] }
  | { readonly ok: false; readonly index: number | null; readonly reason: string };

/**
 * Walk parent links from a head prefix back to P0, recomputing every P_i (04 §1). Returns the
 * ordered journal rows, or the first decision that is missing, out of order or altered.
 */
export function chainTo(start: StartTuple, head: HeadRef, byPrefix: ReadonlyMap<string, DecisionRecord>): ChainResult {
  const p0 = rootPrefix(start);
  const out: DecisionRecord[] = [];
  let current = head.prefix;
  for (let n = head.index; n > 0; n -= 1) {
    const d = byPrefix.get(current);
    if (d === undefined) return { ok: false, index: n, reason: `decision ${String(n)} is missing from this device` };
    if (d.index !== n) return { ok: false, index: n, reason: `decision ${String(n)} is stored with index ${String(d.index)}` };
    let recomputed: string;
    try {
      recomputed = inputPrefix(d.parentPrefix, d.index, d.issueTick, d.verb, d.args);
    } catch (error) {
      return { ok: false, index: n, reason: `decision ${String(n)} cannot be hashed: ${error instanceof Error ? error.message : String(error)}` };
    }
    if (recomputed !== d.prefix) return { ok: false, index: n, reason: `decision ${String(n)} does not match its digest` };
    out.push(d);
    current = d.parentPrefix;
  }
  if (current !== p0) return { ok: false, index: null, reason: "the decision chain does not reach this run's start" };
  out.reverse();
  return { ok: true, decisions: out, rows: out.map((d) => ({ index: d.index, issueTick: d.issueTick, verb: d.verb, args: d.args })) };
}

/** Checkpoint kinds due when decisions (from, to] are committed with head index `to`. */
export function checkpointIndicesDue(from: number, to: number): readonly number[] {
  const due: number[] = [];
  for (let i = Math.floor(from / CHECKPOINT_EVERY) * CHECKPOINT_EVERY + CHECKPOINT_EVERY; i <= to; i += CHECKPOINT_EVERY) due.push(i);
  return due;
}

export function practiceKey(kind: "seat", seat: Seat): string;
export function practiceKey(kind: "daily", date: string, seat: Seat): string;
export function practiceKey(kind: "exposure", contentHash: string, seed: string): string;
export function practiceKey(kind: "measure", runId: string, branchId: string): string;
export function practiceKey(kind: "seat" | "daily" | "exposure" | "measure", a: string, b?: string): string {
  return b === undefined ? `${kind}:${a}` : `${kind}:${a}:${b}`;
}
