/**
 * Canonical run state (04 §2). Plain JSON data only: integers, strings, booleans,
 * null, arrays and fixed-schema records. Snapshots are frozen and never mutated;
 * transitions work on a fresh draft, which gives atomic rollback on a fault.
 */
import type { Json } from "../contracts/canonical.ts";
import type { Certainty, Commit, CommitKind, Dimension, EventKey, Framing, Id, Quality, Seat } from "../contracts/scenario.ts";
import type { StartTuple } from "../contracts/replay.ts";

export type Key = EventKey;

export interface FlowRow {
  readonly tick: number;
  readonly epoch: number;
  readonly offers: number;
  readonly admitted: number;
  readonly refused: number;
  readonly retries: number;
  readonly served: number;
  readonly queue: number;
  readonly rawWaiters: number;
  readonly overflow: number;
  readonly failed: number;
  readonly featureOffers: number;
  readonly timeouts: number;
  readonly capacity: number;
  readonly poolBase: number;
  readonly tax: number;
  readonly permits: number;
  readonly slots: number;
  readonly used: number;
  readonly offline: number;
  readonly featureOff: number;
  readonly cpuBp: number | null;
  readonly poolBp: number | null;
  readonly failureBp: number | null;
  readonly latencyMs: number | null;
  readonly paymentTimeouts: number | null;
  readonly protocolErrorBp: number | null;
  readonly slaBad: number;
  readonly burnCents: number;
}

export interface FlowTotals {
  offers: number;
  admitted: number;
  refused: number;
  served: number;
  backlogServed: number;
  failed: number;
  overflow: number;
  retries: number;
  timeouts: number;
  delayed: number;
  featureOffers: number;
  featureTicks: number;
  degraded: number;
  burnCents: number;
  slaBadMs: number;
}

export interface FlowLedger {
  id: Id;
  row: FlowRow | null;
  /** [offerTick, firstOrdinal, count] cohorts, oldest first. */
  fifo: [number, number, number][];
  nextOrdinal: number;
  initialBacklog: number;
  priorFailed: number;
  totals: FlowTotals;
  affected: number[];
  featureLoss: [number, number][];
}

export interface ProofEpoch {
  id: Id;
  epoch: number;
  startTick: number;
  activationOp: string | null;
  openedBy: string[];
  rows: number;
  sumA: number;
  sumD: number;
  sumF: number;
  resourceOk: boolean;
  integrityOk: boolean;
  firstRowTick: number;
  hold: number;
  /** [endTick, pass 0/1, firstRowTick] for completed windows of the current epoch. */
  windows: [number, number, number][];
  certified: number;
  firstPairEnd: number | null;
  /** Every recovery claim ever qualified: [epoch, pairEnd]. */
  episodes: [number, number][];
}

export interface ObservationRecord {
  readonly key: Key;
  readonly obs: Id;
  readonly value: number | null;
  readonly symbol: Id | null;
  readonly sampleTick: number;
  readonly deliveryTick: number;
  readonly expiryTick: number;
  readonly quality: Quality;
  readonly epoch: number | null;
  readonly seats: readonly Seat[];
  /** Rows covered by a certificate reading: [fromTick, toTick] or null. */
  readonly rows: readonly [number, number] | null;
}

export interface GroupLedger {
  id: Id;
  trust: number;
  confidence: number;
  pressure: number;
  morale: number;
  tickets: number;
  lastHonest: number;
  lastBriefing: number;
  lastAssurance: number;
  briefUntil: number;
  reworkTickets: number;
  silenceTicks: number;
}

export interface DutyState {
  id: Id;
  open: number;
  openedAt: number | null;
  closedAt: number | null;
  cycle: number;
  cycleDue: number | null;
  covered: number;
  coveredCycles: number;
  missedCycles: number;
  overdue: number;
  assignment: Key | null;
  acknowledged: number;
  /** Cycles covered by acknowledged liaison delivery. */
  liaisonCycles: number;
}

export interface ClauseJudgment {
  readonly dimension: Dimension;
  readonly scope: Id;
  readonly claim: Id | null;
  readonly certainty: Certainty;
  readonly cites: readonly Key[];
  /** supported | unsupported | calibrated | incomplete | unauthorized | wrongScope */
  readonly verdict: string;
  readonly proof: readonly Key[];
}

export interface CommitJudgment {
  readonly commit: Commit;
  readonly verdict: string;
}

export interface DispatchJudgment {
  readonly honest: boolean;
  readonly useful: boolean;
  readonly unsupported: number;
  readonly supported: number;
  readonly total: number;
  readonly blame: boolean;
  readonly statusClause: boolean;
  readonly verifiedImpact: boolean;
  readonly assurance: boolean;
  readonly ownership: boolean;
  readonly clauses: readonly ClauseJudgment[];
  readonly commitments: readonly CommitJudgment[];
}

