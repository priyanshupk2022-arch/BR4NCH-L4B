/**
 * Drift detection against the released edition-1 golden digests (fixtures/engine/golden.json).
 * These goldens are read-only: a mismatch means the engine changed behaviour, never that the
 * golden should be regenerated to pass.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RULES_DIGEST, makeStart, rootPrefix, validateSolvability } from "@branchlab/core/engine";
import { handleRequest } from "../../packages/branchlab-core/src/browser/workers/engine.ts";
import { FIXTURES, compileFixture, fixtureBytes } from "../support/fixtures.ts";

interface Golden {
  readonly rulesDigest: string;
  readonly fixtures: Readonly<Record<string, { contentHash: string; commonHash: string; pairHash: string; p0: string; replay: Readonly<Record<string, string>> }>>;
}
const golden = JSON.parse(readFileSync(join(FIXTURES, "golden.json"), "utf8")) as Golden;

describe("edition-1 golden digests", () => {
  it("pins the rules artifact digest", () => {
    expect(RULES_DIGEST).toBe(golden.rulesDigest);
  });

  for (const name of Object.keys(golden.fixtures)) {
    it(`${name}: content, common and pair hashes, P0 and every witness replay digest`, () => {
      const want = golden.fixtures[name];
      if (want === undefined) throw new Error("missing golden");
      const c = compileFixture(name);
      expect(c.contentHash).toBe(want.contentHash);
      expect(c.commonHash).toBe(want.commonHash);
      expect(c.pairHash).toBe(want.pairHash);
      expect(rootPrefix(makeStart(c))).toBe(want.p0);
      const v = validateSolvability(c, "a-pool-early");
      if (v.status !== "pass") throw new Error(`gate did not pass: ${JSON.stringify(v)}`);
      expect(Object.fromEntries(v.repeat.map((r) => [r.name, r.digest]))).toEqual(want.replay);
    });

    it(`${name}: the worker handler (browser adapter) reproduces the same replay digests in Node`, () => {
      const want = golden.fixtures[name];
      for (const trace of ["policyA", "policyB", "trap", "repair", "stale", "falseClose"]) {
        const r = handleRequest({ id: 1, op: "replay", bytes: fixtureBytes(name), trace });
        if (!r.ok) throw new Error(r.error);
        expect((r.result as { replay: string }).replay, trace).toBe(want?.replay[trace]);
      }
    });
  }
});
