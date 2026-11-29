/**
 * PBT: exact fork parity at every indexed cursor (start, predecision, tick inside an input,
 * endpoint) against cold replay, and parent immutability. The <16 ms prepared-fork budget is
 * timed separately on a quiet process by `npm run bench:fork -- --surface=engine`.
 */
import { describe, expect, it } from "vitest";
import { forkFromNode, makeStart, openSession, submitCommand } from "@branchlab/core/engine";
import type { Command, CompiledScenario, Json, Session } from "@branchlab/core/engine";
import { compileFixture } from "../support/fixtures.ts";
import { opsSteps, talkSteps } from "../support/generators.ts";
import { forAll } from "../support/pbt.ts";

function build(c: CompiledScenario, steps: readonly (readonly [string, Json])[]): Session {
  let s = openSession(c, makeStart(c), "root", "main");
  steps.forEach(([verb, args], i) => {
    s = submitCommand(s, { kind: "input", requestId: `m${String(i)}`, branchId: "main", expectedHead: s.branches.get("main")?.head.digest ?? "", verb, args }).session;
  });
  return s;
}

function nextLawful(s: Session, branchId: string, horizon: number): Command {
  const head = s.branches.get(branchId)?.head;
  if (head === undefined) throw new Error("no head");
  const verb = head.state.tick < horizon ? "wait" : "diagnose";
  const args: Json = verb === "wait" ? { ticks: 1 } : { path: "checkout-pool", trigger: null, mechanism: null, certainty: "unknown", cites: [], nextCheck: null };
  return { kind: "input", requestId: `next-${branchId}`, branchId, expectedHead: head.digest, verb, args };
}

describe("fork parity (property)", () => {
  for (const [name, c, gen] of [["ops", compileFixture("pool-limited-ops"), opsSteps], ["talk", compileFixture("pool-limited-talk"), talkSteps]] as const) {
    it(`${name}: a hot fork at every cursor equals cold reconstruction and leaves the parent intact`, () => {
      forAll((g) => gen(g, g.int(2, 12)), (steps) => {
        const s0 = build(c, steps);
        const main = s0.branches.get("main");
        if (main === undefined) throw new Error("no main");
        const parent = `${main.head.digest}|${JSON.stringify(main.rows)}`;
        let s = s0;
        main.boundaries.forEach((b, i) => {
          if (b.state.terminal !== null) return;
          const id = `f${String(i)}`;
          const forked = submitCommand(s, { kind: "fork", requestId: `fork-${id}`, branchId: "main", expectedHead: main.head.digest, cursor: b.cursor, newBranchId: id });
          const accepted = submitCommand(forked.session, nextLawful(forked.session, id, c.horizon));
          expect(forked.response.ok).toBe(true);
          expect(accepted.response.ok).toBe(true);
          const child = forked.session.branches.get(id);
          expect(child?.head.digest).toBe(b.digest);
          expect(child?.head.state.pending).toEqual(b.state.pending);
          expect(child?.head.state.reads).toEqual(b.state.reads);
          expect(child?.head.state.promises).toEqual(b.state.promises);
          expect(child?.head.state.rngWord).toBe(b.state.rngWord);
          const cold = forkFromNode(c, makeStart(c), main.rows, b.cursor, `cold-${id}`);
          expect(cold.boundary.digest).toBe(b.digest);
          s = accepted.session;
        });
        const after = s.branches.get("main");
        expect(`${after?.head.digest ?? ""}|${JSON.stringify(after?.rows)}`).toBe(parent);
      }, { runs: 25 });
    });
  }
});
