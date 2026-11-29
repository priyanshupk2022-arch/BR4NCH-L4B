/**
 * test:solvability — valid, broken, hostile and budget fixtures through the same
 * parse → compile → admit gate (04 §10). Only a proven exact instance is admitted.
 */
import { describe, expect, it } from "vitest";
import { admitScenario } from "@branchlab/core/content";
import { DEFAULT_LIMITS } from "@branchlab/core/engine";
import type { Json } from "@branchlab/core/engine";
import { fixtureBytes, fixtureJson } from "../support/fixtures.ts";
import { forAll } from "../support/pbt.ts";
import type { Gen } from "../support/pbt.ts";

type Doc = Record<string, Json>;
interface Input { at: number; verb: string; args: Json }
interface Witness { policyA: { inputs: Input[]; checks: Json[] }; policyB: { inputs: Input[]; checks: Json[] }; falseClose: { inputs: Input[]; checks: Json[] }; baseline: { inputs: Input[]; checks: Json[] }; repair: { inputs: Input[]; checks: Json[] } }

const enc = (doc: Json): Uint8Array => new TextEncoder().encode(JSON.stringify(doc));
function withWitness(name: string, mutate: (w: Witness, doc: Doc) => void): Uint8Array {
  const doc = JSON.parse(JSON.stringify(fixtureJson(name))) as Doc & { witnesses: Witness[] };
  const w = doc.witnesses[0];
  if (w === undefined) throw new Error("no witness");
  mutate(w, doc);
  return enc(doc);
}

describe("admission of the authored engine fixtures", () => {
  for (const name of ["pool-limited-ops", "pool-limited-talk"]) {
    it(`${name}: passes all six stages with a complete receipt`, () => {
      const a = admitScenario(fixtureBytes(name));
      if (a.status !== "admitted") throw new Error(`${a.status}: ${a.path} ${a.reason}`);
      const v = a.verdicts[0];
      if (v === undefined || v.status !== "pass") throw new Error("missing pass receipt");
      expect(v.start[2]).toBe(a.contentHash);
      expect(v.ablations.every((x) => x.lost)).toBe(true);
      expect(v.negativeControls.map((x) => [x.name, x.refused])).toEqual([["stale", true], ["falseClose", true], ["zero-gate", true]]);
      expect(v.repeat.every((x) => x.equal)).toBe(true);
      expect(v.usage.events).toBeLessThanOrEqual(DEFAULT_LIMITS.eventsPerFile);
      expect(v.usage.fuel).toBeLessThanOrEqual(DEFAULT_LIMITS.fuelPerFile);
    });
  }
});

describe("broken witnesses are refused with a typed failure path", () => {
  it.each([
    ["a sole policy duplicated as both routes", "pool-limited-ops", (w: Witness) => { w.policyB = JSON.parse(JSON.stringify(w.policyA)) as Witness["policyB"]; }, "policies", /share every effective change class/],
    ["a reordered one-policy double", "pool-limited-ops", (w: Witness) => {
      const b = JSON.parse(JSON.stringify(w.policyA)) as Witness["policyB"];
      const [p0, p1] = [b.inputs[0], b.inputs[1]];
      if (p0 === undefined || p1 === undefined) throw new Error("short policy");
      b.inputs[0] = { ...p1, at: 0 };
      b.inputs[1] = { ...p0, at: 1 };
      w.policyB = b;
    }, "policies", /share every effective change class/],
    ["an unearned close accepted by the negative control", "pool-limited-ops", (w: Witness) => { w.falseClose = { inputs: w.policyA.inputs, checks: [] }; }, "falseClose", /negative control reached restored/],
    ["a required clue skipped before its decision", "pool-limited-ops", (w: Witness) => { w.policyB.inputs = w.policyB.inputs.map((i) => (i.verb === "compare-revision" ? { at: i.at, verb: "wait", args: { ticks: 1 } } : i)); }, "policyB", /rollback needs a current reading of hold-profile/],
    ["a mitigation inside the inaction baseline", "pool-limited-ops", (w: Witness) => { w.baseline.inputs = [{ at: 0, verb: "bypass", args: {} }]; }, "baseline", /not a wait/],
    ["a falsified witness check", "pool-limited-ops", (w: Witness) => { (w.policyA.checks[2] as { value: number }).value = 5; }, "policyA", /TTR/],
    ["a talk policy without its liaison chain", "pool-limited-talk", (w: Witness) => { w.policyB.inputs = w.policyB.inputs.filter((i) => i.verb !== "assign-update"); }, "policyB", /check|outcome/],
  ] as const)("refuses %s", (_label, name, mutate, path, condition) => {
    const a = admitScenario(withWitness(name, mutate));
    expect(a.status).toBe("rejected");
    if (a.status !== "rejected") return;
    expect(a.stage).toBe("solvability");
    expect(a.path).toBe(`a-pool-early:${path}`);
    expect(a.reason).toMatch(condition);
  });

  it("refuses a decorative change bolted onto an otherwise identical route", () => {
    const bytes = withWitness("pool-limited-ops", (w) => {
      const b = JSON.parse(JSON.stringify(w.policyA)) as Witness["policyB"];
      b.inputs.splice(5, 0, { at: 6, verb: "scale-up", args: {} });
      b.checks = [];
      w.policyB = b;
    });
    const a = admitScenario(bytes);
    expect(a.status).toBe("rejected");
  });
});

