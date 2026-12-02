/** Pure verifier rules (03 §5): UTC day window, midnight, cohort identity and the official start. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { communityLines } from "../../packages/branchlab-core/src/adapters/benchmark.ts";
import type { Aggregate } from "../../packages/branchlab-core/src/adapters/benchmark.ts";
import { adapterConfig, ConfigError } from "../../packages/branchlab-core/src/adapters/config.ts";
import { AttemptError, cohortId, cohortTuple, decodeAttempt, encodeAttempt, isUtcDate, officialStart, previousUtcDate, verifierEdition, verifyAttempt } from "../../packages/branchlab-core/src/cloud/index.ts";
import { compileBytes } from "../../packages/branchlab-core/src/content/index.ts";
import { attempt } from "../cloud/fixtures.ts";

const root = join(import.meta.dirname, "..", "..");
function ed(reviewed = true) {
  const files = ["checkout-meltdown", "customer-stakeholder-crisis"].map((n) => new Uint8Array(readFileSync(join(root, "scenarios", `${n}.scenario.json`))));
  const hashes = files.map((b) => {
    const r = compileBytes(b);
    if (!r.ok) throw new Error(r.reason);
    return r.compiled.contentHash;
  });
  return verifierEdition(files, { format: "branchlab-verifier-edition", version: 1, files: [], contentHashes: hashes, reviewed, label: "test" });
}

describe("UTC dates", () => {
  test("strict calendar days and the previous day across month, year and leap boundaries", () => {
    expect(isUtcDate("2024-02-29")).toBe(true);
    expect(isUtcDate("2023-02-29")).toBe(false);
    expect(isUtcDate("2026-13-01")).toBe(false);
    expect(isUtcDate("2026-1-01")).toBe(false);
    expect(previousUtcDate("2026-03-01")).toBe("2026-02-28");
    expect(previousUtcDate("2024-03-01")).toBe("2024-02-29");
    expect(previousUtcDate("2027-01-01")).toBe("2026-12-31");
  });
});

describe("verifyAttempt", () => {
  const edition = ed();
  test("the same start worldwide for a UTC day; both seats share the seed", () => {
    const day = "2026-12-02";
    const ops = officialStart(edition, "ops", day);
    const talk = officialStart(edition, "talk", day);
    expect(ops[8]).toBe(talk[8]);
    expect(ops[12]).toBe(day);
    expect(ops[13]).toBe(edition.editionDigest);
  });

  test("a midnight completion is accepted on the next UTC day, not two days later", () => {
    const e = attempt(edition, { seat: "ops", trace: "policyA", day: "2026-12-01" });
    expect(verifyAttempt(edition, e, "2026-12-02").metrics.outcome).toBe("restored");
    expect(() => verifyAttempt(edition, e, "2026-12-03")).toThrow(AttemptError);
  });

  test("an unreviewed edition has no official cohort", () => {
    const e = attempt(ed(false), { seat: "ops", trace: "policyA", day: "2026-12-02" });
    expect(() => verifyAttempt(ed(false), e, "2026-12-02")).toThrow(/no reviewed official Daily/);
  });

  test("canonical encoding round-trips and rejects unknown fields and decimals", () => {
    const e = attempt(edition, { seat: "talk", trace: "policyB", day: "2026-12-02" });
    expect(decodeAttempt(encodeAttempt(e))).toEqual(JSON.parse(new TextDecoder().decode(encodeAttempt(e))));
    const bad = new TextEncoder().encode(new TextDecoder().decode(encodeAttempt(e)).replace('"format"', '"extra":1,"format"'));
    expect(() => decodeAttempt(bad)).toThrow(/unknown|extra/i);
    expect(() => decodeAttempt(new TextEncoder().encode('{"a":1.5}'))).toThrow(AttemptError);
  });

  test("every cohort field changes the cohort ID", () => {
    const t = cohortTuple(attempt(edition, { seat: "ops", trace: "policyA", day: "2026-12-02" }).start);
    const ids = new Set([cohortId(t), ...t.map((_, i) => cohortId(t.map((x, j) => (j === i ? `${x}!` : x)) as unknown as typeof t))]);
    expect(ids.size).toBe(t.length + 1);
  });
});

describe("community copy", () => {
  const base: Aggregate = { count: 29, sufficient: false, metric: "ttr", unresolved: 1, attempts: 30, window: "2026-12-02", seat: "ops", median: null, companions: null, own: null };
  test("29 shows the count and no percentile", () => {
    const l = communityLines(base, "ops");
    expect(l.heading).toBe("Community comparison needs 30 verified attempts · 29 available");
    expect(l.lines.join(" ")).not.toMatch(/%/);
  });
  test("30 shows median, denominator, companions and the own percentile, ties included", () => {
    const l = communityLines({ ...base, count: 30, sufficient: true, median: 180_000, companions: { failedOrders: 10.5, featureLossMs: 75_000 }, own: { value: 240_000, atLeast: 15 } }, "ops");
    expect(l.lines[0]).toContain("Median time to restore 3:00 over 30 verified attempts");
    expect(l.lines[1]).toBe("Same attempts · median 10.5 failed orders · median feature loss 1:15");
    expect(l.lines[2]).toBe("Your verified time to restore 4:00 · as fast as or faster than 50% of verified attempts");
  });
});

describe("adapter configuration", () => {
  test("empty configuration disables every hosted adapter", () => {
    expect(adapterConfig({})).toEqual({ share: null, benchmark: null, verify: null });
    expect(adapterConfig({ shareUrl: " ", benchmarkUrl: "" })).toEqual({ share: null, benchmark: null, verify: null });
  });
  test("each adapter is enabled independently and only over HTTPS", () => {
    const c = adapterConfig({ shareUrl: "https://x.supabase.co/functions/v1/share" });
    expect(c.share?.url).toBe("https://x.supabase.co/functions/v1/share");
    expect(c.benchmark).toBeNull();
    expect(() => adapterConfig({ verifyUrl: "http://example.com/verify" })).toThrow(ConfigError);
    expect(() => adapterConfig({ shareUrl: "https://x/share?key=1" })).toThrow(ConfigError);
  });
});
