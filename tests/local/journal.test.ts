/**
 * `npm run test:storage`: journal records, chain verification and checkpoint cadence (03 §4,
 * 04 §§1, 8), plus purity of the local codecs.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { inputPrefix, rootPrefix } from "@branchlab/core/engine";
import type { Json, StartTuple } from "@branchlab/core/engine";
import { CHECKPOINT_EVERY, branchRecord, chainTo, checkpointIndicesDue, decisionRecord, decodeStored, runRecord } from "@branchlab/core/local";
import type { DecisionRecord, HeadRef } from "@branchlab/core/local";
import { ROOT } from "./support.ts";

const HEX = (c: string) => c.repeat(64);
const START: StartTuple = ["checkout-meltdown", "1", HEX("a"), "east-checkout-promotion", "1.0.0", HEX("b"), "1.0.0", "1.0.0", "0", "ops", "standard", "standard", null, null];

function journal(n: number): { decisions: Map<string, DecisionRecord>; head: HeadRef } {
  const decisions = new Map<string, DecisionRecord>();
  let prefix = rootPrefix(START);
  for (let i = 1; i <= n; i += 1) {
    const args: Json = { ticks: 1 };
    const next = inputPrefix(prefix, i, i - 1, "wait", args);
    decisions.set(next, {
      format: 1, runId: "run-1", prefix: next, parentPrefix: prefix, index: i, issueTick: i - 1, verb: "wait", args, requestId: `r-${String(i)}`, branchId: "b-1",
      expectedHead: HEX("c"), head: HEX("d"), cursor: [i, 1], tick: i, cost: 1, events: 1,
    });
    prefix = next;
  }
  return { decisions, head: { digest: HEX("e"), prefix, index: n, cursor: [n, 1], tick: n } };
}

describe("chain verification", () => {
  it("walks P_n back to P0 and returns the rows in order", () => {
    const { decisions, head } = journal(5);
    const chain = chainTo(START, head, decisions);
    expect(chain.ok).toBe(true);
    if (chain.ok) expect(chain.rows.map((r) => r.index)).toEqual([1, 2, 3, 4, 5]);
  });

  it("names a missing, reindexed or altered decision and a chain from another start", () => {
    const { decisions, head } = journal(4);
    const d3 = [...decisions.values()].find((d) => d.index === 3);
    if (d3 === undefined) throw new Error("fixture");
    const missing = new Map(decisions);
    missing.delete(d3.prefix);
    expect(chainTo(START, head, missing)).toEqual({ ok: false, index: 3, reason: "decision 3 is missing from this device" });
    const altered = new Map(decisions);
    altered.set(d3.prefix, { ...d3, args: { ticks: 2 } });
    expect(chainTo(START, head, altered)).toMatchObject({ ok: false, index: 3, reason: "decision 3 does not match its digest" });
    const reindexed = new Map(decisions);
    reindexed.set(d3.prefix, { ...d3, index: 7 });
    expect(chainTo(START, head, reindexed)).toMatchObject({ ok: false, index: 3 });
    const other: StartTuple = [...START.slice(0, 8), "1", ...START.slice(9)] as unknown as StartTuple;
    expect(chainTo(other, head, decisions)).toMatchObject({ ok: false, index: null });
  });

  it("checkpoints fall at every 32nd accepted decision", () => {
    expect(CHECKPOINT_EVERY).toBe(32);
    expect(checkpointIndicesDue(0, 31)).toEqual([]);
    expect(checkpointIndicesDue(31, 32)).toEqual([32]);
    expect(checkpointIndicesDue(30, 100)).toEqual([32, 64, 96]);
    expect(checkpointIndicesDue(64, 64)).toEqual([]);
  });
});

describe("strict record decoders", () => {
  it("accepts a well-formed record and names the field of a damaged one", () => {
    const run = { format: 1, runId: "run-1", start: START, startId: "a-pool-early", mode: "standard", origin: "local", createdAt: 1, updatedAt: 2 };
    expect(decodeStored(runRecord, "runs", "run-1", run).ok).toBe(true);
    const bad = decodeStored(runRecord, "runs", "run-1", { ...run, mode: "ranked" });
    expect(bad).toMatchObject({ ok: false, problem: { store: "runs", key: "run-1" } });
    if (!bad.ok) expect(bad.problem.reason).toMatch(/runs\.mode/);
    expect(decodeStored(runRecord, "runs", "run-1", { ...run, extra: true }).ok).toBe(false);
    const branch = { format: 1, branchId: "b-1", runId: "run-1", name: "Original", parent: null, head: { digest: HEX("a"), prefix: HEX("b"), index: 0, cursor: [0, 0], tick: 0 }, prior: null, generation: 1, updatedAt: 3 };
    expect(decodeStored(branchRecord, "branches", "b-1", branch).ok).toBe(true);
    expect(decodeStored(branchRecord, "branches", "b-1", { ...branch, head: { ...branch.head, digest: "XYZ" } }).ok).toBe(false);
    const { decisions } = journal(1);
    const d = [...decisions.values()][0];
    expect(decodeStored(decisionRecord, "decisions", "d", d).ok).toBe(true);
    expect(decodeStored(decisionRecord, "decisions", "d", { ...d, index: 0 }).ok).toBe(false);
  });
});

describe("purity of the local codecs", () => {
  const AMBIENT = /\b(window|document|localStorage|sessionStorage|indexedDB|IDBFactory|fetch|XMLHttpRequest|setTimeout|setInterval|navigator|Date\.now|Math\.random|performance)\b/;
  const dir = join(ROOT, "packages", "branchlab-core", "src", "local");
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "indexeddb.ts" && f !== "index.ts")) {
    it(`${name} reads no DOM, storage, timer, clock or network`, () => {
      const code = readFileSync(join(dir, name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1").replace(/"(?:\\.|[^"\\\n])*"/g, '""').replace(/`(?:\\[\s\S]|[^`\\])*`/g, "``");
      expect(code.match(AMBIENT)?.[0] ?? null).toBeNull();
      expect(code).not.toMatch(/from "\.\.\/(ui|browser)\//);
    });
  }
});
