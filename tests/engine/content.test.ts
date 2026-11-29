/**
 * Strict parse and compile (04 §9, §10 stage 1): each failure names the JSON path and reason.
 */
import { describe, expect, it } from "vitest";
import { compileBytes } from "@branchlab/core/content";
import type { Json } from "@branchlab/core/engine";
import { fixtureJson } from "../support/fixtures.ts";

type Doc = Record<string, Json>;
const base = (): Doc => fixtureJson("pool-limited-ops");
const enc = (doc: Json): Uint8Array => new TextEncoder().encode(JSON.stringify(doc));

function failure(doc: Json): { stage: string; path: string; reason: string } {
  const r = compileBytes(enc(doc));
  if (r.ok) throw new Error("expected the document to be rejected");
  return r;
}

function edit(mutate: (doc: Doc & { common: Record<string, Json[]> }) => void): Doc {
  const d = JSON.parse(JSON.stringify(base())) as Doc & { common: Record<string, Json[]> };
  mutate(d);
  return d;
}

describe("format-1 schema and compiler", () => {
  it("compiles both authored engine fixtures with matching common and pair digests", () => {
    const a = compileBytes(enc(base()));
    const b = compileBytes(enc(fixtureJson("pool-limited-talk")));
    if (!a.ok || !b.ok) throw new Error("fixtures must compile");
    expect(a.compiled.commonHash).toBe(b.compiled.commonHash);
    expect(a.compiled.pairHash).toBe(b.compiled.pairHash);
    expect(a.compiled.contentHash).not.toBe(b.compiled.contentHash);
    expect(a.compiled.contentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    ["an unknown top-level key", (d: Doc) => { d["extra"] = 1; }, "$.extra", /unknown key/],
    ["a missing required key", (d: Doc) => { delete d["licenseNotice"]; }, "$.licenseNotice", /missing/],
    ["a non-MIT license", (d: Doc) => { d["license"] = "GPL-3.0"; }, "$.license", /literal/],
    ["an incompatible engine version", (d: Doc) => { d["engineCompatibility"] = "2.0.0"; }, "$.engineCompatibility", /engine 1.0.0/],
    ["a non-canonical seed", (d: Doc & { variation?: Json }) => { (d.variation as { starts: { seed: string }[] }).starts[0]!.seed = "007"; }, "$.variation.starts[0].seed", /canonical/],
  ] as const)("rejects %s", (_label, mutate, path, reason) => {
    const f = failure(edit(mutate as (d: Doc) => void));
    expect(f.path).toBe(path);
    expect(f.reason).toMatch(reason);
  });

  it("rejects an unknown expression operator with its path", () => {
    const d = edit((x) => { (x.common["rules"]![0] as Record<string, Json>)["when"] = ["xor", ["clock"], ["lit", "tick", 3]]; });
    const f = failure(d);
    expect(f.path).toBe("$.common.rules[0].when");
    expect(f.reason).toMatch(/unknown condition operator/);
  });

  it("rejects a unit mismatch in a comparison", () => {
    const d = edit((x) => { (x.common["rules"]![0] as Record<string, Json>)["when"] = ["eq", ["clock"], ["lit", "ms", 3]]; });
    expect(failure(d).reason).toMatch(/unit mismatch/);
  });

  it("rejects a player guard reading a private register (unsafe visibility)", () => {
    const d = edit((x) => { (x.common["actions"]!.find((a) => (a as { id: string }).id === "bypass") as Record<string, Json>)["guard"] = ["eq", ["reg", "hold-ms"], ["lit", "ms", 4000]]; });
    const f = failure(d);
    expect(f.reason).toMatch(/not visible to the ops role/);
  });

  it("rejects a customer-register write that does not list its impacted flow", () => {
    const d = edit((x) => { (x.common["actions"]!.find((a) => (a as { id: string }).id === "scale-up") as Record<string, Json>)["impactFlows"] = []; });
    expect(failure(d).reason).toMatch(/without listing flow "checkout-flow"/);
  });

  it("rejects a dangling observation reference in a proof", () => {
    const d = edit((x) => { ((x.common["claims"]![0] as { proof: Json[][][] }).proof[0]![0]!)[0] = "ghost-reading"; });
    expect(failure(d).reason).toMatch(/unknown observation "ghost-reading"/);
  });

  it("rejects authority lists that disagree", () => {
    const d = edit((x) => { (x.common["actions"]!.find((a) => (a as { id: string }).id === "bypass") as Record<string, Json>)["roles"] = ["comms-lead", "ops-lead"]; });
    expect(failure(d).reason).toMatch(/does not list "bypass" in can/);
  });

  it("rejects a verified source that does not bind its fact truth", () => {
    const d = edit((x) => { (x.common["observations"]!.find((o) => (o as { id: string }).id === "region-symptom") as Record<string, Json>)["channel"] = ["reg", "mech-truth"]; });
    expect(failure(d).reason).toMatch(/value map|truth channel/);
  });

  it("rejects a start without a witness set and a duplicate witness start", () => {
    const d = edit((x) => { x["witnesses"] = [(x["witnesses"] as Json[])[0] ?? null, (x["witnesses"] as Json[])[0] ?? null]; });
    expect(failure(d).reason).toMatch(/one witness set per start/);
  });

  it("rejects two flows owning the same capacity register", () => {
    const d = edit((x) => {
      const f = JSON.parse(JSON.stringify(x.common["flows"]![0])) as Record<string, Json>;
      f["id"] = "second-flow";
      x.common["flows"]!.push(f);
    });
    expect(failure(d).reason).toMatch(/already owned/);
  });

  it("rejects an at-rule that is not a clock-equals trigger", () => {
    const d = edit((x) => { (x.common["rules"]![0] as Record<string, Json>)["when"] = ["ge", ["clock"], ["lit", "tick", 3]]; });
    expect(failure(d).reason).toMatch(/at-rule/);
  });

  it("rejects a reserved verb used as an action ID", () => {
    const d = edit((x) => {
      const a = x.common["actions"]!.find((y) => (y as { id: string }).id === "probe-pool") as Record<string, Json>;
      a["id"] = "wait";
    });
    expect(failure(d).stage).toBe("compile");
  });
});
