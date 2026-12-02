/**
 * `npm run test:first-use` (evidence half) · the human evidence schema (07 V4): every record in
 * evidence/release/ names one known observation, the commit and build it observed, a role and an
 * outcome; timed first-use trials keep every run and pass only with at least 2 of 3 per seat.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { validateEvidence } from "../../tools/qa/evidence.mjs";

const dir = join(import.meta.dirname, "..", "..", "evidence", "release");

describe("release evidence records", () => {
  test("every committed record satisfies the schema", () => {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json") && x !== "schema.json")) {
      const problems = validateEvidence(JSON.parse(readFileSync(join(dir, f), "utf8")), f);
      expect(problems, f).toEqual([]);
    }
  });

  test("the validator rejects incomplete, unbound and over-claimed first-use records", () => {
    const base = { observation: "first-use-ops", commit: "a".repeat(40), buildId: "abcdef123456", date: "2026-12-02", role: "Founder", outcome: "pass" };
    const runs = (results: string[]) => results.map((result, i) => ({ trial: `t${String(i + 1)}`, seat: "ops", result, seconds: 12 }));
    expect(validateEvidence({ ...base, runs: runs(["pass", "pass", "fail"]) }, "first-use-ops.json")).toEqual([]);
    expect(validateEvidence({ ...base, runs: runs(["pass", "fail", "fail"]) }, "first-use-ops.json")).toContain("first-use-ops.json: a pass needs at least 2 of 3 unassisted runs within 15 s");
    expect(validateEvidence({ ...base, runs: runs(["pass", "pass"]) }, "first-use-ops.json")).toContain("first-use-ops.json: a first-use trial records exactly three runs");
    expect(validateEvidence({ ...base, commit: "main", runs: runs(["pass", "pass", "pass"]) }, "first-use-ops.json")).toContain("first-use-ops.json: commit must be a 40-hex SHA");
    expect(validateEvidence({ ...base, observation: "vibes", runs: [] }, "x.json")).toContain("x.json: unknown observation vibes");
  });
});
