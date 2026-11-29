/**
 * Closed JSON vocabulary, format 1 (04 §9). Types only; validation lives in content/parse.ts.
 */

import type { JsonObject } from "./canonical.ts";

export type Id = string;
export type Seat = "ops" | "talk";
export const SEATS: readonly Seat[] = ["ops", "talk"];

export const UNITS = ["bool", "enum", "tick", "ms", "bp", "count", "slots", "orders", "attempts", "tickets", "persons", "workers", "connections", "cents"] as const;
export type Unit = (typeof UNITS)[number];

export const FLOW_FIELDS = [
  "offers", "admitted", "refused", "retries", "served", "queue", "rawWaiters", "overflow", "failed", "featureOffers",
  "cpuBp", "poolBp", "failureBp", "latencyMs", "paymentTimeouts", "currentCertified", "epoch",
] as const;
export type FlowField = (typeof FLOW_FIELDS)[number];
export const GROUP_FIELDS = ["trustBp", "confidenceBp", "pressureBp", "moraleBp", "tickets"] as const;
export type GroupField = (typeof GROUP_FIELDS)[number];
export const DUTY_FIELDS = ["open", "acknowledged", "delivered", "dueTick"] as const;
export type DutyField = (typeof DUTY_FIELDS)[number];

export type Ref =
  | readonly ["reg", Id]
  | readonly ["flow", Id, FlowField]
  | readonly ["group", Id, GroupField]
  | readonly ["duty", Id, DutyField]
  | readonly ["seen", Seat, Id]
  | readonly ["clock"];

export const BIN_OPS = ["add", "sub", "min", "max"] as const;
export type BinOp = (typeof BIN_OPS)[number];
export const CMP_OPS = ["eq", "ne", "lt", "le", "gt", "ge"] as const;
export type CmpOp = (typeof CMP_OPS)[number];

export type Expr = Ref | readonly ["lit", Unit, number] | readonly [BinOp, Expr, Expr] | readonly ["as", Unit, Expr];
export type Cond = boolean | readonly ["all", readonly Cond[]] | readonly ["any", readonly Cond[]] | readonly ["not", Cond] | readonly [CmpOp, Expr, Expr];

export type Effect =
  | readonly ["set", Id, Expr, number]
  | readonly ["add", Id, Expr, number]
  | readonly ["ramp", Id, Expr, number, number]
  | readonly ["observe", Id, number]
  | readonly ["report", Id, Seat, number]
  | readonly ["if", Cond, readonly Effect[], readonly Effect[]];

/** Event key (tick, phase, ordinalWithinPhase, inputIndex). */
export type EventKey = readonly [number, number, number, number];
/** Authored selectors resolved at issue time against the actor's frontier. */
export type EventSelector = readonly ["latest", Id] | readonly ["latestDuty", Id, "assignment" | "promise" | "delivery" | "miss"];
export type EventRefInput = EventKey | EventSelector;

export interface Role { readonly id: Id; readonly seat: Seat | null; readonly can: readonly Id[]; readonly approves: readonly Id[] }
export type EntityKind = "role" | "service" | "pool" | "queue" | "feature" | "group" | "clue" | "duty";
export interface Entity { readonly id: Id; readonly kind: EntityKind; readonly label: string; readonly scope: Id }
export type EdgeKind = "depends" | "serves" | "informs" | "owns" | "evidences";
export interface Edge { readonly from: Id; readonly to: Id; readonly kind: EdgeKind }
export type Visibility = "private" | "ops" | "talk" | "both";
export interface Register {
  readonly id: Id; readonly entity: Id; readonly unit: Unit; readonly min: number; readonly max: number;
  readonly initial: number; readonly symbols: readonly Id[]; readonly visibility: Visibility;
}
export type PopUnit = "persons" | "services" | "accounts";
export interface Population { readonly id: Id; readonly unit: PopUnit; readonly label: string; readonly size: number; readonly members: readonly Id[] }

