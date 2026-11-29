/**
 * V1 arithmetic and PRNG: literal 04 §1 vectors plus an independent BigInt Mulberry32 oracle.
 */
import { describe, expect, it } from "vitest";
import { bp, ceilDiv, drawRange, floorDiv, formatBpPercent, formatHalfUp, formatTicks, mulFloorDiv, nextWord, parseSeed, sat, seedRng } from "@branchlab/core/engine";
import { compileFixture, headState, play, wait } from "../support/fixtures.ts";
import { forAll } from "../support/pbt.ts";

const M = 0xffffffffn;
/** Independent oracle: Mulberry32 over BigInt words, no Math.imul. */
function oracleNext(s: bigint): [bigint, bigint] {
  const st = (s + 0x6d2b79f5n) & M;
  let z = ((st ^ (st >> 15n)) * (st | 1n)) & M;
  const v = (z + (((z ^ (z >> 7n)) * (z | 61n)) & M)) & M;
  z = (z ^ v) & M;
  return [(z ^ (z >> 14n)) & M, st];
}

describe("Mulberry32 edition 1", () => {
  it("seed 0 yields 1144304738, 1416247, 958946056, 627933444", () => {
    let s = seedRng(0);
    const words: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const n = nextWord(s);
      words.push(n.value);
      s = n.state;
    }
    expect(words).toEqual([1144304738, 1416247, 958946056, 627933444]);
    expect(s.draws).toBe(4);
  });

  it("matches the BigInt oracle for generated seeds including 0 and 4294967295", () => {
    const check = (seed: number): void => {
      let s = seedRng(seed);
      let o = BigInt(seed);
      for (let i = 0; i < 8; i += 1) {
        const n = nextWord(s);
        const [value, next] = oracleNext(o);
        expect(n.value).toBe(Number(value));
        s = n.state;
        o = next;
      }
    };
    check(0);
    check(4294967295);
    forAll((g) => g.next(), check, { runs: 200 });
  });

  it("maps an inclusive range with an exact product and spends one draw even for a singleton", () => {
    const single = drawRange(seedRng(0), 4000, 4000);
    expect(single.value).toBe(4000);
    expect(single.state.draws).toBe(1);
    forAll((g) => ({ seed: g.next(), lo: g.int(-1000, 1000), span: g.int(0, 100000) }), ({ seed, lo, span }) => {
      const d = drawRange(seedRng(seed), lo, lo + span);
      const [word] = oracleNext(BigInt(seed));
      expect(d.value).toBe(Number(BigInt(lo) + ((word * BigInt(span + 1)) >> 32n)));
      expect(d.state.draws).toBe(1);
    });
  });

  it("accepts only canonical unsigned decimal seeds", () => {
    expect(parseSeed("0")).toBe(0);
    expect(parseSeed("4294967295")).toBe(4294967295);
    for (const bad of ["01", "-1", "4294967296", "1.0", "", " 1", "1e3"]) expect(() => parseSeed(bad), bad).toThrow();
  });

  it("pre-draws mutation slots at init; probes, waits and forks consume zero further draws", () => {
    const c = compileFixture("pool-limited-ops");
    const s = headState(play(c, [["probe-region", {}], ["probe-pool", {}], ["compare-revision", {}], wait(6)]));
    const after = nextWord(seedRng(0)).state;
    expect(s.rngDraws).toBe(1);
    expect(s.rngWord).toBe(after.word);
    expect(s.mutations).toEqual([["a-culprit", 4000]]);
  });
});

