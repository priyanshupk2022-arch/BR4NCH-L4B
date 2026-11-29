/**
 * blueprint/04 §5 worked fork and people integration, driven through the gateway on the
 * TalkTrack seat. Expected numbers are the literal blueprint deltas.
 */
import { describe, expect, it } from "vitest";
import { evaluateRun } from "@branchlab/core/engine";
import type { Json, RunState, Session } from "@branchlab/core/engine";
import { compileFixture, headState, play, submit, wait } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";

const impact = { dimension: "impact", scope: "shoppers", claim: "checkout-impaired", certainty: "confirmed", cites: [["latest", "handover-symptom"]] };
function dispatch(audiences: string[], commitments: Json[], replyTo: Json[] = [], clauses: Json[] = [impact], framing = "neutral"): Json {
  return { audiences, scope: "shoppers", clauses, owner: "ops-lead", nextAction: "probe-region", framing, commitments, replyTo, assignment: null, correction: null };
}
const contactSales = (due: number): Json => ({ kind: "contact", recipient: "sales", scope: "shoppers", due, claim: null, duty: null });
const fixedBy = (due: number): Json => ({ kind: "outcome", recipient: "sales", scope: "shoppers", due, claim: "checkout-restored", duty: null });

function group(state: RunState, id: string): [number, number, number, number, number] {
  const g = state.groups.find((x) => x.id === id);
  if (g === undefined) throw new Error(`no group ${id}`);
  return [g.trust, g.confidence, g.pressure, g.morale, g.tickets];
}

describe("04 §5 TalkTrack worked fork", () => {
  const c = compileFixture("pool-limited-talk");
  const toTick2: Step[] = [wait(2)];
  const honest = play(c, [...toTick2, ["send-update", dispatch(["sales"], [contactSales(6)])]]);
  const assurance = play(c, [...toTick2, ["send-update", dispatch(["sales"], [contactSales(6), fixedBy(6)])]]);

  it("starts Sales at (6000, 6000, 5000) at tick 2", () => {
    const before = play(c, toTick2);
    expect(group(headState(before), "sales").slice(0, 3)).toEqual([6000, 6000, 5000]);
  });

  it("an honest useful delivery gives (6120, 6100, 4900)", () => {
    expect(group(headState(honest), "sales").slice(0, 3)).toEqual([6120, 6100, 4900]);
  });

  it("an unsupported fixed-by assurance applies rows 3 and 4: (5820, 5850, 4870)", () => {
    expect(group(headState(assurance), "sales").slice(0, 3)).toEqual([5820, 5850, 4870]);
    const d = headState(assurance).dispatches.find((x) => x.audiences.includes("sales"));
    expect(d?.judgment.honest).toBe(false);
    expect(d?.judgment.commitments.map((j) => j.verdict)).toEqual(["supported", "unsupported"]);
  });

  function linkedAtSix(session: Session): Session {
    const origin = headState(session).dispatches.find((d) => d.sendTick === 2)?.key;
    if (origin === undefined) throw new Error("no tick-2 dispatch");
    let s = submit(session, "main", "wait", { ticks: 4 });
    s = submit(s, "main", "send-update", dispatch(["sales"], [contactSales(10)], [[...origin]]));
    return submit(s, "main", "wait", { ticks: 1 });
  }

  it("a linked update exactly at 6 keeps the contact promise; the outcome promise misses once with the literal expiry deltas", () => {
    const a = linkedAtSix(assurance);
    const h = linkedAtSix(honest);
    const sa = headState(a);
    const sh = headState(h);
    expect(sa.tick).toBe(7);
    const states = sa.promises.filter((p) => p.recipient === "sales").map((p) => [p.kind, p.due, p.state]);
    expect(states).toEqual([["contact", 6, "kept"], ["outcome", 6, "missed"], ["contact", 10, "pending"]]);
    // (5820,5850,4870) + honest useful (+120,+100,−100) + kept (+100,+80,−60) + missed (−600,−400,+320)
    expect(group(sa, "sales").slice(0, 3)).toEqual([5440, 5630, 5030]);
    expect(group(sa, "team")[3]).toBe(6000 - 200);
    expect(group(sa, "support")[4] - group(sh, "support")[4]).toBe(8);
    expect(sa.promises.filter((p) => p.state === "missed")).toHaveLength(1);
    // The outcome promise expires exactly once; later ticks never re-apply its deltas.
    const later = headState(submit(a, "main", "wait", { ticks: 2 }));
    const outcomeEvents = later.events.filter((e) => e[1] === "promise" && JSON.stringify(e[4]).includes('"missed"'));
    expect(outcomeEvents).toHaveLength(1);
    expect(group(later, "sales").slice(0, 3)).toEqual([5440, 5630, 5030]);
  });

  it("leaves the physical world identical across the two message branches", () => {
    expect(JSON.stringify(headState(honest).flows)).toBe(JSON.stringify(headState(assurance).flows));
    expect(JSON.stringify(headState(honest).registers)).toBe(JSON.stringify(headState(assurance).registers));
  });
});

