/**
 * Role-visible seat projection (04 §11). Hidden truth registers, private registers,
 * unread evidence values and other seats' frontiers never appear here.
 */
import type { Certainty, Commit, Dimension, EventKey, Framing, Id, Outcome, Quality, Seat, Verb } from "./scenario.ts";
import type { Cursor } from "./replay.ts";

export interface ProjectedObservation {
  readonly key: EventKey;
  readonly obs: Id;
  readonly label: string;
  readonly value: number | null;
  readonly symbol: Id | null;
  readonly sampleTick: number;
  readonly expiryTick: number;
  readonly fresh: boolean;
  readonly quality: Quality;
  /** Interval rows a certificate reading covers, [fromTick, toTick], or null for a point reading. */
  readonly rows: readonly [number, number] | null;
}

export interface ProjectedAction {
  readonly id: Id;
  readonly label: string;
  readonly verb: Verb;
  readonly costTicks: number;
  readonly effectiveDelay: number;
  readonly available: boolean;
  readonly missingEvidence: readonly Id[];
}

export interface ProjectedGroup {
  readonly id: Id;
  readonly trustBp: number;
  readonly confidenceBp: number;
  readonly pressureBp: number;
  readonly moraleBp: number;
  readonly tickets: number;
}

export interface ProjectedDuty {
  readonly id: Id;
  readonly open: boolean;
  readonly dueTick: number | null;
  readonly covered: boolean;
  readonly missedCycles: number;
  readonly acknowledged: boolean;
  /** Tick the duty opened and closed, null while not yet. */
  readonly openedAt: number | null;
  readonly closedAt: number | null;
  /** An uncovered cycle closed missed and no useful contact has followed yet. */
  readonly overdue: boolean;
  /** Event key of the current assignment for this duty, or null for Unassigned. */
  readonly assignment: EventKey | null;
}

export interface ProjectedPromise {
  readonly recipient: Id;
  readonly kind: string;
  readonly due: number;
  readonly state: string;
  /** The dispatch event that created the promise (04 §5 key: origin, recipient, ordinal). */
  readonly origin: EventKey;
  readonly ordinal: number;
  readonly scope: Id;
  readonly owner: Id;
  readonly claim: Id | null;
  readonly duty: Id | null;
  readonly closedAt: number | null;
}

/** One sent clause with the event keys it cited at send (final structured fields only). */
export interface ProjectedClause {
  readonly dimension: Dimension;
  readonly scope: Id;
  readonly claim: Id | null;
  readonly certainty: Certainty;
  readonly cites: readonly EventKey[];
}

/**
 * A dispatch the seated actor sent or is responsible for (a liaison delivery under its
 * acknowledged assignment). Send-time judgments are not projected: the seat sees what was
 * said, to whom and when, never a grade of it while playing.
 */
export interface ProjectedDispatch {
  readonly key: EventKey;
  readonly inputIndex: number;
  readonly speaker: Id;
  readonly responsible: Id;
  readonly audiences: readonly Id[];
  readonly scope: Id;
  readonly owner: Id | null;
  readonly nextAction: Id | null;
  readonly framing: Framing;
  readonly clauses: readonly ProjectedClause[];
  readonly commitments: readonly Commit[];
  readonly replyTo: readonly EventKey[];
  readonly assignment: EventKey | null;
  readonly correction: EventKey | null;
  readonly sendTick: number;
  readonly deliveryTick: number;
  /** Audiences actually delivered so far, in delivery order. */
  readonly delivered: readonly Id[];
}

export interface ProjectedAssignment {
  readonly key: EventKey;
  readonly duty: Id;
  readonly from: Id;
  readonly to: Id;
  readonly acknowledged: boolean;
  /** Event key of the assignee's acknowledgement, null while pending. */
  readonly ackKey: EventKey | null;
  readonly sends: number;
  readonly briefAudiences: readonly Id[];
}

export interface ProjectedCorrection {
  readonly key: EventKey;
  readonly original: EventKey;
  readonly recipients: readonly Id[];
  readonly delivered: readonly Id[];
  readonly acknowledged: readonly Id[];
  readonly credited: readonly Id[];
}

/** A discrete people reaction (04 §5 table row) applied to one audience. */
export interface ProjectedReaction {
  readonly key: EventKey;
  readonly group: Id;
  readonly row: string;
  /** Signed (T, E, V, M, S) vector in basis points and tickets. */
  readonly delta: readonly number[];
  readonly parents: readonly EventKey[];
}

/** The seat's own diagnosis submission with the verdict the engine recorded at issue. */
export interface ProjectedDiagnosis {
  readonly key: EventKey;
  readonly tick: number;
  readonly path: Id;
  readonly trigger: Id | null;
  readonly mechanism: Id | null;
  readonly certainty: Certainty;
  readonly cites: readonly EventKey[];
  readonly nextCheck: Id | null;
  readonly scopeMet: boolean;
  readonly inference: number;
  readonly verifiedCause: boolean;
  readonly reason: string;
}

export interface SeatProjection {
  readonly seat: Seat;
  readonly role: Id;
  readonly tick: number;
  readonly horizon: number;
  readonly tickMs: number;
  readonly cursor: Cursor;
  readonly busy: { readonly verb: string; readonly remaining: number } | null;
  readonly terminal: boolean;
  readonly outcome: Outcome;
  /** Time to restore of the seat's own finished run, null while playing or when not restored. */
  readonly ttrTicks: number | null;
  readonly registers: readonly (readonly [Id, number])[];
  readonly read: readonly ProjectedObservation[];
  readonly unread: readonly { readonly key: EventKey; readonly obs: Id; readonly label: string }[];
  readonly actions: readonly ProjectedAction[];
  readonly groups: readonly ProjectedGroup[];
  readonly duties: readonly ProjectedDuty[];
  readonly promises: readonly ProjectedPromise[];
  readonly labels: readonly (readonly [Id, string])[];
  readonly dispatches: readonly ProjectedDispatch[];
  readonly assignments: readonly ProjectedAssignment[];
  readonly corrections: readonly ProjectedCorrection[];
  readonly reactions: readonly ProjectedReaction[];
  readonly diagnoses: readonly ProjectedDiagnosis[];
}