export interface DispatchRecord {
  readonly key: Key;
  readonly inputIndex: number;
  readonly speaker: Id;
  readonly responsible: Id;
  readonly audiences: readonly Id[];
  readonly scope: Id;
  readonly owner: Id | null;
  readonly nextAction: Id | null;
  readonly framing: Framing;
  readonly replyTo: readonly Key[];
  readonly assignment: Key | null;
  readonly correction: Key | null;
  readonly judgment: DispatchJudgment;
  readonly sendTick: number;
  readonly deliveryTick: number;
  delivered: Id[];
}

export interface PinnedClause {
  readonly dimension: Dimension;
  readonly scope: Id;
  readonly claim: Id | null;
  readonly certainty: Certainty;
  readonly cites: readonly Key[];
}

/** A delegated brief with citations pinned at assignment. */
export interface PinnedBrief {
  readonly audiences: readonly Id[];
  readonly scope: Id;
  readonly owner: Id | null;
  readonly nextAction: Id | null;
  readonly framing: Framing;
  readonly clauses: readonly PinnedClause[];
  readonly commitments: readonly Commit[];
  readonly replyTo: readonly Key[];
  readonly correction: Key | null;
}

export interface AssignmentRecord {
  readonly key: Key;
  readonly duty: Id;
  readonly from: Id;
  readonly to: Id;
  readonly brief: PinnedBrief;
  readonly judgment: DispatchJudgment;
  acknowledged: number;
  ackKey: Key | null;
  sends: number;
}

export type PromiseState = "pending" | "kept" | "missed" | "renegotiated";
export interface PromiseRecord {
  readonly origin: Key;
  readonly recipient: Id;
  readonly ordinal: number;
  readonly kind: CommitKind;
  readonly scope: Id;
  readonly owner: Id;
  readonly due: number;
  readonly claim: Id | null;
  readonly duty: Id | null;
  readonly actor: Id;
  readonly supported: boolean;
  state: PromiseState;
  closedAt: number | null;
}

export interface CorrectionRecord {
  readonly key: Key;
  readonly original: Key;
  readonly recipients: readonly Id[];
  delivered: Id[];
  acknowledged: Id[];
  credited: Id[];
}

export interface DiagnosisRecord {
  readonly key: Key;
  readonly seat: Seat;
  readonly tick: number;
  readonly path: Id;
  readonly trigger: Id | null;
  readonly mechanism: Id | null;
  readonly certainty: Certainty;
  readonly cites: readonly Key[];
  readonly nextCheck: Id | null;
  readonly scopeMet: boolean;
  readonly inference: number;
  readonly verifiedCause: boolean;
  readonly reason: string;
}

export interface DiagnosisLedger {
  submissions: DiagnosisRecord[];
  /** [seat, wasted paid probe ticks] */
  waste: [Seat, number][];
  /** [seat, paid probe ticks] */
  paid: [Seat, number][];
}

export type DatedEvent = readonly [Key, string, Id | null, Id | null, Json, readonly Key[]];

/** [dueTick, phase, sourceId, originInputIndex, emissionOrdinal, generationOrNull, kind, payload] */
export type ScheduledItem = readonly [number, number, string, number, number, number | null, string, Json];

export interface PendingQueue {
  next: number;
  items: ScheduledItem[];
}

export interface RuleLatch {
  id: Id;
  prior: number;
  fires: number;
  lastFire: number;
}

export interface AutoLatch {
  id: Id;
  prior: number;
  pending: number;
  fires: number;
  lastAccepted: number;
  reserved: number;
}

export interface ActiveInput {
  readonly index: number;
  readonly verb: Id;
  readonly cost: number;
  readonly interruptible: boolean;
  readonly issueTick: number;
}

export interface Terminal {
  readonly intent: string;
  readonly tick: number;
}

export interface RunState {
  start: StartTuple;
  tick: number;
  acceptedIndex: number;
  active: ActiveInput | null;
  elapsed: number;
  closedThroughTick: number;
  terminal: Terminal | null;
  rngWord: number;
  rngDraws: number;
  mutations: [Id, number][];
  registers: number[];
  /** [generation, lastOpOrNull] per register */
  generations: [number, string | null][];
  pending: PendingQueue;
  ruleLatches: RuleLatch[];
  busyUntil: [Id, number][];
  autoLatches: AutoLatch[];
  flows: FlowLedger[];
  proofs: ProofEpoch[];
  observations: ObservationRecord[];
  reads: [Seat, Key[]][];
  citations: [number, Key[]][];
  groups: GroupLedger[];
  duties: DutyState[];
  assignments: AssignmentRecord[];
  dispatches: DispatchRecord[];
  corrections: CorrectionRecord[];
  promises: PromiseRecord[];
  diagnoses: DiagnosisLedger;
  events: DatedEvent[];
}

