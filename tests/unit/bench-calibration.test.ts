/** V2 calibration: rate = clamp(4 × reference / measured, 2, 8), never below the 2× floor. */
import { describe, expect, test } from "vitest";
import { calibratedRate } from "../../tools/qa/fork-bench-production.mjs";

describe("calibratedRate", () => {
  test("the reference host keeps 4×; slower and faster runners scale inversely", () => {
    expect(calibratedRate(7.7, 7.7).rate).toBe(4);
    expect(calibratedRate(11.55, 7.7).rate).toBeCloseTo(2.67, 2);
    expect(calibratedRate(5.5, 7.7).rate).toBeCloseTo(5.6, 2);
  });
  test("bounded at 2× and 8×, and a bad measurement fails instead of guessing", () => {
    expect(calibratedRate(100, 7.7)).toMatchObject({ rate: 2 });
    expect(calibratedRate(1, 7.7)).toMatchObject({ rate: 8 });
    expect(() => calibratedRate(0, 7.7)).toThrow(/calibration failed/);
    expect(() => calibratedRate(Number.NaN, 7.7)).toThrow(/calibration failed/);
  });
});
