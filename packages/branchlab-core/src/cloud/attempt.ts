/**
 * Verified Daily attempt (03 §5 "Verifier protocol", 07 §4 V7). One pure module serves the
 * browser (building the consented envelope and its claimed digest) and the Edge verifier
 * (replaying it from zero against the pinned edition). The server never accepts client
 * checkpoints, RNG state, wall time or a custom scenario here: only the ordered semantic inputs.
 */
import type { Json } from "../contracts/canonical.ts";
import { CanonicalError, hashJson, isJsonArray, jcsBytes, parseCanonicalJson } from "../contracts/canonical.ts";
import { DecodeError, arr, bool, int, literal, nullable, obj, oneOf, seat as seatDecoder, txt } from "../contracts/decode.ts";
import type { D } from "../contracts/decode.ts";
import { gradeDigest, replayDigest, stateDigest } from "../contracts/replay.ts";
import type { JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Seat } from "../contracts/scenario.ts";
import { Meter } from "../engine/budget.ts";
import { DEFAULT_LIMITS } from "../engine/budget.ts";
import { evaluateRun, gradeJson } from "../engine/evaluateRun.ts";
import { EngineFault, isBudgetFault } from "../engine/fault.ts";
import { makeStart } from "../engine/initRun.ts";
import type { CompiledScenario } from "../engine/model.ts";
import { boundaryOf, replayRows } from "../engine/replay.ts";
import { TICK_MS } from "../engine/rules.ts";
import { canonicalState } from "../engine/state.ts";
import { dailyIndex, isUtcDate, previousUtcDate } from "./daily.ts";
import type { OrderedStart } from "./daily.ts";

export const ATTEMPT_FORMAT = "branchlab-attempt";
export const ATTEMPT_VERSION = 1;
/** 03 §5: 64 KiB on the wire. The attempt is sent uncompressed, so expanded equals wire (≤ 256 KiB). */
export const MAX_ATTEMPT_BYTES = 64 * 1024;
export const MAX_ATTEMPT_DECISIONS = 1024;
/** Verification work: 10,000 engine events and the per-witness fuel of 04 §10. */
export const VERIFY_LIMITS = { ...DEFAULT_LIMITS, eventsPerWitness: 10_000, eventsPerFile: 10_000, fuelPerFile: DEFAULT_LIMITS.fuelPerWitness };

export const EXPOSURES = ["hint", "reveal", "guided", "restart", "return", "fork", "reference-play"] as const;
export type Exposure = (typeof EXPOSURES)[number];

export interface AttemptStart {
  readonly scenarioId: string; readonly scenarioVersion: string; readonly contentHash: string; readonly incidentId: string;
  readonly engineVersion: string; readonly rulesDigest: string; readonly generatorVersion: string; readonly rubricVersion: string;
  readonly seed: string; readonly seat: Seat; readonly entryProfile: string; readonly difficulty: string;
  readonly dailyDate: string; readonly dailyEdition: string;
}

export interface AttemptEnvelope {
  readonly format: typeof ATTEMPT_FORMAT;
  readonly version: typeof ATTEMPT_VERSION;
  /** Stable for explicit retries of the same submission (idempotency). */
  readonly requestId: string;
  readonly start: AttemptStart;
  /** Ordered accepted inputs `[index, issueTick, verb, args]` of one unbranched root, 1…n. */
  readonly rows: readonly (readonly [number, number, string, Json])[];
  /** Final boundary of the finished run. */
  readonly boundary: { readonly index: number; readonly digest: string };
  /** Client's replay digest of the result, checked for integrity; never trusted as a score. */
  readonly claimed: string | null;
  /** Local first-attempt and exposure facts (03 §5 "Entry and consent"). */
  readonly facts: { readonly firstAttempt: boolean; readonly exposure: readonly Exposure[] };
}

export type AttemptRejection =
  | "malformed" | "too-large" | "unsupported" | "late" | "start-mismatch" | "ineligible"
  | "sequence" | "illegal" | "budget" | "unfinished" | "boundary" | "integrity";

export class AttemptError extends Error {
  readonly code: AttemptRejection;
  constructor(code: AttemptRejection, reason: string) {
    super(reason);
    this.name = "AttemptError";
    this.code = code;
  }
}

const HEX64 = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fail = (path: string, reason: string): never => {
  throw new DecodeError(path, reason);
};
const digest: D<string> = (v, path) => (typeof v === "string" && HEX64.test(v) ? v : fail(path, "expected 64 lowercase hex digits"));
const uuid: D<string> = (v, path) => (typeof v === "string" && UUID.test(v) ? v : fail(path, "expected a lowercase UUID"));
const date: D<string> = (v, path) => (typeof v === "string" && isUtcDate(v) ? v : fail(path, "expected a UTC date YYYY-MM-DD"));
const row: D<readonly [number, number, string, Json]> = (v, path) => {
  if (!isJsonArray(v) || v.length !== 4) return fail(path, "expected [index, issueTick, verb, args]");
  const args = v[3];
  if (args === undefined) return fail(`${path}[3]`, "missing arguments");
  return [int(1, MAX_ATTEMPT_DECISIONS)(v[0], `${path}[0]`), int(0, 240)(v[1], `${path}[1]`), txt(64)(v[2], `${path}[2]`), args] as const;
};

