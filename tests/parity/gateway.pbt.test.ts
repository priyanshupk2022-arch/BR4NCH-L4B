/**
 * PBT: the single command gateway. Exact duplicates return the original receipt, reused IDs
 * with different bytes and stale heads are rejected, and none of these mutate history.
 */
import { describe, expect, it } from "vitest";
import { makeStart, openSession, submitCommand } from "@branchlab/core/engine";
import type { Command, InputCommand, Session } from "@branchlab/core/engine";
import { compileFixture } from "../support/fixtures.ts";
import { opsSteps, talkSteps } from "../support/generators.ts";
import { forAll } from "../support/pbt.ts";

function fingerprint(s: Session): string {
  return [...s.branches.values()].map((b) => `${b.branchId}:${b.head.digest}:${String(b.rows.length)}:${String(b.boundaries.length)}`).join("|");
}

describe("gateway idempotency and stale-head rejection (property)", () => {
  for (const [name, c, gen] of [["ops", compileFixture("pool-limited-ops"), opsSteps], ["talk", compileFixture("pool-limited-talk"), talkSteps]] as const) {
    it(`${name}: noise commands never change the accepted history`, () => {
      forAll((g) => ({ steps: gen(g, g.int(2, 12)), noise: Array.from({ length: 12 }, () => g.int(0, 3)) }), ({ steps, noise }) => {
        let clean = openSession(c, makeStart(c), "r", "b");
        let noisy = openSession(c, makeStart(c), "r", "b");
        const sent: Command[] = [];
        const heads: string[] = [noisy.branches.get("b")?.head.digest ?? ""];
        steps.forEach(([verb, args], i) => {
          const cmd = (s: Session): InputCommand => ({ kind: "input", requestId: `q${String(i)}`, branchId: "b", expectedHead: s.branches.get("b")?.head.digest ?? "", verb, args });
          clean = submitCommand(clean, cmd(clean)).session;
          const command = cmd(noisy);
          const first = submitCommand(noisy, command);
          noisy = first.session;
          sent.push(command);
          heads.push(noisy.branches.get("b")?.head.digest ?? "");
          const mode = noise[i] ?? 0;
          const before = fingerprint(noisy);
          if (mode === 1) {
            // Exact retry, possibly against an older head: same response, same session.
            const retry = submitCommand(noisy, command);
            expect(retry.response).toEqual(first.response);
            expect(retry.session).toBe(noisy);
          } else if (mode === 2 && first.response.ok) {
            const conflict = submitCommand(noisy, { ...command, verb: "wait", args: { ticks: 999 } });
            expect(conflict.response.ok).toBe(false);
            if (!conflict.response.ok) expect(conflict.response.code).toBe("requestConflict");
            expect(fingerprint(conflict.session)).toBe(before);
          } else if (mode === 3 && heads.length > 2 && heads[heads.length - 1] !== heads[0]) {
            const stale = submitCommand(noisy, { kind: "input", requestId: `stale-${String(i)}`, branchId: "b", expectedHead: heads[0] ?? "", verb: "wait", args: { ticks: 1 } });
            expect(stale.response.ok).toBe(false);
            if (!stale.response.ok) expect(stale.response.code).toBe("staleHead");
            expect(stale.session).toBe(noisy);
          }
        });
        // Replaying every earlier command again returns its original response.
        for (const command of sent) expect(submitCommand(noisy, command).session).toBe(noisy);
        expect(noisy.branches.get("b")?.head.digest).toBe(clean.branches.get("b")?.head.digest);
        expect(noisy.branches.get("b")?.rows).toEqual(clean.branches.get("b")?.rows);
      }, { runs: 50 });
    });
  }
});