describe("hostile data and budgets", () => {
  it.each([
    ["a prototype-sensitive key", new TextEncoder().encode('{"__proto__":{"polluted":true}}'), "bytes"],
    ["nesting deeper than 32", new TextEncoder().encode("[".repeat(40) + "]".repeat(40)), "bytes"],
    ["a document above 256 KiB", new TextEncoder().encode(`"${"x".repeat(270 * 1024)}"`), "bytes"],
    ["invalid UTF-8", Uint8Array.from([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]), "bytes"],
    ["an empty file", new Uint8Array(), "bytes"],
    ["a JSON array instead of a scenario", new TextEncoder().encode("[]"), "schema"],
  ] as const)("rejects %s before compilation and admits nothing", (_label, bytes, stage) => {
    const a = admitScenario(bytes);
    expect(a.status).toBe("rejected");
    if (a.status === "rejected") expect(a.stage).toBe(stage);
    expect(a.verdicts).toEqual([]);
  });

  it("a fake approval capability fails compilation", () => {
    const doc = JSON.parse(JSON.stringify(fixtureJson("pool-limited-ops"))) as { common: { claims: { authority: string | null }[] } } & Doc;
    const claim = doc.common.claims[0];
    if (claim === undefined) throw new Error("no claim");
    claim.authority = "approve-refund";
    const a = admitScenario(enc(doc as unknown as Json));
    expect(a.status).toBe("rejected");
    if (a.status === "rejected") expect(a.reason).toMatch(/no role approves/);
  });

  it("is inconclusive exactly one event beyond the measured budget and blocks admission", () => {
    const first = admitScenario(fixtureBytes("pool-limited-ops"));
    const v = first.verdicts[0];
    if (v === undefined || v.status !== "pass") throw new Error("baseline admission must pass");
    const exact = admitScenario(fixtureBytes("pool-limited-ops"), { ...DEFAULT_LIMITS, eventsPerFile: v.usage.events });
    expect(exact.status).toBe("admitted");
    const short = admitScenario(fixtureBytes("pool-limited-ops"), { ...DEFAULT_LIMITS, eventsPerFile: v.usage.events - 1 });
    expect(short.status).toBe("inconclusive");
    const fuel = admitScenario(fixtureBytes("pool-limited-ops"), { ...DEFAULT_LIMITS, fuelPerWitness: 50 });
    expect(fuel.status).toBe("inconclusive");
    if (fuel.status === "inconclusive") expect(fuel.reason).toMatch(/fuel/);
  });
});

function paths(v: Json, prefix: (string | number)[] = []): (string | number)[][] {
  const out: (string | number)[][] = [prefix];
  if (Array.isArray(v)) (v as readonly Json[]).forEach((x, i) => out.push(...paths(x, [...prefix, i])));
  else if (v !== null && typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, Json>)) out.push(...paths(x, [...prefix, k]));
  return out;
}

function mutate(doc: Json, g: Gen): Json {
  const copy = JSON.parse(JSON.stringify(doc)) as Json;
  const all = paths(copy).filter((p) => p.length > 0);
  const target = g.pick(all);
  const parentPath = target.slice(0, -1);
  let parent: Json = copy;
  for (const k of parentPath) parent = (parent as Record<string | number, Json>)[k] ?? null;
  const key = target[target.length - 1] ?? "";
  const holder = parent as Record<string | number, Json>;
  const kind = g.int(0, 3);
  if (kind === 0 && !Array.isArray(parent)) delete holder[key];
  else if (kind === 1 && !Array.isArray(parent)) holder[`zz-unknown-${String(key)}`] = 1;
  else if (kind === 2) holder[key] = typeof holder[key] === "number" ? `${String(holder[key])}.5` : 1.5;
  else holder[key] = typeof holder[key] === "string" ? 12 : "not-a-number";
  return copy;
}

describe("generated invalid documents are never admitted (property)", () => {
  const doc = fixtureJson("pool-limited-ops") as Json;
  it("structural mutations are rejected with a path", () => {
    forAll((g) => mutate(doc, g), (bad) => {
      const a = admitScenario(enc(bad));
      expect(a.status).not.toBe("admitted");
      if (a.status === "rejected") expect(a.path.length).toBeGreaterThan(0);
    }, { runs: 120 });
  });

  it("deleting any single witness input leaves the instance unproven", () => {
    for (const trace of ["policyA", "policyB", "repair"] as const) {
      const n = ((doc as unknown as { witnesses: Witness[] }).witnesses[0]?.[trace].inputs.length ?? 0);
      for (let k = 0; k < n; k += 1) {
        const bytes = withWitness("pool-limited-ops", (w) => { w[trace].inputs.splice(k, 1); });
        expect(admitScenario(bytes).status, `${trace} without input ${String(k + 1)}`).not.toBe("admitted");
      }
    }
  });
});