const startDecoder: D<AttemptStart> = obj<AttemptStart>({
  scenarioId: txt(96), scenarioVersion: txt(96), contentHash: digest, incidentId: txt(96), engineVersion: txt(96), rulesDigest: digest,
  generatorVersion: txt(96), rubricVersion: txt(96), seed: txt(10), seat: seatDecoder, entryProfile: txt(32), difficulty: txt(32),
  dailyDate: date, dailyEdition: digest,
});

const envelopeDecoder: D<AttemptEnvelope> = obj<AttemptEnvelope>({
  format: literal(ATTEMPT_FORMAT),
  version: literal(ATTEMPT_VERSION),
  requestId: uuid,
  start: startDecoder,
  rows: arr(row, MAX_ATTEMPT_DECISIONS, 1),
  boundary: obj<{ index: number; digest: string }>({ index: int(1, MAX_ATTEMPT_DECISIONS), digest }),
  claimed: nullable(digest),
  facts: obj<{ firstAttempt: boolean; exposure: Exposure[] }>({ firstAttempt: bool, exposure: arr(oneOf(EXPOSURES), EXPOSURES.length) }),
});

export function startTuple(s: AttemptStart): StartTuple {
  return [s.scenarioId, s.scenarioVersion, s.contentHash, s.incidentId, s.engineVersion, s.rulesDigest, s.generatorVersion, s.rubricVersion, s.seed, s.seat, s.entryProfile, s.difficulty, s.dailyDate, s.dailyEdition];
}

export function attemptStart(t: StartTuple): AttemptStart {
  const dailyDate = t[12];
  const dailyEdition = t[13];
  if (dailyDate === null || dailyEdition === null) throw new AttemptError("ineligible", "only a Daily start can be submitted");
  return {
    scenarioId: t[0], scenarioVersion: t[1], contentHash: t[2], incidentId: t[3], engineVersion: t[4], rulesDigest: t[5], generatorVersion: t[6], rubricVersion: t[7],
    seed: t[8], seat: t[9], entryProfile: t[10], difficulty: t[11], dailyDate, dailyEdition,
  };
}

export function encodeAttempt(e: AttemptEnvelope): Uint8Array {
  const bytes = jcsBytes(e as unknown as Json);
  if (bytes.length > MAX_ATTEMPT_BYTES) throw new AttemptError("too-large", `the attempt is ${String(bytes.length)} bytes, over ${String(MAX_ATTEMPT_BYTES)}`);
  return bytes;
}

/** Bounded strict decode. Rejects size before parsing, duplicate keys, non-integers and unknown fields. */
export function decodeAttempt(bytes: Uint8Array): AttemptEnvelope {
  if (bytes.length > MAX_ATTEMPT_BYTES) throw new AttemptError("too-large", `the attempt is ${String(bytes.length)} bytes, over ${String(MAX_ATTEMPT_BYTES)}`);
  let value: Json;
  try {
    value = parseCanonicalJson(bytes, { maxBytes: MAX_ATTEMPT_BYTES, maxDepth: 16 });
  } catch (error) {
    if (error instanceof CanonicalError) throw new AttemptError("malformed", error.message);
    throw error;
  }
  try {
    return envelopeDecoder(value, "attempt");
  } catch (error) {
    if (error instanceof DecodeError) throw new AttemptError("malformed", error.message);
    throw error;
  }
}

/** The reviewed, pinned edition loaded inside the verifier deployment. */
export interface VerifierEdition {
  readonly incidentId: string;
  readonly editionDigest: string;
  readonly starts: readonly OrderedStart[];
  readonly ops: CompiledScenario;
  readonly talk: CompiledScenario;
  /** Both seat files carry practitioner review; an unreviewed edition has no official cohort. */
  readonly reviewed: boolean;
}

/** 07 V7: day, daily edition, scenario ID/version, content hash, engine/generator/rubric, seed, seat, entry profile, difficulty. */
export type CohortTuple = readonly [string, string, string, string, string, string, string, string, string, Seat, string, string];

export function cohortTuple(s: AttemptStart): CohortTuple {
  return [s.dailyDate, s.dailyEdition, s.scenarioId, s.scenarioVersion, s.contentHash, s.engineVersion, s.generatorVersion, s.rubricVersion, s.seed, s.seat, s.entryProfile, s.difficulty];
}

/** Cohort ID: SHA-256 of the canonical cohort tuple. The browser and the verifier derive the same value. */
export function cohortId(tuple: CohortTuple): string {
  return hashJson(["branchlab-cohort-v1", ...tuple]);
}

export interface AttemptMetrics {
  readonly outcome: string;
  readonly ttrMs: number | null;
  readonly firstUpdateMs: number | null;
  readonly failedOrders: number;
  readonly featureLossMs: number;
  readonly kept: number;
  readonly missed: number;
}