// ---------------------------------------------------------------- copy-on-write helpers

function cloneJsonLike<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v: unknown) => cloneJsonLike(v)) as T;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) out[key] = cloneJsonLike((value as Record<string, unknown>)[key]);
  return out as T;
}

/**
 * Draft for one transition. Append-only logs (observations, events) and immutable
 * records share structure; every mutable component is deep copied.
 */
export function draftState(s: RunState): RunState {
  return {
    start: s.start,
    tick: s.tick,
    acceptedIndex: s.acceptedIndex,
    active: s.active,
    elapsed: s.elapsed,
    closedThroughTick: s.closedThroughTick,
    terminal: s.terminal,
    rngWord: s.rngWord,
    rngDraws: s.rngDraws,
    mutations: s.mutations,
    registers: [...s.registers],
    generations: s.generations.map(([g, op]) => [g, op]),
    pending: { next: s.pending.next, items: [...s.pending.items] },
    ruleLatches: s.ruleLatches.map((l) => ({ ...l })),
    busyUntil: s.busyUntil.map(([r, t]) => [r, t]),
    autoLatches: s.autoLatches.map((l) => ({ ...l })),
    flows: s.flows.map((f) => cloneJsonLike(f)),
    proofs: s.proofs.map((p) => cloneJsonLike(p)),
    observations: [...s.observations],
    reads: s.reads.map(([seat, keys]) => [seat, [...keys]]),
    citations: [...s.citations],
    groups: s.groups.map((g) => ({ ...g })),
    duties: s.duties.map((d) => ({ ...d })),
    assignments: s.assignments.map((a) => ({ ...a })),
    dispatches: s.dispatches.map((d) => ({ ...d, delivered: [...d.delivered] })),
    corrections: s.corrections.map((c) => ({ ...c, delivered: [...c.delivered], acknowledged: [...c.acknowledged], credited: [...c.credited] })),
    promises: s.promises.map((p) => ({ ...p })),
    diagnoses: { submissions: [...s.diagnoses.submissions], waste: s.diagnoses.waste.map(([a, b]) => [a, b]), paid: s.diagnoses.paid.map(([a, b]) => [a, b]) },
    events: [...s.events],
  };
}

function deepFreeze(value: unknown): void {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze((value as Record<string, unknown>)[key]);
}

/** Freeze a finished snapshot. Shared, already frozen subtrees are skipped. */
export function freezeState(s: RunState): RunState {
  deepFreeze(s);
  return s;
}

// ---------------------------------------------------------------- canonical serialization

function keyJson(k: Key): Json {
  return [k[0], k[1], k[2], k[3]];
}

function toJson(value: unknown): Json {
  if (value === null) return null;
  if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((v: unknown) => toJson(v));
  if (typeof value === "object") {
    const out: Record<string, Json> = {};
    for (const key of Object.keys(value)) {
      const v = (value as Record<string, unknown>)[key];
      if (v === undefined) continue;
      out[key] = toJson(v);
    }
    return out;
  }
  throw new TypeError(`non-JSON state value ${typeof value}`);
}

/** The fixed positional array of 04 §2. */
export function canonicalState(s: RunState): Json {
  return [
    s.start as unknown as Json,
    s.tick,
    s.acceptedIndex,
    toJson(s.active),
    s.elapsed,
    s.closedThroughTick,
    toJson(s.terminal),
    s.rngWord,
    s.rngDraws,
    s.mutations.map(([id, v]) => [id, v]),
    [...s.registers],
    s.generations.map(([g, op]) => [g, op]),
    [s.pending.next, s.pending.items.map((item) => toJson(item))],
    s.ruleLatches.map((l) => toJson(l)),
    s.busyUntil.map(([r, t]) => [r, t]),
    s.autoLatches.map((l) => toJson(l)),
    s.flows.map((f) => toJson(f)),
    s.proofs.map((p) => toJson(p)),
    s.observations.map((o) => toJson(o)),
    s.reads.map(([seat, keys]) => [seat, keys.map(keyJson)]),
    s.citations.map(([i, keys]) => [i, keys.map(keyJson)]),
    s.groups.map((g) => toJson(g)),
    s.duties.map((d) => toJson(d)),
    s.assignments.map((a) => toJson(a)),
    [s.dispatches.map((d) => toJson(d)), s.corrections.map((c) => toJson(c))],
    s.promises.map((p) => toJson(p)),
    toJson(s.diagnoses),
    s.events.map((e) => toJson(e)),
  ];
}

export function keyEq(a: Key, b: Key): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

export function keyCmp(a: Key, b: Key): number {
  for (let i = 0; i < 4; i += 1) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function seatReads(s: RunState, seat: Seat): Key[] {
  for (const [st, keys] of s.reads) if (st === seat) return keys;
  return [];
}