export const FLOW_REGISTER_FIELDS = [
  "offerDelta", "gate", "workers", "warmWorkers", "slotsPerWorker", "connections", "holdMs", "bypassHoldMs", "setupSlots",
  "queueCap", "retryCap", "gain", "qGain", "herd", "offline", "featureOff", "baseMs", "timeoutMs", "slaLatencyMs",
  "fanoutDiv", "orderCents", "featureCents",
] as const;
export type FlowRegisterField = (typeof FLOW_REGISTER_FIELDS)[number];

export interface Flow {
  readonly id: Id; readonly service: Id; readonly pool: Id; readonly queue: Id; readonly feature: Id; readonly dependency: Id;
  readonly population: Id; readonly offers: readonly (readonly [number, number])[];
  readonly offerDelta: Id; readonly gate: Id; readonly workers: Id; readonly warmWorkers: Id; readonly slotsPerWorker: Id;
  readonly connections: Id; readonly holdMs: Id; readonly bypassHoldMs: Id; readonly setupSlots: Id; readonly queueCap: Id;
  readonly retryCap: Id; readonly gain: Id; readonly qGain: Id; readonly herd: Id; readonly offline: Id; readonly featureOff: Id;
  readonly baseMs: Id; readonly timeoutMs: Id; readonly slaLatencyMs: Id; readonly fanoutDiv: Id; readonly orderCents: Id;
  readonly featureCents: Id; readonly priorOffers: number; readonly priorFailed: number; readonly priorBacklog: number;
}

export type GroupKind = "customer" | "executive" | "sales" | "support" | "team" | "liaison";
export interface Group {
  readonly id: Id; readonly entity: Id; readonly population: Id; readonly kind: GroupKind; readonly flows: readonly Id[];
  readonly supportGroup: Id | null; readonly teamGroup: Id | null; readonly trustBp: number; readonly confidenceBp: number;
  readonly pressureBp: number; readonly moraleBp: number; readonly tickets: number;
}