export interface VerifiedAttempt {
  readonly cohort: CohortTuple;
  readonly seat: Seat;
  readonly day: string;
  readonly metrics: AttemptMetrics;
  readonly replayDigest: string;
  readonly decisions: number;
  readonly events: number;
  readonly fuel: number;
}

/** The official start of a Daily for one seat and UTC date. */
export function officialStart(edition: VerifierEdition, seat: Seat, day: string): StartTuple {
  const index = dailyIndex(edition.editionDigest, day, edition.starts.length);
  const start = edition.starts[index];
  if (start === undefined) throw new RangeError("daily index outside the start list");
  const compiled = seat === "ops" ? edition.ops : edition.talk;
  return makeStart(compiled, { startId: start.id, seat, dailyDate: day, dailyEdition: edition.editionDigest });
}

function sameTuple(a: StartTuple, b: StartTuple): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Result of replaying rows from zero; shared by the client claim and the verifier. */
export function replayAttempt(compiled: CompiledScenario, start: StartTuple, rows: readonly JournalRow[]): { readonly digest: string; readonly boundary: string; readonly terminal: boolean; readonly metrics: AttemptMetrics; readonly events: number; readonly fuel: number } {
  const meter = new Meter(VERIFY_LIMITS);
  const result = replayRows(compiled, start, rows, { meter, index: false });
  const state = result.state;
  const prefix = result.prefixes[result.prefixes.length - 1] ?? "";
  const b = boundaryOf(state, prefix);
  const grade = evaluateRun(compiled, state);
  const s = stateDigest(canonicalState(state));
  const g = gradeDigest(gradeJson(grade));
  return {
    digest: replayDigest(prefix, b.cursor, s, g),
    boundary: b.digest,
    terminal: state.terminal !== null,
    metrics: {
      outcome: grade.outcome,
      ttrMs: grade.outcome === "restored" ? grade.measures.ttrMs : null,
      firstUpdateMs: grade.measures.firstUpdateMs,
      failedOrders: grade.measures.failedOrders,
      featureLossMs: grade.measures.featureTicks * TICK_MS,
      kept: grade.kept,
      missed: grade.missed,
    },
    events: meter.events,
    fuel: meter.fuel,
  };
}

export function journalOf(rows: AttemptEnvelope["rows"]): JournalRow[] {
  return rows.map(([index, issueTick, verb, args]) => ({ index, issueTick, verb, args }));
}

/**
 * Trusted replay from zero (03 §5 steps 1–3). `serverDay` is the server's UTC calendar date;
 * the current and the previous UTC day are accepted. Fails closed with a typed rejection.
 */
export function verifyAttempt(edition: VerifierEdition, envelope: AttemptEnvelope, serverDay: string): VerifiedAttempt {
  const s = envelope.start;
  const day = s.dailyDate;
  if (!edition.reviewed) throw new AttemptError("unsupported", "this edition has no reviewed official Daily");
  if (s.dailyEdition !== edition.editionDigest) throw new AttemptError("unsupported", "the attempt names a different Daily edition");
  if (day !== serverDay && day !== previousUtcDate(serverDay)) throw new AttemptError("late", `only ${serverDay} and the previous UTC day are accepted`);
  if (!envelope.facts.firstAttempt || envelope.facts.exposure.length > 0) {
    throw new AttemptError("ineligible", envelope.facts.firstAttempt ? `known exposure: ${envelope.facts.exposure.join(", ")}` : "not the first attempt for this day and seat");
  }
  const expected = officialStart(edition, s.seat, day);
  if (!sameTuple(expected, startTuple(s))) throw new AttemptError("start-mismatch", "the start is not the official Daily start for this day and seat");
  envelope.rows.forEach((r, i) => {
    if (r[0] !== i + 1) throw new AttemptError("sequence", `row ${String(i + 1)} has index ${String(r[0])}`);
  });
  if (envelope.boundary.index !== envelope.rows.length) throw new AttemptError("boundary", "the final boundary is not the last accepted input");
  const compiled = s.seat === "ops" ? edition.ops : edition.talk;
  let replay: ReturnType<typeof replayAttempt>;
  try {
    replay = replayAttempt(compiled, expected, journalOf(envelope.rows));
  } catch (error) {
    if (isBudgetFault(error)) throw new AttemptError("budget", "verification work budget exhausted");
    if (error instanceof EngineFault) throw new AttemptError("illegal", error.message);
    throw error;
  }
  if (!replay.terminal) throw new AttemptError("unfinished", "the run has not finished");
  if (replay.boundary !== envelope.boundary.digest) throw new AttemptError("boundary", "the final boundary digest does not match the replay");
  if (envelope.claimed !== null && envelope.claimed !== replay.digest) throw new AttemptError("integrity", "the claimed result does not match the replay");
  return { cohort: cohortTuple(s), seat: s.seat, day, metrics: replay.metrics, replayDigest: replay.digest, decisions: envelope.rows.length, events: replay.events, fuel: replay.fuel };
}
