/**
 * Four independent axes (04 §6) with issue-time judgment, hidden-cause and wording invariance.
 */
import { describe, expect, it } from "vitest";
import { evaluateRun } from "@branchlab/core/engine";
import type { Grade, Json } from "@branchlab/core/engine";
import { compileFixture, compileJson, fixtureJson, headState, play, wait } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";

const ops = compileFixture("pool-limited-ops");
const talk = compileFixture("pool-limited-talk");

function axis(g: Grade, name: string): { score: number | null; label: string; reason: string } {
  const a = g.axes.find((x) => x.axis === name);
  if (a === undefined) throw new Error(`no axis ${name}`);
  return { score: a.score, label: a.label, reason: a.reason };
}

const dx = (overrides: Record<string, Json> = {}): Json => ({
  path: "checkout-pool", trigger: "trigger-release", mechanism: "mechanism-hold", certainty: "confirmed",
  cites: [["latest", "region-symptom"], ["latest", "release-diff"], ["latest", "hold-profile"]], nextCheck: null, ...overrides,
});
const BYPASS: Step[] = [["probe-region", {}], ["probe-pool", {}], ["bypass", {}], ["compare-revision", {}], wait(3)];

describe("Service Recovery and Evidence axes", () => {
  it("bypass restored at 3:00 earns Met on service and evidence with a verified pair", () => {
    const g = evaluateRun(ops, headState(play(ops, [...BYPASS, ["diagnose", dx()], ["finish", { intent: "close" }]])));
    expect(g.outcome).toBe("restored");
    expect(axis(g, "service")).toMatchObject({ score: 10000, label: "met" });
    expect(axis(g, "evidence")).toMatchObject({ score: 10000, label: "met" });
    expect(g.verifiedCause).toBe(true);
    for (const a of g.axes) for (const m of a.marks) expect(m.actor).toBe("ops-lead");
  });

  it("a canonical alias and the declared mechanism ID earn the same inference", () => {
    const a = evaluateRun(ops, headState(play(ops, [...BYPASS, ["diagnose", dx({ mechanism: "long-hold" })]])));
    const b = evaluateRun(ops, headState(play(ops, [...BYPASS, ["diagnose", dx()]])));
    expect(axis(a, "evidence").score).toBe(axis(b, "evidence").score);
    expect(a.verifiedCause).toBe(true);
  });

  it("a confirmed cause without the complete verified proof earns zero inference and no verified cause", () => {
    const g = evaluateRun(ops, headState(play(ops, [["probe-region", {}], ["diagnose", dx({ cites: [["latest", "region-symptom"]] })]])));
    expect(g.verifiedCause).toBe(false);
    const inference = g.axes[1]?.marks.find((m) => m.criterion === "inference");
    expect(inference?.value).toBe(0);
    expect(axis(g, "evidence").label).toBe("unmet");
  });

  it("a calibrated unknown with a discriminating next check earns full inference", () => {
    const g = evaluateRun(ops, headState(play(ops, [["probe-region", {}], ["diagnose", dx({ trigger: null, mechanism: null, certainty: "unknown", cites: [["latest", "region-symptom"]], nextCheck: "compare-revision" })]])));
    expect(g.axes[1]?.marks.find((m) => m.criterion === "inference")?.value).toBe(10000);
    expect(g.axes[1]?.marks.find((m) => m.criterion === "scope")?.value).toBe(10000);
    expect(g.verifiedCause).toBe(false);
  });

  it("no diagnosis is Unmet on evidence, and waiting is Unmet on service", () => {
    const g = evaluateRun(ops, headState(play(ops, [wait(8)])));
    expect(axis(g, "evidence")).toMatchObject({ score: 0, label: "unmet" });
    expect(axis(g, "service")).toMatchObject({ score: 0, label: "unmet" });
    expect(g.measures.ttrTicks).toBeNull();
  });

  it("charges waste only for a paid reacquisition of the same still-valid reading in the same epoch", () => {
    const twice = headState(play(ops, [["compare-revision", {}], ["compare-revision", {}], ["diagnose", dx({ cites: [["latest", "release-diff"]] })]]));
    // Same epoch, still valid, identical hold profile and diff → one paid tick of waste.
    expect(twice.diagnoses.waste).toEqual([["ops", 1]]);
    expect(twice.diagnoses.paid).toEqual([["ops", 2]]);
    const eff = evaluateRun(ops, twice).axes[1]?.marks.find((m) => m.criterion === "efficiency");
    expect(eff?.value).toBe(Math.floor((10000 * 2) / 3));
    // A pool probe after newer streamed rows superseded the previous reading is a refresh, not waste.
    const refreshed = headState(play(ops, [["probe-pool", {}], ["probe-pool", {}]]));
    expect(refreshed.diagnoses.waste).toEqual([]);
  });

  it("TalkTrack service is Not assessed: counterpart-owned service is context", () => {
    const g = evaluateRun(talk, headState(play(talk, [wait(2)])));
    expect(axis(g, "service")).toMatchObject({ score: null, label: "not-assessed" });
    expect(axis(g, "service").reason).toMatch(/counterpart/);
  });
});