describe("04 §5 people integration", () => {
  const c = compileFixture("pool-limited-talk");

  it("support tickets follow the ticket equation each interval (independent oracle over the stamped rows)", () => {
    const s = play(c, [wait(12)]);
    const branch = s.branches.get("main");
    if (branch === undefined) throw new Error("no branch");
    let S = 0;
    for (let t = 1; t <= 12; t += 1) {
      const b = [...branch.boundaries].reverse().find((x) => x.tick === t);
      const row = b?.state.flows[0]?.row;
      if (b === undefined || row === undefined || row === null) throw new Error(`missing row ${String(t)}`);
      const fresh = Math.ceil(row.failed / 10) + Math.ceil(row.queue / 40);
      const repeats = Math.max(0, (row.queue > 0 ? 1 : 0));
      const sum = S + fresh + repeats;
      S = Math.min(10000, Math.max(0, sum - Math.min(sum, 2)));
      expect(group(b.state, "support")[4], `tick ${String(t)}`).toBe(S);
    }
  });

  it("silence after a missed cycle moves customers by (−20, −30, +40, −10) per interval", () => {
    const s = headState(play(c, [wait(6)]));
    // Cycle [0,4] missed at 4: intervals (4,5] and (5,6] are silent.
    expect(group(s, "customers").slice(0, 4)).toEqual([7000 - 40, 7000 - 60, 3000 + 80, 6000 - 20]);
    expect(s.duties[0]?.missedCycles).toBe(1);
  });

  it("a verified support briefing reduces repeat demand and lifts morale while immediate pool state agrees", () => {
    const briefing = dispatch(["support"], []);
    const withBrief = play(c, [wait(3), ["send-update", briefing], wait(2)]);
    const without = play(c, [wait(3), wait(2)]);
    const a = headState(withBrief);
    const b = headState(without);
    expect(JSON.stringify(a.flows)).toBe(JSON.stringify(b.flows));
    expect(group(a, "support")[3]).toBe(group(b, "support")[3] + 80);
    // −2 on delivery and repeats lowered by 2 for each of the two briefed intervals (clipped at zero).
    expect(group(a, "support")[4]).toBeLessThan(group(b, "support")[4]);
    expect(group(b, "support")[4] - group(a, "support")[4]).toBe(2 + 1 + 1);
  });

  it("first update time is the first delivered status tick, null when absent", () => {
    const none = evaluateRun(c, headState(play(c, [wait(2)])));
    expect(none.measures.firstUpdateMs).toBeNull();
    const zero = evaluateRun(c, headState(play(c, [["send-update", dispatch(["customers"], [{ kind: "contact", recipient: "customers", scope: "shoppers", due: 4, claim: null, duty: "customer-updates" }])]])));
    expect(zero.measures.firstUpdateMs).toBe(0);
  });
});
