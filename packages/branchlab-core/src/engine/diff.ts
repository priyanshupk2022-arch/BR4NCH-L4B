/**
 * Equal-horizon comparison of two branches with common ancestry (04 §8 Diff).
 *
 * Detached when the roots or the pinned starts (P0) differ: no decision-caused delta then.
 * Otherwise: the common ancestor is the last indexed boundary both paths hold, the divergence is
 * the first unequal semantic row (a cut wait changes that row's canonical args, so an unequal
 * consumed suffix diverges too), and the first changed signal is the first unequal seat-visible
 * signal from the ancestor through T = min(endA, endB). Totals use the latest indexed boundary at
 * or before T on each side, which includes that side's own equal-time actions at T.
 */
import type { Json } from "../contracts/canonical.ts";
import type { Cursor, JournalRow } from "../contracts/replay.ts";
import { startSeat } from "../contracts/replay.ts";
import type { Axis, Seat } from "../contracts/scenario.ts";
import { EngineFault } from "./fault.ts";
import type { Grade } from "./evaluateRun.ts";
import { evaluateRun } from "./evaluateRun.ts";
import type { CompiledScenario } from "./model.ts";
import type { Boundary } from "./replay.ts";
import { splitCut } from "./replay.ts";
import type { RunState } from "./state.ts";

export interface DiffInput {
  readonly rootId: string;
  readonly rows: readonly JournalRow[];
  readonly prefixes: readonly string[];
  readonly boundaries: readonly Boundary[];
}

/** One seat-visible signal at a logical position (04 §8 "first differing role-visible signal"). */
export interface Signal {
  readonly tick: number;
  readonly phase: number;
  /** Stable signal ID: observation ID, or `reaction:<group>` for a people reaction. */
  readonly id: string;
  readonly sampleTick: number;
  readonly value: number | null;
  readonly symbol: string | null;
  readonly quality: string;
}

export interface SignalChange {
  readonly tick: number;
  readonly id: string;
  /** The signal on each side at this position, or null where that side has none. */
  readonly a: Signal | null;
  readonly b: Signal | null;
}

export interface Divergence {
  /** 1-based index of the first unequal row. */
  readonly index: number;
  readonly a: JournalRow | null;
  readonly b: JournalRow | null;
  /** Incident time the earlier of the two differing rows was issued at. */
  readonly tick: number;
  /** Elapsed ticks after which a side cut its preceding wait, when that is the difference. */
  readonly cutA: number | null;
  readonly cutB: number | null;
}

export interface BranchDiff {
  readonly detached: boolean;
  readonly commonInputs: number;
  /** Last boundary both paths hold (null when detached). */
  readonly ancestor: { readonly cursor: Cursor; readonly tick: number; readonly digest: string } | null;
  /** First unequal row, or null when one path is a prefix of the other (or detached). */
  readonly divergence: Divergence | null;
  /** True when the divergence happens at or before T, so it can explain a difference here. */
  readonly divergedByHorizon: boolean;
  readonly firstSignal: SignalChange | null;
  readonly horizon: number;
  readonly endA: number;
  readonly endB: number;
  /** (T, later end] when the ends differ, naming which side runs longer. */
  readonly uncovered: { readonly from: number; readonly to: number; readonly longer: "a" | "b" } | null;
  readonly a: Grade;
  readonly b: Grade;
  readonly deltas: {
    readonly burnCents: number;
    readonly failedOrders: number;
    readonly outstanding: number;
    readonly featureOffers: number;
    readonly featureTicks: number;
    readonly blast: number;
    readonly kept: number;
    readonly missed: number;
    readonly ttrTicks: number | null;
    readonly axes: readonly (readonly [Axis, number | null])[];
  };
}

/** Latest indexed state at tick T including every equal-time action accepted there. */
function stateAt(boundaries: readonly Boundary[], T: number): Boundary {
  let best: Boundary | undefined;
  for (const b of boundaries) if (b.tick <= T) best = b;
  if (best === undefined) throw new EngineFault("badCursor", "no boundary at or before the comparison horizon", { T });
  return best;
}

function isRecord(v: Json): v is Readonly<Record<string, Json>> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Seat-visible signals delivered in [from, to], in logical order. Pure; no hidden register. */
export function seatSignals(s: RunState, seat: Seat, from: number, to: number): Signal[] {
  const out: Signal[] = [];
  for (const rec of s.observations) {
    if (!rec.seats.includes(seat) || rec.deliveryTick < from || rec.deliveryTick > to) continue;
    out.push({ tick: rec.deliveryTick, phase: rec.key[1], id: rec.obs, sampleTick: rec.sampleTick, value: rec.value, symbol: rec.symbol, quality: rec.quality });
  }
  if (seat === "talk") {
    for (const ev of s.events) {
      if (ev[1] !== "reaction" || ev[0][0] < from || ev[0][0] > to) continue;
      const p = ev[4];
      if (!isRecord(p)) continue;
      const group = p["group"];
      const delta = p["delta"];
      const row = p["row"];
      if (typeof group !== "string" || !Array.isArray(delta)) continue;
      const first = delta.find((v): v is number => typeof v === "number") ?? null;
      out.push({ tick: ev[0][0], phase: ev[0][1], id: `reaction:${group}`, sampleTick: ev[0][0], value: first, symbol: typeof row === "string" ? row : null, quality: "report" });
    }
  }
  return out.sort((x, y) => order(x, y) || (x.value ?? -1) - (y.value ?? -1));
}

