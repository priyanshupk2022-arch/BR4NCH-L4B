/**
 * blueprint/04 §4 worked proof on the pool-limited start. Expected values are the literal
 * blueprint table and an independent integer oracle written here, never engine output.
 */
import { describe, expect, it } from "vitest";
import { evaluateRun, intervalCounts } from "@branchlab/core/engine";
import type { FlowParams, Session } from "@branchlab/core/engine";
import { compileFixture, headState, play, wait } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";

type Cell = readonly [number, number, number, number];
const SAME = null;
// retry attempts / original completions / closing queue / distinct new failures, 0:30 … 4:00
const TABLE: Readonly<Record<"wait" | "scale" | "bypass" | "rollback", readonly (Cell | null)[]>> = {
  wait: [[12, 78, 22, 0], [11, 79, 43, 0], [21, 69, 74, 0], [37, 53, 121, 0], [60, 30, 130, 61], [100, 0, 130, 100], [100, 0, 130, 100], [100, 0, 130, 100]],
  scale: [SAME, SAME, SAME, [37, 28, 130, 16], [97, 0, 130, 100], [100, 0, 130, 100], [100, 0, 130, 100], [100, 0, 130, 100]],
  bypass: [SAME, SAME, SAME, [8, 172, 2, 0], [1, 102, 0, 0], [0, 100, 0, 0], [0, 100, 0, 0], [0, 100, 0, 0]],
  rollback: [SAME, SAME, SAME, [37, 53, 121, 0], [60, 70, 130, 21], [100, 150, 80, 0], [40, 180, 0, 0], [0, 100, 0, 0]],
};
const COMMON: readonly Cell[] = [[12, 78, 22, 0], [11, 79, 43, 0], [21, 69, 74, 0]];

function expected(branch: keyof typeof TABLE, k: number): Cell {
  const cell = TABLE[branch][k] ?? COMMON[k];
  if (cell === undefined || cell === null) throw new Error(`no expectation for ${branch} row ${String(k)}`);
  return cell;
}

const PROBES: readonly Step[] = [["probe-region", {}], ["probe-pool", {}]];
const BRANCHES: Readonly<Record<keyof typeof TABLE, readonly Step[]>> = {
  wait: [wait(8)],
  scale: [...PROBES, ["scale-up", {}], wait(6)],
  bypass: [...PROBES, ["bypass", {}], wait(6)],
  rollback: [...PROBES, ["compare-revision", {}], ["rollback", {}], wait(5)],
};

/** Independent oracle for the §3 law with register changes effective at boundaries. */
function oracle(changes: Readonly<Record<number, Partial<Record<string, number>>>>, ticks: number) {
  const r: Record<string, number> = { A: 100, gate: 10000, workers: 4, warm: 4, spw: 90, conn: 12, hold: 4000, bhold: 2000, setup: 25, B: 130, rmax: 100, gain: 20000, qgain: 5000, off: 0, foff: 0 };
  let X = 6;
  let Q = 0;
  const rows: { cell: Cell; used: number; poolBase: number; W: number }[] = [];
  const v = (k: string): number => r[k] ?? 0;
  for (let t = 0; t < ticks; t += 1) {
    Object.assign(r, changes[t] ?? {});
    const L = Math.floor((v("A") * v("gate")) / 10000);
    const J = v("A") - L;
    const R = Math.min(v("rmax"), Math.floor((v("gain") * X) / 10000) + Math.floor((v("qgain") * Q) / 10000));
    const C = v("workers") * v("spw");
    const P0 = Math.floor((v("conn") * 30000) / (v("foff") === 1 ? v("bhold") : v("hold")));
    const tax = Math.min(P0, Math.max(0, v("workers") - v("warm")) * v("setup"));
    const K = Math.min(C, v("off") === 1 ? 0 : P0 - tax);
    const D = Math.min(Q + L, Math.max(0, K - R));
    const W = Q + L - D;
    const Qn = Math.min(v("B"), W);
    const Xn = W - Qn;
    rows.push({ cell: [R, D, Qn, J + Xn], used: Math.min(Q + L + R, K) + tax, poolBase: P0, W });
    X = Xn;
    Q = Qn;
  }
  return rows;
}