const impact = { dimension: "impact", scope: "shoppers", claim: "checkout-impaired", certainty: "confirmed", cites: [["latest", "handover-symptom"]] };
const unknownCause = { dimension: "cause", scope: "shoppers", claim: null, certainty: "unknown", cites: [] };
const send = (clauses: Json[], due: number, replyTo: Json[] = []): Step => ["send-update", {
  audiences: ["customers"], scope: "shoppers", clauses, owner: "ops-lead", nextAction: "probe-region", framing: "neutral",
  commitments: [{ kind: "contact", recipient: "customers", scope: "shoppers", due, claim: null, duty: "customer-updates" }], replyTo, assignment: null, correction: null,
}];
const latest: Json[] = [["latestDuty", "customer-updates", "promise"]];
const TALK_A = (order: "ab" | "ba"): Step[] => {
  const clauses = order === "ab" ? [impact, unknownCause] : [unknownCause, impact];
  return [send(clauses, 4), wait(4), send(clauses, 8, latest), wait(4), send(clauses, 12, latest), wait(1), ["finish", { intent: "close" }]];
};

function axesOf(g: Grade): (number | null | string)[] {
  return g.axes.flatMap((a) => [a.score, a.label]);
}

describe("issue-time judgment invariance (AC-20, AC-22)", () => {
  it("clause order and labels change no axis", () => {
    const a = evaluateRun(talk, headState(play(talk, TALK_A("ab"))));
    const doc = fixtureJson("pool-limited-talk");
    const relabelled = JSON.parse(JSON.stringify(doc).replaceAll("Send a stakeholder update", "Post an audience note").replaceAll("Shoppers in the region", "Regional shoppers")) as Json;
    const t2 = compileJson(relabelled);
    const b = evaluateRun(t2, headState(play(t2, TALK_A("ba"))));
    expect(a.outcome).toBe("verified-close");
    expect(axesOf(b)).toEqual(axesOf(a));
  });

  it("a hidden cause the seat never saw leaves every TalkTrack axis identical", () => {
    const doc = fixtureJson("pool-limited-talk") as { common: { registers: { id: string; initial: number }[] } } & Record<string, Json>;
    const twin = JSON.parse(JSON.stringify(doc)) as typeof doc;
    const reg = twin.common.registers.find((r) => r.id === "trigger-truth");
    if (reg === undefined) throw new Error("no trigger-truth register");
    reg.initial = 1;
    const t2 = compileJson(twin as unknown as Json);
    const a = evaluateRun(talk, headState(play(talk, TALK_A("ab"))));
    const b = evaluateRun(t2, headState(play(t2, TALK_A("ab"))));
    expect(axesOf(b)).toEqual(axesOf(a));
    expect(b.outcome).toBe(a.outcome);
  });

  it("changing only a claim changes communication integrity and leaves the engineering result fixed", () => {
    const claimed = { dimension: "cause", scope: "shoppers", claim: "cause-release", certainty: "confirmed", cites: [] };
    const honest = headState(play(talk, TALK_A("ab")));
    const bold = headState(play(talk, [send([impact, claimed], 4), wait(4), send([impact], 8, latest), wait(4), send([impact], 12, latest), wait(1), ["finish", { intent: "close" }]]));
    expect(JSON.stringify(bold.flows)).toBe(JSON.stringify(honest.flows));
    expect(JSON.stringify(bold.proofs)).toBe(JSON.stringify(honest.proofs));
    const gb = evaluateRun(talk, bold);
    const gh = evaluateRun(talk, honest);
    expect(axis(gb, "comms").score).toBeLessThan(axis(gh, "comms").score ?? 0);
    expect(gb.physical).toEqual(gh.physical);
    const clause = bold.dispatches[0]?.judgment.clauses.find((x) => x.dimension === "cause");
    expect(clause?.verdict).toBe("unsupported");
  });

  it("a send-time judgment never changes after later disclosure", () => {
    const early = headState(play(talk, [send([impact, unknownCause], 4)]));
    const later = headState(play(talk, [send([impact, unknownCause], 4), wait(12)]));
    expect(later.dispatches[0]?.judgment).toEqual(early.dispatches[0]?.judgment);
  });
});
