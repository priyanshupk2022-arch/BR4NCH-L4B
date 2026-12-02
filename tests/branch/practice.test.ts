/**
 * `npm run test:branch` · practice measures and private rank (04 §6 "Typed measures and rank",
 * AC-26). Literal arithmetic: restored runs of 2:00 and 4:00 plus one unresolved give a mean of
 * 3:00 over two restored with one unresolved, never a zero for the unresolved run.
 */
import { describe, expect, it } from "vitest";
import { ledgerOf, measureRecord, practiceSummary } from "@branchlab/core/local";
import type { MeasureLedger } from "@branchlab/core/local";

let t = 0;
function m(over: Partial<MeasureLedger> & { readonly seed: string }): MeasureLedger {
  t += 1;
  return measureRecord({
    runId: `run-${String(t)}`, branchId: `b-${String(t)}`, seat: "ops", incidentId: "checkout-meltdown", contentHash: "a".repeat(64), reviewed: true,
    outcome: "restored", ttrTicks: 4, firstUpdateTicks: null, verifiedCause: false, tick: 8, finishedAt: 1000 + t, ...over,
  });
}

describe("TTR and MTTR over the named population", () => {
  it("2:00, 4:00 and one unresolved → mean 3:00 · 2 restored · 1 unresolved", () => {
    const ledger = ledgerOf([m({ seed: "0", ttrTicks: 4 }), m({ seed: "1", ttrTicks: 8 }), m({ seed: "2", ttrTicks: null, outcome: "unresolved" })]);
    const p = practiceSummary(ledger, "ops", "checkout-meltdown");
    expect(p.runs).toBe(3);
    expect(p.withValue).toBe(2);
    expect(p.without).toBe(1);
    expect(p.meanMs).toBe(180_000);
    expect(p.values.map((v) => v.ms)).toEqual([120_000, 240_000, null]);
  });

  it("no restored run gives no mean, not zero", () => {
    const p = practiceSummary(ledgerOf([m({ seed: "0", ttrTicks: null, outcome: "unresolved" })]), "ops", "checkout-meltdown");
    expect(p.meanMs).toBeNull();
    expect(p.without).toBe(1);
  });

  it("TalkTrack uses time to first delivered update and keeps no delivery separate", () => {
    const ledger = ledgerOf([m({ seed: "0", seat: "talk", outcome: "responsible-handoff", ttrTicks: null, firstUpdateTicks: 0 }), m({ seed: "1", seat: "talk", outcome: "unresolved", ttrTicks: null, firstUpdateTicks: null })]);
    const p = practiceSummary(ledger, "talk", "checkout-meltdown");
    expect(p.metric).toBe("first-update");
    expect(p.meanMs).toBe(0);
    expect(p.withValue).toBe(1);
    expect(p.without).toBe(1);
  });
});

describe("Responder and Systems Investigator (seat-specific, distinct reviewed seeds)", () => {
  it("Responder needs one qualifying reviewed outcome; an unreviewed case is practice feedback only", () => {
    expect(practiceSummary(ledgerOf([m({ seed: "0", reviewed: false })]), "ops", "checkout-meltdown").responder.earned).toBe(false);
    expect(practiceSummary(ledgerOf([m({ seed: "0" })]), "ops", "checkout-meltdown").responder).toEqual({ earned: true, by: { seed: "0", outcome: "restored" } });
  });

  it("verify on seed 0, repeat seed 0, then verify on seed 1: the higher rank only after both distinct seeds", () => {
    const first = [m({ seed: "0", verifiedCause: true })];
    const repeat = [...first, m({ seed: "0", verifiedCause: true })];
    const second = [...repeat, m({ seed: "1", verifiedCause: true })];
    expect(practiceSummary(ledgerOf(first), "ops", "checkout-meltdown").investigator).toEqual({ earned: false, seeds: ["0"], remaining: 1 });
    expect(practiceSummary(ledgerOf(repeat), "ops", "checkout-meltdown").investigator).toEqual({ earned: false, seeds: ["0"], remaining: 1 });
    expect(practiceSummary(ledgerOf(second), "ops", "checkout-meltdown").investigator).toEqual({ earned: true, seeds: ["0", "1"], remaining: 0 });
  });

  it("stays specific to the seat", () => {
    const ledger = ledgerOf([m({ seed: "0", verifiedCause: true }), m({ seed: "1", verifiedCause: true })]);
    expect(practiceSummary(ledger, "talk", "checkout-meltdown").investigator.earned).toBe(false);
    expect(practiceSummary(ledger, "talk", "checkout-meltdown").responder.earned).toBe(false);
  });
});