const ORACLE_CHANGES = {
  wait: {},
  scale: { 3: { workers: 5 } },
  bypass: { 3: { foff: 1, rmax: 8 } },
  rollback: { 4: { hold: 2769 }, 5: { hold: 1440 }, 6: { hold: 1000 } },
} as const;

function rowsOf(session: Session): { tick: number; cell: Cell; used: number; poolBase: number; paymentTimeouts: number | null }[] {
  const branch = session.branches.get("main");
  if (branch === undefined) throw new Error("no main branch");
  const out = new Map<number, { tick: number; cell: Cell; used: number; poolBase: number; paymentTimeouts: number | null }>();
  for (const b of branch.boundaries) {
    const row = b.state.flows[0]?.row;
    if (row === null || row === undefined) continue;
    out.set(row.tick, { tick: row.tick, cell: [row.retries, row.served, row.queue, row.failed], used: row.used + row.tax, poolBase: row.poolBase, paymentTimeouts: row.paymentTimeouts });
  }
  return [...out.values()].sort((a, b) => a.tick - b.tick);
}

describe("04 §4 worked proof: 8 intervals × 4 branches × 4 values", () => {
  const c = compileFixture("pool-limited-ops");
  const sessions = Object.fromEntries(Object.entries(BRANCHES).map(([name, steps]) => [name, play(c, steps)])) as Record<keyof typeof TABLE, Session>;

  it("reproduces all 128 literal cells through the real gateway", () => {
    let checked = 0;
    for (const name of Object.keys(TABLE) as (keyof typeof TABLE)[]) {
      const rows = rowsOf(sessions[name]);
      expect(rows.map((r) => r.tick).slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      for (let k = 0; k < 8; k += 1) {
        const exp = expected(name, k);
        const got = rows[k]?.cell;
        expect(got, `${name} at ${String((k + 1) * 30)}s`).toEqual(exp);
        checked += exp.length;
      }
    }
    expect(checked).toBe(128);
  });

  it("agrees with an independent integer oracle on every cell, pool reading and the conserved sum", () => {
    for (const name of Object.keys(TABLE) as (keyof typeof TABLE)[]) {
      const rows = rowsOf(sessions[name]);
      const ref = oracle(ORACLE_CHANGES[name], 8);
      ref.forEach((r, k) => {
        expect(rows[k]?.cell, `${name} row ${String(k + 1)}`).toEqual(r.cell);
        expect(rows[k]?.used).toBe(r.used);
        expect(rows[k]?.poolBase).toBe(r.poolBase);
      });
      const ledger = sessions[name].branches.get("main")?.head.state.flows[0];
      const queued = ledger?.fifo.reduce((s, [, , n]) => s + n, 0) ?? -1;
      expect((ledger?.initialBacklog ?? 0) + (ledger?.totals.offers ?? 0)).toBe((ledger?.totals.served ?? 0) + (ledger?.totals.failed ?? 0) + queued);
    }
  });

  it("matches the common 4:00 summary table", () => {
    const summary = {
      wait: { ttr: null, failed: 361, outstanding: 130, exposures: 0, featureTicks: 0, cents: 361000 },
      scale: { ttr: null, failed: 416, outstanding: 130, exposures: 0, featureTicks: 0, cents: 416000 },
      bypass: { ttr: 6, failed: 0, outstanding: 0, exposures: 500, featureTicks: 5, cents: 25000 },
      rollback: { ttr: 8, failed: 21, outstanding: 0, exposures: 0, featureTicks: 0, cents: 21000 },
    } as const;
    for (const name of Object.keys(summary) as (keyof typeof summary)[]) {
      const state = sessions[name].branches.get("main")?.head.state;
      if (state === undefined) throw new Error("missing state");
      expect(state.tick).toBe(8);
      const g = evaluateRun(c, state);
      const want = summary[name];
      expect(g.measures.ttrTicks, `${name} TTR`).toBe(want.ttr);
      expect(g.measures.failedOrders, `${name} failed`).toBe(want.failed);
      expect(g.measures.outstanding, `${name} outstanding`).toBe(want.outstanding);
      expect(g.measures.featureOffers, `${name} exposures`).toBe(want.exposures);
      expect(g.measures.featureTicks, `${name} feature-loss ticks`).toBe(want.featureTicks);
      expect(g.measures.burnCents, `${name} cents`).toBe(want.cents);
    }
  });

  it("reports TTR 3:00 and 4:00 as ms and the illustrative 50,000-cent collateral scores 5,000 / 5,800", () => {
    const bypass = evaluateRun(c, headState(sessions.bypass));
    const rollback = evaluateRun(c, headState(sessions.rollback));
    expect(bypass.measures.ttrMs).toBe(180000);
    expect(rollback.measures.ttrMs).toBe(240000);
    expect(bypass.axes.find((a) => a.axis === "collateral")?.score).toBe(5000);
    expect(rollback.axes.find((a) => a.axis === "collateral")?.score).toBe(5800);
    expect(bypass.axes.find((a) => a.axis === "service")?.score).toBe(10000);
    expect(rollback.axes.find((a) => a.axis === "service")?.score).toBe(10000);
  });

  it("shows payment timeouts 12 vs 14 at 2:00 and the qualifying pool windows", () => {
    expect(rowsOf(sessions.wait)[3]?.paymentTimeouts).toBe(12);
    expect(rowsOf(sessions.scale)[3]?.paymentTimeouts).toBe(14);
    const by = rowsOf(sessions.bypass);
    expect([by[4]?.used, by[4]?.poolBase, by[5]?.used, by[5]?.poolBase]).toEqual([103, 180, 100, 180]);
    const rb = rowsOf(sessions.rollback);
    expect([rb[6]?.used, rb[6]?.poolBase, rb[7]?.used, rb[7]?.poolBase]).toEqual([220, 360, 100, 360]);
    expect([rb[4]?.poolBase, rb[5]?.poolBase, rb[6]?.poolBase]).toEqual([130, 250, 360]);
  });

  it("counts 300 feature exposures at the fast route's first recovery", () => {
    const branch = sessions.bypass.branches.get("main");
    const atRecovery = branch?.boundaries.find((b) => b.tick === 6)?.state;
    expect(atRecovery?.flows[0]?.totals.featureOffers).toBe(300);
    expect(atRecovery?.proofs[0]?.firstPairEnd).toBe(6);
  });

  it("reverses the sign of scaling on the processor-limited family (K 90→135, completions 53→98)", () => {
    const base: FlowParams = {
      offers: 100, gate: 10000, workers: 2, warmWorkers: 4, slotsPerWorker: 45, connections: 256, holdMs: 1000, bypassHoldMs: 1000,
      setupSlots: 25, queueCap: 130, retryCap: 100, gain: 20000, qGain: 5000, herd: 0, offline: 0, featureOff: 0, baseMs: 100,
      timeoutMs: 30000, slaLatencyMs: 2000, fanoutDiv: 10, orderCents: 1000, featureCents: 50,
    };
    const before = intervalCounts(base, 0, 74);
    const after = intervalCounts({ ...base, workers: 3 }, 0, 74);
    expect([before.K, before.R, before.D]).toEqual([90, 37, 53]);
    expect([after.K, after.R, after.D]).toEqual([135, 37, 98]);
    expect(after.P0 - after.tax).toBeGreaterThanOrEqual(360);
  });

  it("reproduces the restart example: 100 originals, 90 slots, a 7,000 bp gate → 70 complete and 30 refused", () => {
    const n = intervalCounts({
      offers: 100, gate: 7000, workers: 1, warmWorkers: 1, slotsPerWorker: 90, connections: 3, holdMs: 1000, bypassHoldMs: 1000,
      setupSlots: 0, queueCap: 130, retryCap: 100, gain: 0, qGain: 0, herd: 0, offline: 0, featureOff: 0, baseMs: 0, timeoutMs: 30000,
      slaLatencyMs: 2000, fanoutDiv: 10, orderCents: 0, featureCents: 0,
    }, 0, 0);
    expect([n.D, n.J, n.U, n.K, n.F]).toEqual([70, 30, 70, 90, 30]);
  });
});
