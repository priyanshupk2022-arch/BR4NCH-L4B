/**
 * PBT: integer/quantized bounds and conservation at every indexed boundary of generated
 * command sequences, plus FIFO and blast-radius invariants.
 */
import { describe, expect, it } from "vitest";
import { canonicalState, jcs, makeStart, openSession, submitCommand } from "@branchlab/core/engine";
import type { CompiledScenario, Json, RunState } from "@branchlab/core/engine";
import { compileFixture } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";
import { opsSteps, talkSteps } from "../support/generators.ts";
import { forAll } from "../support/pbt.ts";

function everyNumberSafe(v: Json): boolean {
  if (typeof v === "number") return Number.isSafeInteger(v) && !Object.is(v, -0);
  if (Array.isArray(v)) return (v as readonly Json[]).every(everyNumberSafe);
  if (v !== null && typeof v === "object") return Object.values(v as Record<string, Json>).every(everyNumberSafe);
  return true;
}

function checkInvariants(c: CompiledScenario, s: RunState): void {
  c.registers.forEach((r, i) => {
    const v = s.registers[i] ?? Number.NaN;
    expect(v >= r.min && v <= r.max, `${r.id}=${String(v)}`).toBe(true);
  });
  s.flows.forEach((f) => {
    const queued = f.fifo.reduce((n, [, , k]) => n + k, 0);
    expect(f.initialBacklog + f.totals.offers).toBe(f.totals.served + f.totals.failed + queued);
    if (f.row !== null) {
      expect(queued).toBe(f.row.queue);
      expect(f.row.queue).toBeLessThanOrEqual(130);
      expect(f.row.served + f.row.failed + f.row.queue - f.row.offers).toBeGreaterThanOrEqual(0);
      for (const k of ["cpuBp", "poolBp", "failureBp"] as const) {
        const v = f.row[k];
        if (v !== null) expect(v >= 0 && v <= 10000).toBe(true);
      }
      expect(f.row.retries).toBeLessThanOrEqual(100);
    }
    for (const [, first, count] of f.fifo) {
      expect(count).toBeGreaterThan(0);
      expect(Number.isSafeInteger(first)).toBe(true);
    }
    const blast = f.affected.reduce((n, w) => n + w.toString(2).split("1").length - 1, 0);
    expect(blast).toBeLessThanOrEqual(1000);
  });
  for (const g of s.groups) for (const v of [g.trust, g.confidence, g.pressure, g.morale, g.tickets]) expect(v >= 0 && v <= 10000).toBe(true);
  const canon = canonicalState(s);
  expect(everyNumberSafe(canon)).toBe(true);
  expect(() => jcs(canon)).not.toThrow();
  expect(s.tick).toBeLessThanOrEqual(c.horizon);
  expect(s.pending.items.length).toBeLessThanOrEqual(512);
}

describe("bounded state invariants (property)", () => {
  for (const [name, c, gen] of [["ops", compileFixture("pool-limited-ops"), opsSteps], ["talk", compileFixture("pool-limited-talk"), talkSteps]] as const) {
    it(`${name}: every boundary of generated sequences keeps conservation, bounds and canonical integers`, () => {
      forAll((g) => gen(g, g.int(1, 16)), (steps: Step[]) => {
        let session = openSession(c, makeStart(c), "r", "b");
        for (const [i, [verb, args]] of steps.entries()) {
          const head = session.branches.get("b")?.head.digest ?? "";
          session = submitCommand(session, { kind: "input", requestId: String(i), branchId: "b", expectedHead: head, verb, args }).session;
        }
        const branch = session.branches.get("b");
        if (branch === undefined) throw new Error("no branch");
        let lastTick = -1;
        for (const boundary of branch.boundaries) {
          expect(boundary.tick).toBeGreaterThanOrEqual(lastTick);
          lastTick = boundary.tick;
          checkInvariants(c, boundary.state);
        }
      }, { runs: 60 });
    });
  }
});
