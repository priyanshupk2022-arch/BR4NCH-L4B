/**
 * `npm run test:branch` · equal-horizon comparison on the real flagship (04 §8 Diff, AC-24).
 * Expected values: 06a S5 / 06b "Costs at a matched boundary" seed 0 table (A bypass + cap, B
 * compatible rollback, through 4:00): TTR 3:00 vs 4:00, 0 vs 21 failed, 500 vs 0 offers without
 * recommendations, $250 vs $210, Service Recovery 100.00% both, Collateral 50.00% vs 58.00%.
 */
import { describe, expect, it } from "vitest";
import { diffBranches, makeStart, openSession } from "@branchlab/core/engine";
import { flagship } from "../local/support.ts";
import { before, fork, opsPair, submit, witness } from "./flagship.ts";

const c = flagship("ops").compiled;

function branches(s: ReturnType<typeof opsPair>, a: string, b: string) {
  const x = s.branches.get(a);
  const y = s.branches.get(b);
  if (x === undefined || y === undefined) throw new Error("missing branch");
  return [x, y] as const;
}

describe("seed 0 A (bypass + cap) versus B (compatible rollback) through the shared 4:00 boundary", () => {
  const s = opsPair();
  const [a, b] = branches(s, "a", "b");
  const d = diffBranches(c, a, b);

  it("names the common ancestor, the first changed decision at 1:00 and a real first signal", () => {
    expect(d.detached).toBe(false);
    expect(d.commonInputs).toBe(2);
    expect(d.ancestor?.tick).toBe(2);
    expect(d.ancestor?.cursor[0]).toBe(2);
    expect(d.divergence?.index).toBe(3);
    expect(d.divergence?.tick).toBe(2);
    expect(d.divergence?.a?.verb).toBe("bypass-recs");
    expect(d.divergence?.b?.verb).toBe("diff-rev-c81f2a");
    expect(d.divergedByHorizon).toBe(true);
    expect(d.firstSignal).not.toBeNull();
    expect(d.firstSignal?.tick).toBeGreaterThanOrEqual(2);
    // The first changed signal is the earliest unequal seat-visible record, never a later failure.
    expect(d.firstSignal?.tick).toBeLessThanOrEqual(d.horizon);
  });

  it("totals both through T = 4:00 with the 06a table values and signed B − A", () => {
    expect(d.horizon).toBe(8);
    expect(d.uncovered).toBeNull();
    expect([d.a.measures.ttrTicks, d.b.measures.ttrTicks]).toEqual([6, 8]);
    expect([d.a.measures.failedOrders, d.b.measures.failedOrders]).toEqual([0, 21]);
    expect([d.a.measures.featureOffers, d.b.measures.featureOffers]).toEqual([500, 0]);
    expect([d.a.measures.burnCents, d.b.measures.burnCents]).toEqual([25_000, 21_000]);
    expect(d.deltas).toMatchObject({ ttrTicks: 2, failedOrders: 21, featureOffers: -500, burnCents: -4_000 });
    const axis = (g: typeof d.a, id: string) => g.axes.find((x) => x.axis === id)?.score;
    expect([axis(d.a, "service"), axis(d.b, "service")]).toEqual([10_000, 10_000]);
    expect([axis(d.a, "collateral"), axis(d.b, "collateral")]).toEqual([5_000, 5_800]);
    expect(d.deltas.axes.find(([x]) => x === "collateral")?.[1]).toBe(800);
  });
});

describe("shorter horizon, identical prefix, cut waits and unrelated roots", () => {
  it("compares through the shorter end, names the uncovered interval and says the decisions are the same", () => {
    let s = opsPair();
    // Inside A's 4-tick wait at 3:00 (elapsed 2 of 4), no new decision yet.
    s = fork(s, "a", [5, 2], "c");
    const [a, cBranch] = branches(s, "a", "c");
    const d = diffBranches(c, a, cBranch);
    expect(d.horizon).toBe(6);
    expect(d.uncovered).toEqual({ from: 6, to: 8, longer: "a" });
    expect(d.divergedByHorizon).toBe(false);
    expect(d.firstSignal).toBeNull();
    expect(d.deltas.failedOrders).toBe(0);
    expect(d.deltas.burnCents).toBe(0);
  });

  it("a decision that cuts a wait diverges at that row and records the consumed suffix", () => {
    let s = opsPair();
    s = fork(s, "a", [5, 2], "d");
    s = submit(s, "d", "status-checkout", {});
    const [a, dBranch] = branches(s, "a", "d");
    const d = diffBranches(c, a, dBranch);
    expect(d.divergence?.index).toBe(6);
    expect(d.divergence?.cutB).toBe(2);
    expect(d.divergence?.cutA).toBeNull();
    expect(d.ancestor?.cursor).toEqual([5, 2]);
  });

  it("gives no numeric TTR difference unless both are restored at T", () => {
    const item = flagship("ops");
    let s = openSession(c, makeStart(c), "root", "a");
    for (const i of witness(item, "policyA")) s = submit(s, "a", i.verb, i.args);
    s = fork(s, "a", before(s, "a", 3), "w");
    s = submit(s, "w", "wait", { ticks: 6 });
    const [a, w] = branches(s, "a", "w");
    const d = diffBranches(c, a, w);
    expect(d.a.measures.ttrTicks).toBe(6);
    expect(d.b.measures.ttrTicks).toBeNull();
    expect(d.deltas.ttrTicks).toBeNull();
  });

  it("unrelated roots are detached: no ancestor, no divergence, no signal", () => {
    const one = opsPair("root-one");
    const two = opsPair("root-two");
    const a = one.branches.get("a");
    const b = two.branches.get("b");
    if (a === undefined || b === undefined) throw new Error("missing");
    const d = diffBranches(c, a, b);
    expect(d.detached).toBe(true);
    expect(d.ancestor).toBeNull();
    expect(d.divergence).toBeNull();
    expect(d.firstSignal).toBeNull();
  });
});