export type Dimension = "impact" | "status" | "cause" | "billing" | "workaround" | "owner" | "estimate" | "containment";
export interface Fact { readonly id: Id; readonly scope: Id; readonly dimension: Dimension; readonly values: readonly Id[]; readonly truth: Ref }
export interface Handover { readonly seat: Seat; readonly source: Id; readonly obs: Id }
export type Quality = "report" | "verified";
export type Acquire = "initial" | "stream" | "probe" | "report";
export interface Observation {
  readonly id: Id; readonly source: Id; readonly scope: Id; readonly channel: Ref; readonly fact: Id | null;
  readonly valueMap: readonly (readonly [number, Id])[]; readonly quality: Quality; readonly visible: readonly Seat[];
  readonly acquire: Acquire; readonly probe: Id | null; readonly costTicks: number; readonly ttlTicks: number;
  readonly epochFlow: Id | null; readonly autoRead: boolean; readonly label: string;
}
export type Pair = readonly [Id, Id];
export type Proof = readonly Pair[];
export interface Claim {
  readonly id: Id; readonly dimension: Dimension; readonly scope: Id; readonly fact: Id; readonly value: Id;
  readonly proof: readonly Proof[]; readonly support: readonly Pair[]; readonly authority: Id | null;
  readonly outcome: Cond | null; readonly estimateObs: Id | null; readonly approvalObs: Id | null;
}
export interface CheckLink { readonly action: Id; readonly obs: Id; readonly predictions: readonly (readonly [Id, Id])[] }
export interface Diagnosis {
  readonly id: Id; readonly path: Id; readonly trigger: Id; readonly mechanism: Id; readonly aliases: readonly Id[];
  readonly impactProof: readonly Proof[]; readonly triggerProof: readonly Proof[]; readonly mechanismProof: readonly Proof[];
  readonly alternatives: readonly Id[]; readonly nextChecks: readonly CheckLink[];
}
export type Verb = "inspect" | "change" | "request" | "send" | "assign" | "ack";
export type Certainty = "confirmed" | "reported" | "suspected" | "unknown";
export type Framing = "neutral" | "blameless" | "blame";
export interface Clause { readonly dimension: Dimension; readonly scope: Id; readonly claim: Id | null; readonly certainty: Certainty; readonly cites: readonly EventRefInput[] }
export type CommitKind = "contact" | "outcome" | "assignment";
export interface Commit { readonly kind: CommitKind; readonly recipient: Id; readonly scope: Id; readonly due: number; readonly claim: Id | null; readonly duty: Id | null }
export interface Dispatch {
  readonly audiences: readonly Id[]; readonly scope: Id; readonly clauses: readonly Clause[]; readonly owner: Id | null;
  readonly nextAction: Id | null; readonly framing: Framing; readonly commitments: readonly Commit[];
  readonly replyTo: readonly EventRefInput[]; readonly assignment: EventRefInput | null; readonly correction: EventRefInput | null;
}
export interface Action {
  readonly id: Id; readonly verb: Verb; readonly label: string; readonly target: Id; readonly scope: Id; readonly roles: readonly Id[];
  readonly command: readonly Id[]; readonly costTicks: number; readonly effectiveDelay: number; readonly guard: Cond;
  readonly proofNeeded: readonly Id[]; readonly impactFlows: readonly Id[]; readonly effects: readonly Effect[];
  readonly obs: readonly Id[]; readonly preset: Dispatch | null;
}
export type RuleMode = "at" | "rise";
export interface Rule { readonly id: Id; readonly when: Cond; readonly mode: RuleMode; readonly maxFires: number; readonly minGap: number; readonly effects: readonly Effect[] }
export type AssignArgs = { readonly duty: Id; readonly to: Id; readonly brief: Dispatch };
export type AckArgs =
  | { readonly kind: "assignment"; readonly duty: Id; readonly assignment: EventRefInput }
  | { readonly kind: "replacement"; readonly original: EventRefInput; readonly replacement: EventRefInput };
export type EmptyArgs = Readonly<Record<string, never>>;
export type ActionArgs = Dispatch | AssignArgs | AckArgs | EmptyArgs;
export interface Auto { readonly id: Id; readonly role: Id; readonly when: Cond; readonly action: Id; readonly args: ActionArgs; readonly maxFires: number; readonly minGap: number }
export type DutyKind = "contact" | "feature" | "billing" | "repair" | "integrity";
export interface Duty {
  readonly id: Id; readonly kind: DutyKind; readonly scope: Id; readonly recipient: Id; readonly owner: Id; readonly openWhen: Cond;
  readonly closeWhen: Cond; readonly firstDue: number; readonly period: number; readonly nextCheck: Id; readonly requiresAck: boolean;
}
export type CostMetric = "burnCents" | "failedOrDegraded" | "blast" | "featureTicks" | "reworkTickets";
export interface Cost { readonly metric: CostMetric; readonly population: Id; readonly budget: number }
export type Axis = "service" | "evidence" | "collateral" | "comms";
export const AXES: readonly Axis[] = ["service", "evidence", "collateral", "comms"];
export type Resource = "pool" | "cpu";
export interface Objective {
  readonly seat: Seat; readonly flow: Id; readonly resource: Resource; readonly failLimitBp: number; readonly useLimitBp: number;
  readonly windowTicks: number; readonly holdWindows: number; readonly targetTicks: number; readonly integrity: Cond;
  readonly contained: Cond; readonly close: Cond; readonly duties: readonly Id[]; readonly costs: readonly Cost[]; readonly partialAxes: readonly Axis[];
}
export interface Slot { readonly id: Id; readonly target: Id; readonly lo: number; readonly hi: number }
export type Setting = readonly [Id, number];
export interface Start {
  readonly id: Id; readonly seed: string; readonly family: Id; readonly billing: Id; readonly overrides: readonly Setting[];
  readonly slots: readonly Slot[]; readonly resource: Resource; readonly failLimitBp: number; readonly useLimitBp: number;
  readonly windowTicks: number; readonly holdWindows: number; readonly targetTicks: number;
}
export interface Hooks {
  readonly instanceEntity: Id; readonly subnetEntity: Id; readonly noiseObs: Id; readonly noiseTicks: readonly number[];
  readonly jitterRule: Id; readonly jitterBase: number;
}
export interface Variation { readonly generator: "mulberry32-1"; readonly starts: readonly Start[]; readonly hooks: Hooks | null }

