/**
 * Role-visible seat projection (04 §11). Hidden truth registers, private registers,
 * unread evidence values and other seats' frontiers never appear here.
 */
import type { EventKey, Id, Outcome, Quality, Seat, Verb } from "./scenario.ts";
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
}

export interface ProjectedPromise {
  readonly recipient: Id;
  readonly kind: string;
  readonly due: number;
  readonly state: string;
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
}
