/**
 * Deterministic replay of a semantic journal (04 §8). Every tick crossed and every
 * decision boundary is indexed as an immutable handle for O(1) forks.
 */
import type { Json } from "../contracts/canonical.ts";
import { boundaryDigest, inputPrefix, rootPrefix, stateDigest } from "../contracts/replay.ts";
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import { initRun } from "./initRun.ts";
import type { CompiledScenario } from "./model.ts";
import type { RunState } from "./state.ts";
import { canonicalState } from "./state.ts";
import { advanceTick, applyInput, cutActiveWait } from "./transition.ts";

export type BoundaryKind = "start" | "predecision" | "tick" | "endpoint";

export interface Boundary {
  readonly cursor: Cursor;
  readonly tick: number;
  readonly prefix: string;
  readonly state: RunState;
  readonly digest: string;
}

export function digestOf(state: RunState): string {
  return stateDigest(canonicalState(state));
}

export function boundaryOf(state: RunState, prefix: string): Boundary {
  const cursor: Cursor = [state.acceptedIndex, state.elapsed];
  return Object.freeze({ cursor, tick: state.tick, prefix, state, digest: boundaryDigest(prefix, cursor, digestOf(state)) });
}

/** Split `cutWait` from semantic args. */
export function splitCut(args: Json): { readonly clean: Json; readonly cut: number | null } {
  if (typeof args !== "object" || args === null || Array.isArray(args)) return { clean: args, cut: null };
  const o = args as Readonly<Record<string, Json>>;
  if (!Object.prototype.hasOwnProperty.call(o, "cutWait")) return { clean: args, cut: null };
  const cut = o["cutWait"];
  if (typeof cut !== "number" || !Number.isSafeInteger(cut) || cut < 0) throw new EngineFault("badInput", "cutWait must be a nonnegative integer", {});
  const clean: Record<string, Json> = {};
  for (const k of Object.keys(o)) if (k !== "cutWait") clean[k] = o[k] ?? null;
  return { clean, cut };
}

export function withCut(args: Json, cut: number): Json {
  if (typeof args !== "object" || args === null || Array.isArray(args)) throw new EngineFault("badInput", "arguments must be an object", {});
  return { ...(args as Readonly<Record<string, Json>>), cutWait: cut };
}

export interface ReplayResult {
  readonly state: RunState;
  readonly prefixes: readonly string[];
  readonly boundaries: readonly Boundary[];
}

export interface ReplayOptions {
  readonly target?: Cursor;
  readonly meter?: Meter | undefined;
  readonly index?: boolean;
  /** Called at every open boundary before the next input with the number of inputs accepted at this tick. */
  readonly onOpen?: (state: RunState, acceptedAtTick: number) => void;
}

/**
 * Replay rows from the start tuple. A wait is stepped to the next row's cutWait (or the
 * target cursor); a compulsory probe always completes unless the target lies inside it.
 */
export function replayRows(c: CompiledScenario, start: StartTuple, rows: readonly JournalRow[], options: ReplayOptions = {}): ReplayResult {
  const meter = options.meter;
  let state = initRun(c, start, meter);
  let prefix = rootPrefix(start);
  const prefixes = [prefix];
  const boundaries: Boundary[] = [];
  const index = options.index !== false;
  if (index) boundaries.push(boundaryOf(state, prefix));
  const target = options.target;
  let acceptedAtTick = 0;
  let lastTick = 0;
  options.onOpen?.(state, 0);
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (row === undefined) break;
    if (row.index !== r + 1) throw new EngineFault("badCursor", `journal row ${String(r + 1)} has index ${String(row.index)}`, {});
    if (target !== undefined && row.index > target[0]) break;
    const { clean, cut } = splitCut(row.args);
    if (cut !== null && r === 0) throw new EngineFault("badCursor", "the first input has no wait to cut", { index: row.index });
    if (row.issueTick !== state.tick) {
      throw new EngineFault("badCursor", `row ${String(row.index)} issued at ${String(row.issueTick)} but the boundary is ${String(state.tick)}`, { index: row.index });
    }
    state = applyInput(c, state, { verb: row.verb, args: clean }, meter).state;
    prefix = inputPrefix(prefix, row.index, row.issueTick, row.verb, row.args);
    prefixes.push(prefix);
    if (state.tick !== lastTick) {
      lastTick = state.tick;
      acceptedAtTick = 0;
    }
    acceptedAtTick += 1;
    // Decide how many ticks this input spends.
    const next = rows[r + 1];
    let limit = state.active === null ? 0 : state.active.cost;
    const nextCut = next === undefined ? null : splitCut(next.args).cut;
    if (nextCut !== null) {
      if (state.active === null || !state.active.interruptible || nextCut >= state.active.cost) {
        throw new EngineFault("badCursor", `row ${String(row.index + 1)} cuts a wait that is not interruptible at ${String(nextCut)}`, { index: row.index + 1 });
      }
      limit = nextCut;
    }
    if (target !== undefined && target[0] === row.index) limit = Math.min(limit, target[1]);
    for (let e = 0; e < limit; e += 1) {
      state = advanceTick(c, state, meter);
      acceptedAtTick = 0;
      lastTick = state.tick;
      if (index) boundaries.push(boundaryOf(state, prefix));
      if (state.active !== null) options.onOpen?.(state, 0);
    }
    if (nextCut !== null && state.active !== null) state = cutActiveWait(state);
    if (index && limit === 0) boundaries.push(boundaryOf(state, prefix));
    if (state.active === null) options.onOpen?.(state, acceptedAtTick);
  }
  return { state, prefixes, boundaries };
}
