/**
 * Replay identity (04 §1, §8). Digests use JCS + SHA-256 over the indicated arrays.
 * Request IDs, branch IDs, labels and transport details never enter a digest.
 */
import { hashJson } from "./canonical.ts";
import type { Json } from "./canonical.ts";
import type { Seat } from "./scenario.ts";

/** [scenarioId, scenarioVersion, contentHash, incidentId, engineVersion, rulesDigest, generatorVersion, rubricVersion, seed, seat, entryProfile, difficulty, dailyDateOrNull, dailyEditionOrNull] */
export type StartTuple = readonly [string, string, string, string, string, string, string, string, string, Seat, string, string, string | null, string | null];

/** [inputIndex, elapsedTicksSinceAccepted]. [0,0] is the root. */
export type Cursor = readonly [number, number];

/** A semantic journal row. `args` carries `cutWait` only when the previous wait was cut. */
export interface JournalRow {
  readonly index: number;
  readonly issueTick: number;
  readonly verb: string;
  readonly args: Json;
}

export function startSeat(start: StartTuple): Seat {
  return start[9];
}

export function startSeed(start: StartTuple): string {
  return start[8];
}

export function rootPrefix(start: StartTuple): string {
  return hashJson(["bl.start.1", start as unknown as Json]);
}

export function inputPrefix(previous: string, index: number, tick: number, verb: string, args: Json): string {
  return hashJson(["bl.input.1", previous, index, tick, [verb, args]]);
}

export function stateDigest(canonicalState: Json): string {
  return hashJson(["bl.state.1", canonicalState]);
}

export function gradeDigest(grade: Json): string {
  return hashJson(["bl.grade.1", grade]);
}

export function boundaryDigest(prefix: string, cursor: Cursor, state: string): string {
  return hashJson(["bl.boundary.1", prefix, [cursor[0], cursor[1]], state]);
}

export function replayDigest(prefix: string, cursor: Cursor, state: string, grade: string): string {
  return hashJson(["bl.replay.1", prefix, [cursor[0], cursor[1]], state, grade]);
}
