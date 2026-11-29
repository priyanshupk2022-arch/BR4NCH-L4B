/**
 * forkFromNode (04 §8): reconstruct an immutable boundary from a journal and a cursor.
 * Cold path: replay from the start (or a validated checkpoint state) in the worker.
 * The hot path is the gateway's indexed-handle fork in applyAction.ts.
 */
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import type { CompiledScenario } from "./model.ts";
import type { Boundary } from "./replay.ts";
import { replayRows } from "./replay.ts";

export interface ForkResult {
  readonly boundary: Boundary;
  readonly rows: readonly JournalRow[];
  readonly prefixes: readonly string[];
  readonly branchId: string;
}

export function forkFromNode(c: CompiledScenario, start: StartTuple, rows: readonly JournalRow[], cursor: Cursor, newBranchId: string, meter?: Meter): ForkResult {
  if (cursor[0] < 0 || cursor[0] > rows.length || cursor[1] < 0) throw new EngineFault("badCursor", "cursor outside the journal", {});
  const kept = rows.slice(0, cursor[0]);
  const replay = replayRows(c, start, kept, { target: cursor, meter, index: true });
  let found: Boundary | undefined;
  for (const b of replay.boundaries) if (b.cursor[0] === cursor[0] && b.cursor[1] === cursor[1]) found = b;
  if (found === undefined) throw new EngineFault("badCursor", `cursor [${String(cursor[0])},${String(cursor[1])}] is not a boundary of this journal`, {});
  return { boundary: found, rows: kept, prefixes: replay.prefixes, branchId: newBranchId };
}