describe("exact integer arithmetic", () => {
  it("floors toward negative infinity and ceils by negation", () => {
    expect([floorDiv(7, 2), floorDiv(-7, 2), floorDiv(-8, 2), floorDiv(0, 5)]).toEqual([3, -4, -4, 0]);
    expect([ceilDiv(7, 2), ceilDiv(-7, 2), ceilDiv(8, 2)]).toEqual([4, -3, 4]);
    expect(() => floorDiv(1, 0)).toThrow(/zeroDivisor/);
    expect(() => floorDiv(1, -2)).toThrow(/zeroDivisor/);
  });

  it("the exact Number fast path agrees with a BigInt floor oracle on generated operands (property)", () => {
    const oracle = (a: bigint, b: bigint): bigint => {
      const q = a / b;
      return a % b !== 0n && a < 0n ? q - 1n : q;
    };
    const magnitudes = [10, 10000, 2 ** 26, 2 ** 40, 2 ** 52, 2 ** 53 - 1];
    forAll((g) => {
      const m = g.pick(magnitudes);
      const a = (g.bool() ? -1 : 1) * Math.floor((g.next() / 2 ** 32) * m);
      const b = Math.max(1, Math.floor((g.next() / 2 ** 32) * g.pick(magnitudes)));
      const x = (g.bool() ? -1 : 1) * g.int(0, 2 ** 26);
      return { a, b, x };
    }, ({ a, b, x }) => {
      expect(floorDiv(a, b)).toBe(Number(oracle(BigInt(a), BigInt(b))));
      expect(ceilDiv(a, b)).toBe(Number(-oracle(-BigInt(a), BigInt(b))));
      const product = BigInt(x) * BigInt(a % 2 ** 26);
      expect(mulFloorDiv(x, a % 2 ** 26, b)).toBe(Number(oracle(product, BigInt(b))));
    }, { runs: 2000 });
    expect(floorDiv(-(2 ** 52), 3)).toBe(Number(oracle(-(2n ** 52n), 3n)));
    expect(mulFloorDiv(2 ** 30, 2 ** 30, 2 ** 20 + 7)).toBe(Number(oracle(2n ** 60n, 2n ** 20n + 7n)));
    expect(() => mulFloorDiv(2 ** 30, 2 ** 30, 7)).toThrow(/unsafeInteger/);
  });

  it("ramps with signed floors: x + floorDiv((v−x)·j, n)", () => {
    expect([1, 2, 3].map((j) => 4000 + mulFloorDiv(1000 - 4000, j, 3))).toEqual([3000, 2000, 1000]);
    expect([1, 2, 3].map((j) => 10 + mulFloorDiv(-7, j, 3))).toEqual([7, 5, 3]);
    expect([1, 2, 3].map((j) => 3 + mulFloorDiv(7, j, 3))).toEqual([5, 7, 10]);
  });

  it("bp and sat cap at 10000 and give typed null on a zero denominator", () => {
    expect(bp(0, 0)).toBeNull();
    expect(bp(0, 90)).toBe(0);
    expect(bp(103, 180)).toBe(5722);
    expect(bp(200, 100)).toBe(10000);
    expect(sat(6, 8)).toBe(7500);
    expect(() => sat(1, 0)).toThrow(/zeroDivisor/);
  });

  it("compares thresholds exactly: 2% and 80% exactly fail, just below passes", () => {
    const below = (n: number, d: number, limit: number): boolean => BigInt(10000) * BigInt(n) < BigInt(limit) * BigInt(d);
    expect(below(2, 100, 200)).toBe(false);
    expect(below(1999, 100000, 200)).toBe(true);
    expect(below(288, 360, 8000)).toBe(false);
    expect(below(287, 360, 8000)).toBe(true);
  });

  it("rounds displayed fractions half up on the absolute value and restores the sign", () => {
    expect(formatHalfUp(1, 8, 2)).toBe("0.13");
    expect(formatHalfUp(-1, 8, 2)).toBe("-0.13");
    expect(formatHalfUp(5, 2, 0)).toBe("3");
    expect(formatHalfUp(-5, 2, 0)).toBe("-3");
    expect(formatHalfUp(-1, 1000, 2)).toBe("0.00");
    expect(formatBpPercent(5800)).toBe("58.00%");
    expect([formatTicks(6), formatTicks(8), formatTicks(5)]).toEqual(["3:00", "4:00", "2:30"]);
  });
});