function order(x: Signal, y: Signal): number {
  return x.tick - y.tick || x.phase - y.phase || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0) || x.sampleTick - y.sampleTick;
}

function sameSignal(x: Signal, y: Signal): boolean {
  return x.tick === y.tick && x.phase === y.phase && x.id === y.id && x.sampleTick === y.sampleTick && x.value === y.value && x.symbol === y.symbol && x.quality === y.quality;
}

/** First unequal seat-visible signal of two states from `from` through `to`. */
export function firstSignalChange(sa: RunState, sb: RunState, seat: Seat, from: number, to: number): SignalChange | null {
  const xa = seatSignals(sa, seat, from, to);
  const xb = seatSignals(sb, seat, from, to);
  const n = Math.max(xa.length, xb.length);
  for (let i = 0; i < n; i += 1) {
    const a = xa[i] ?? null;
    const b = xb[i] ?? null;
    if (a !== null && b !== null && sameSignal(a, b)) continue;
    if (a !== null && b !== null && a.tick === b.tick && a.phase === b.phase && a.id === b.id && a.sampleTick === b.sampleTick) {
      return { tick: a.tick, id: a.id, a, b };
    }
    // A presence difference: the earlier logical position is present on one side only.
    if (b === null || (a !== null && order(a, b) < 0)) return a === null ? null : { tick: a.tick, id: a.id, a, b: null };
    return { tick: b.tick, id: b.id, a: null, b };
  }
  return null;
}

export function diffBranches(c: CompiledScenario, a: DiffInput, b: DiffInput): BranchDiff {
  const detached = a.rootId !== b.rootId || a.prefixes[0] !== b.prefixes[0];
  let common = 0;
  if (!detached) {
    const n = Math.min(a.prefixes.length, b.prefixes.length);
    while (common + 1 < n && a.prefixes[common + 1] === b.prefixes[common + 1]) common += 1;
  }
  const lastA = a.boundaries[a.boundaries.length - 1];
  const lastB = b.boundaries[b.boundaries.length - 1];
  if (lastA === undefined || lastB === undefined) throw new EngineFault("badCursor", "empty branch", {});
  const T = Math.min(lastA.tick, lastB.tick);
  const atA = stateAt(a.boundaries, T);
  const atB = stateAt(b.boundaries, T);
  const ga = evaluateRun(c, atA.state);
  const gb = evaluateRun(c, atB.state);
  const blast = (g: Grade): number => g.measures.blast.reduce((sum, [, , n]) => sum + n, 0);

  let ancestor: BranchDiff["ancestor"] = null;
  let divergence: Divergence | null = null;
  let firstSignal: SignalChange | null = null;
  if (!detached) {
    const inB = new Set(b.boundaries.map((x) => x.digest));
    for (const x of a.boundaries) if (inB.has(x.digest)) ancestor = { cursor: x.cursor, tick: x.tick, digest: x.digest };
    const ra = a.rows[common] ?? null;
    const rb = b.rows[common] ?? null;
    if (ra !== null && rb !== null) {
      divergence = { index: common + 1, a: ra, b: rb, tick: Math.min(ra.issueTick, rb.issueTick), cutA: splitCut(ra.args).cut, cutB: splitCut(rb.args).cut };
    } else if (ra !== null || rb !== null) {
      // One path is a strict prefix: the other side's extra row is the only difference.
      const only = ra ?? rb;
      if (only !== null) divergence = { index: common + 1, a: ra, b: rb, tick: only.issueTick, cutA: ra === null ? null : splitCut(ra.args).cut, cutB: rb === null ? null : splitCut(rb.args).cut };
    }
    const seat = startSeat(atA.state.start);
    firstSignal = firstSignalChange(atA.state, atB.state, seat, ancestor?.tick ?? 0, T);
  }
  const end = Math.max(lastA.tick, lastB.tick);
  return {
    detached,
    commonInputs: common,
    ancestor,
    divergence,
    divergedByHorizon: divergence !== null && divergence.tick <= T,
    firstSignal,
    horizon: T,
    endA: lastA.tick,
    endB: lastB.tick,
    uncovered: lastA.tick === lastB.tick ? null : { from: T, to: end, longer: lastA.tick > lastB.tick ? "a" : "b" },
    a: ga,
    b: gb,
    deltas: {
      burnCents: gb.measures.burnCents - ga.measures.burnCents,
      failedOrders: gb.measures.failedOrders - ga.measures.failedOrders,
      outstanding: gb.measures.outstanding - ga.measures.outstanding,
      featureOffers: gb.measures.featureOffers - ga.measures.featureOffers,
      featureTicks: gb.measures.featureTicks - ga.measures.featureTicks,
      blast: blast(gb) - blast(ga),
      kept: gb.kept - ga.kept,
      missed: gb.missed - ga.missed,
      ttrTicks: ga.measures.ttrTicks !== null && gb.measures.ttrTicks !== null ? gb.measures.ttrTicks - ga.measures.ttrTicks : null,
      axes: ga.axes.map((ax, i) => {
        const bx = gb.axes[i];
        return [ax.axis, ax.score !== null && bx !== undefined && bx.score !== null ? bx.score - ax.score : null] as const;
      }),
    },
  };
}
