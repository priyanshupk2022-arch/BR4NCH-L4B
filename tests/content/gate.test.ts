import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { admitCatalogue, admitScenario, compileCatalogue } from "@branchlab/core/content";
import { DEFAULT_LIMITS } from "@branchlab/core/engine";
import { CONTRIBUTOR, fixtureAt, mutate } from "../support/catalogue.ts";

const OPS = "scenarios/engine-pool-ops.scenario.json";
const PARTNER = "scenarios/partner-containment.scenario.json";

interface Input { at: number; verb: string; args: Record<string, unknown> }
interface Check { at: number; after: number; subject: unknown[]; op: string; value: unknown }
interface Trace { inputs: Input[]; checks: Check[] }
type Witness = Record<string, Trace>;

function witnessOf(doc: Record<string, unknown>): Witness {
  const w = (doc["witnesses"] as Witness[])[0];
  if (w === undefined) throw new Error("no witness set");
  return w;
}

const partnerBytes = (): Uint8Array => new Uint8Array(readFileSync(CONTRIBUTOR));

describe("catalogue admission uses the six-stage gate", () => {
  it("admits a valid file with one pass receipt per start and counts its dated checks", () => {
    const cat = admitCatalogue([fixtureAt(OPS, "pool-limited-ops")]);
    expect(cat.problems).toEqual([]);
    const [entry] = cat.entries;
    expect(entry?.receipts).toHaveLength(1);
    const doc = JSON.parse(new TextDecoder().decode(fixtureAt(OPS, "pool-limited-ops").bytes)) as Record<string, unknown>;
    const expected = Object.values(witnessOf(doc)).filter((t): t is Trace => typeof t === "object" && t !== null && "checks" in t).reduce((n, t) => n + t.checks.length, 0);
    expect(entry?.receipts[0]?.checks).toBe(expected);
  }, 60_000);

  it("rejects an unsolvable file at the failing start and trace and keeps it out of the catalogue", () => {
    const broken = mutate(fixtureAt(OPS, "pool-limited-ops").bytes, (d) => {
      const check = witnessOf(d)["policyA"]?.checks.find((c) => c.subject[0] === "result" && c.subject[1] === "outcome");
      if (check === undefined) throw new Error("policyA has no outcome check");
      check.value = "unresolved";
    });
    const cat = admitCatalogue([{ path: OPS, bytes: broken }]);
    expect(cat.entries).toEqual([]);
    expect(cat.problems).toMatchObject([{ path: OPS, stage: "solvability", where: "a-pool-early:policyA" }]);
  }, 60_000);

  it("treats an exhausted budget as inconclusive and blocks the file", () => {
    const cat = admitCatalogue([fixtureAt(OPS, "pool-limited-ops")], { ...DEFAULT_LIMITS, eventsPerFile: 100 });
    expect(cat.entries).toEqual([]);
    expect(cat.problems).toMatchObject([{ path: OPS, stage: "budget", where: "a-pool-early:budget" }]);
  }, 60_000);
});

describe("contributor fixture partner-containment (05 §6)", () => {
  it("passes stage 1 under its own identity and is a single-seat ops case", () => {
    const cat = compileCatalogue([{ path: PARTNER, bytes: partnerBytes() }]);
    expect(cat.problems).toEqual([]);
    expect(cat.entries).toMatchObject([{ scenarioId: "partner-containment", seat: "ops", incidentId: "partner-credential-drill" }]);
  });

  it("is admitted with two distinct routes: owner-acknowledged replacement and partner-only admission", () => {
    const a = admitScenario(partnerBytes());
    if (a.status !== "admitted") throw new Error(`not admitted: ${a.status} ${a.status === "rejected" ? `${a.path} ${a.reason}` : ""}`);
    const [receipt] = a.verdicts;
    if (receipt?.status !== "pass") throw new Error("expected a pass receipt");
    const sig = Object.fromEntries(receipt.witnesses.map((w) => [w.name, w.signature]));
    expect(sig["policyA"]).toContain("containment|credential-state|up");
    expect(sig["policyA"]).not.toContain("partner-orders|admission|gate|down|partner-accounts");
    expect(sig["policyB"]).toContain("partner-orders|admission|gate|down|partner-accounts");
    expect(sig["policyB"]).not.toContain("containment|credential-state|up");
    expect(receipt.ablations.every((x) => x.lost)).toBe(true);
    expect(receipt.witnesses.find((w) => w.name === "policyA")?.verifiedCause).toBe(true);
  }, 60_000);

  it("refuses a blanket member cutoff in place of partner-only containment", () => {
    const blanket = mutate(partnerBytes(), (d) => {
      const actions = (d["common"] as { actions: { id: string; effects: unknown[][] }[] }).actions;
      const cap = actions.find((x) => x.id === "cap-partner");
      if (cap === undefined) throw new Error("no cap-partner action");
      cap.effects = [["set", "partner-gate", ["lit", "bp", 0], 0], ["set", "gate", ["lit", "bp", 0], 0]];
    });
    const a = admitScenario(blanket);
    expect(a.status).toBe("rejected");
    if (a.status === "rejected") expect(a.path).toMatch(/^a-partner-key:policyB$/);
  }, 60_000);

  it("refuses a replacement route that never activates the replacement", () => {
    const decorative = mutate(partnerBytes(), (d) => {
      const policyA = witnessOf(d)["policyA"];
      if (policyA === undefined) throw new Error("no policyA");
      policyA.inputs = policyA.inputs.filter((i) => i.verb !== "rotate-credential");
    });
    const a = admitScenario(decorative);
    expect(a.status).toBe("rejected");
    if (a.status === "rejected") expect(a.path).toBe("a-partner-key:policyA");
  }, 60_000);
});
