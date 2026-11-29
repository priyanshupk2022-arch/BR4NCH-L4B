/**
 * PBT: bit-for-bit determinism of P/S/G and replay digests across fresh runs, ID changes and
 * cold replay; a changed semantic field localizes to its prefix.
 */
import { describe, expect, it } from "vitest";
import { evaluateRun, gradeDigest, gradeJson, inputPrefix, makeStart, openSession, replayRows, rootPrefix, submitCommand } from "@branchlab/core/engine";
import type { CompiledScenario, Session } from "@branchlab/core/engine";
import { compileFixture } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";
import { opsSteps, talkSteps } from "../support/generators.ts";
import { forAll } from "../support/pbt.ts";

const ops = compileFixture("pool-limited-ops");
const talk = compileFixture("pool-limited-talk");

interface Trace {
  readonly heads: string[];
  readonly codes: string[];
  readonly session: Session;
}

function run(c: CompiledScenario, steps: readonly Step[], ids: string): Trace {
  let session = openSession(c, makeStart(c), `root-${ids}`, `branch-${ids}`);
  const heads: string[] = [];
  const codes: string[] = [];
  steps.forEach(([verb, args], i) => {
    const head = session.branches.get(`branch-${ids}`)?.head.digest ?? "";
    const out = submitCommand(session, { kind: "input", requestId: `${ids}-${String(i)}`, branchId: `branch-${ids}`, expectedHead: head, verb, args });
    session = out.session;
    codes.push(out.response.ok ? "ok" : out.response.code);
    heads.push(session.branches.get(`branch-${ids}`)?.head.digest ?? "");
  });
  return { heads, codes, session };
}

function digests(c: CompiledScenario, t: Trace, ids: string): { prefixes: readonly string[]; boundaries: string[]; grade: string } {
  const b = t.session.branches.get(`branch-${ids}`);
  if (b === undefined) throw new Error("no branch");
  return { prefixes: b.prefixes, boundaries: b.boundaries.map((x) => x.digest), grade: gradeDigest(gradeJson(evaluateRun(c, b.head.state))) };
}

describe("replay determinism (property)", () => {
  for (const [name, c, gen] of [["ops", ops, opsSteps], ["talk", talk, talkSteps]] as const) {
    it(`${name}: two fresh runtimes with different request/branch IDs produce identical digests at every boundary`, () => {
      forAll((g) => gen(g, g.int(1, 14)), (steps) => {
        const a = run(c, steps, "a");
        const b = run(c, steps, "b");
        expect(b.codes).toEqual(a.codes);
        expect(b.heads).toEqual(a.heads);
        expect(digests(c, b, "b")).toEqual(digests(c, a, "a"));
      }, { runs: 40 });
    });

    it(`${name}: a cold replay of the accepted journal reproduces every indexed boundary digest`, () => {
      forAll((g) => gen(g, g.int(1, 14)), (steps) => {
        const t = run(c, steps, "x");
        const branch = t.session.branches.get("branch-x");
        if (branch === undefined) throw new Error("no branch");
        const cold = replayRows(c, makeStart(c), branch.rows);
        expect(cold.boundaries.map((x) => x.digest)).toEqual(branch.boundaries.map((x) => x.digest));
        expect(cold.prefixes).toEqual(branch.prefixes);
      }, { runs: 40 });
    });
  }

  it("P0 and P_i follow the bl.start.1 / bl.input.1 chains and a changed field localizes to its index", () => {
    forAll((g) => ({ steps: opsSteps(g, g.int(3, 10)), k: g.int(0, 9) }), ({ steps }) => {
      const t = run(ops, steps, "p");
      const branch = t.session.branches.get("branch-p");
      if (branch === undefined) throw new Error("no branch");
      expect(branch.prefixes[0]).toBe(rootPrefix(makeStart(ops)));
      branch.rows.forEach((row, i) => {
        expect(branch.prefixes[i + 1]).toBe(inputPrefix(branch.prefixes[i] ?? "", row.index, row.issueTick, row.verb, row.args));
      });
      const waitAt = branch.rows.findIndex((r) => r.verb === "wait" && JSON.stringify(r.args) === '{"ticks":1}');
      if (waitAt < 0) return;
      const altered = branch.rows.map((r, i) => (i === waitAt ? { ...r, args: { ...(r.args as Record<string, number>), ticks: 2 } } : r)).slice(0, waitAt + 1);
      const p = replayRows(ops, makeStart(ops), altered).prefixes;
      expect(p.slice(0, waitAt + 1)).toEqual(branch.prefixes.slice(0, waitAt + 1));
      expect(p[waitAt + 1]).not.toBe(branch.prefixes[waitAt + 1]);
    }, { runs: 40 });
  });
});
