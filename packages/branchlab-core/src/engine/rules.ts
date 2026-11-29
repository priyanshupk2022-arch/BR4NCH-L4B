/**
 * Immutable rules artifact, edition 1. Its JCS digest is the `rulesDigest` in every
 * start tuple, so any change to phase ranks, event payload schemas or reaction
 * tables changes replay identity.
 */
import { hashJson } from "../contracts/canonical.ts";
import type { Json } from "../contracts/canonical.ts";

export const ENGINE_VERSION = "1.0.0";
export const GENERATOR_VERSION = "1.0.0";
export const RUBRIC_VERSION = "1.0.0";
export const TICK_MS = 30000;

/** Phase ranks (04 §2). */
export const PHASE = {
  rows: 0,
  changes: 1,
  observations: 2,
  reports: 3,
  acks: 4,
  deliveries: 5,
  guards: 6,
  people: 7,
  actions: 8,
  deadlines: 9,
} as const;

/** Discrete people reactions (T, E, V, M, S), 04 §5 table, applied top to bottom. */
export const REACTIONS = {
  honestUseful: [120, 100, -100, 0, 0],
  supportBriefing: [0, 0, 0, 80, -2],
  unsupportedClaim: [-180, -150, 30, 0, 0],
  fixedByAssurance: [0, 0, -160, 0, 0],
  personalBlame: [-80, -60, 0, -150, 0],
  keptPromise: [100, 80, -60, 0, 0],
  missedPromise: [-600, -400, 320, -200, 8],
  correction: [90, 80, -60, 60, 0],
} as const satisfies Record<string, readonly [number, number, number, number, number]>;

/** Silence deltas per interval with u=1. */
export const SILENCE = { trust: -20, confidence: -30, pressure: 40, morale: -10 } as const;
export const BRIEF_TICKS = 2;
export const EFFICIENCY_BASE_TICKS = 2;

/** Payload field names of every dated event kind, frozen for edition 1. */
export const EVENT_SCHEMA: Readonly<Record<string, readonly string[]>> = {
  "run-init": ["seed", "draws"],
  mutation: ["slot", "target", "value"],
  row: ["flow", "row"],
  write: ["reg", "from", "to", "op", "generation"],
  supersede: ["reg", "op", "cancelled"],
  epoch: ["flow", "epoch", "op"],
  proofWindow: ["flow", "epoch", "end", "pass", "hold"],
  certified: ["flow", "epoch", "pairEnd"],
  observation: ["obs", "value", "symbol", "sampleTick", "expiryTick", "quality", "seats"],
  read: ["seat", "ref"],
  input: ["index", "verb", "action", "cost"],
  counterpart: ["auto", "action", "accepted", "reason"],
  rule: ["rule", "fire"],
  dispatch: ["dispatch", "honest", "useful", "unsupported"],
  delivery: ["dispatch", "group", "rows"],
  reaction: ["group", "row", "delta"],
  promise: ["promise", "state"],
  duty: ["duty", "state", "cycle"],
  assignment: ["duty", "to"],
  ack: ["kind", "target"],
  correction: ["original", "group"],
  diagnosis: ["path", "scope", "inference", "verifiedCause"],
  waste: ["seat", "obs", "ticks"],
  people: ["group", "tickets", "silence"],
  finish: ["intent"],
  "report-unavailable": ["obs", "seat"],
};

export const RULES_ARTIFACT: Json = [
  "bl.rules.1",
  {
    engineVersion: ENGINE_VERSION,
    generatorVersion: GENERATOR_VERSION,
    rubricVersion: RUBRIC_VERSION,
    tickMs: TICK_MS,
    phases: Object.entries(PHASE).map(([name, rank]) => [rank, name]),
    reactions: Object.entries(REACTIONS).map(([name, delta]) => [name, [...delta]]),
    silence: [SILENCE.trust, SILENCE.confidence, SILENCE.pressure, SILENCE.morale],
    briefTicks: BRIEF_TICKS,
    efficiencyBaseTicks: EFFICIENCY_BASE_TICKS,
    eventSchema: Object.keys(EVENT_SCHEMA).sort().map((kind) => [kind, [...(EVENT_SCHEMA[kind] ?? [])]]),
    stateLayout: [
      "start", "tick", "acceptedIndex", "activeInputOrNull", "elapsedCost", "closedThroughTick", "terminalOutcomeOrNull",
      "rngWord", "rngDrawCount", "mutationValues", "registerBank", "registerGenerations", "pendingEvents", "triggerLatches",
      "actorBusyUntil", "actorPolicyLatches", "flowLedgers", "proofEpochs", "observationLedger", "seatReadSets",
      "decisionCitations", "groupLedgers", "dutyCycles", "assignments", "dispatches", "promises", "diagnoses", "datedEvents",
    ],
  },
];

export const RULES_DIGEST = hashJson(RULES_ARTIFACT);