export type ReservedVerb = "wait" | "read" | "diagnose" | "finish";
export const RESERVED_VERBS: readonly ReservedVerb[] = ["diagnose", "finish", "read", "wait"];
export type FinishIntent = "close" | "handoff" | "unresolved";
export interface DiagnoseArgs {
  readonly path: Id; readonly trigger: Id | null; readonly mechanism: Id | null; readonly certainty: Certainty;
  readonly cites: readonly EventRefInput[]; readonly nextCheck: Id | null;
}
export type InputArgs = ActionArgs | DiagnoseArgs | { readonly ticks: number } | { readonly ref: EventRefInput } | { readonly intent: FinishIntent };

/** Trace inputs carry raw wire args; the engine decodes them at their issue boundary. */
export interface TraceInput { readonly at: number; readonly verb: Id; readonly args: JsonObject }
export const RESULT_FIELDS = ["outcome", "TTR", "verifiedCause", "service", "evidence", "collateral", "comms", "kept", "missed", "openCount"] as const;
export type ResultField = (typeof RESULT_FIELDS)[number];
export type CheckSubject = Ref | readonly ["result", ResultField];
export interface Check { readonly at: number; readonly after: number; readonly subject: CheckSubject; readonly op: CmpOp; readonly value: number | string | null }
export interface Trace { readonly inputs: readonly TraceInput[]; readonly checks: readonly Check[] }
export interface WitnessSet {
  readonly start: Id; readonly seat: Seat; readonly profile: "standard"; readonly difficulty: "standard";
  readonly baseline: Trace; readonly policyA: Trace; readonly policyB: Trace; readonly trap: Trace; readonly repair: Trace;
  readonly stale: Trace; readonly falseClose: Trace; readonly comparisonTick: number;
}

export interface Common {
  readonly tickMs: 30000; readonly horizon: number; readonly roles: readonly Role[]; readonly entities: readonly Entity[];
  readonly edges: readonly Edge[]; readonly registers: readonly Register[]; readonly populations: readonly Population[];
  readonly flows: readonly Flow[]; readonly groups: readonly Group[]; readonly facts: readonly Fact[];
  readonly observations: readonly Observation[]; readonly claims: readonly Claim[]; readonly diagnoses: readonly Diagnosis[];
  readonly actions: readonly Action[]; readonly rules: readonly Rule[]; readonly counterparts: readonly Auto[];
  readonly duties: readonly Duty[]; readonly objectives: readonly Objective[]; readonly handover: readonly Handover[];
}

export interface Scenario {
  readonly formatVersion: 1; readonly scenarioId: Id; readonly scenarioVersion: string; readonly incidentId: Id; readonly seat: Seat;
  readonly engineCompatibility: string; readonly generatorVersion: string; readonly rubricVersion: string; readonly author: string;
  readonly license: "MIT"; readonly licenseNotice: string; readonly fictionalSourceNote: string; readonly objective: string;
  readonly common: Common; readonly variation: Variation; readonly witnesses: readonly WitnessSet[];
}

export const OUTCOMES = ["restored", "contained", "verified-close", "responsible-handoff", "unresolved", "in-progress"] as const;
export type Outcome = (typeof OUTCOMES)[number];
