/**
 * Equal-horizon comparison of two branches with common ancestry (04 §8 Diff).
 */
import type { JournalRow } from "../contracts/replay.ts";
import type { Axis } from "../contracts/scenario.ts";
import { EngineFault } from "./fault.ts";
import type { Grade } from "./evaluateRun.ts";
import { evaluateRun } from "./evaluateRun.ts";
import type { CompiledScenario } from "./model.ts";
import type { Boundary } from "./replay.ts";

export interface DiffInput {
  readonly rootId: string;
  readonly rows: readonly JournalRow[];
  readonly prefixes: readonly string[];
  readonly boundaries: readonly Boundary[];
}

export interface BranchDiff {
  readonly detached: boolean;
  readonly commonInputs: number;
  readonly divergence: { readonly index: number; readonly a: JournalRow | null; readonly b: JournalRow | null } | null;
  readonly horizon: number;
  readonly endA: number;
  readonly endB: number;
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
  const ga = evaluateRun(c, stateAt(a.boundaries, T).state);
  const gb = evaluateRun(c, stateAt(b.boundaries, T).state);
  const blast = (g: Grade): number => g.measures.blast.reduce((sum, [, , n]) => sum + n, 0);
  const divergent = common < Math.max(a.rows.length, b.rows.length)
    ? { index: common + 1, a: a.rows[common] ?? null, b: b.rows[common] ?? null }
    : null;
  return {
    detached,
    commonInputs: common,
    divergence: detached ? null : divergent,
    horizon: T,
    endA: lastA.tick,
    endB: lastB.tick,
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
