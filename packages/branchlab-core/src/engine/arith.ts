/**
 * Exact integer arithmetic (04 §1). Products and ratios use transient BigInt.
 * Persisted values are safe integers. Violations raise a typed EngineFault.
 */
import { EngineFault } from "./fault.ts";

export const MAX_SAFE = Number.MAX_SAFE_INTEGER;

export function assertSafe(value: number | bigint, what: string): number {
  const n = typeof value === "bigint" ? Number(value) : value;
  if (typeof value === "bigint" && (value > BigInt(MAX_SAFE) || value < -BigInt(MAX_SAFE))) {
    throw new EngineFault("unsafeInteger", `${what} = ${value.toString()} exceeds ±(2^53−1)`, { what });
  }
  if (!Number.isSafeInteger(n)) throw new EngineFault("unsafeInteger", `${what} is not a safe integer`, { what });
  return n === 0 ? 0 : n;
}

export function floorDivBig(a: bigint, b: bigint): bigint {
  if (b <= 0n) throw new EngineFault("zeroDivisor", "floorDiv requires a positive divisor", { divisor: b.toString() });
  const q = a / b;
  return a % b !== 0n && a < 0n ? q - 1n : q;
}

/** floorDiv(a,b) rounds toward negative infinity for positive b. */
export function floorDiv(a: number, b: number): number {
  return assertSafe(floorDivBig(BigInt(a), BigInt(b)), "floorDiv");
}

export function ceilDiv(a: number, b: number): number {
  return assertSafe(-floorDivBig(-BigInt(a), BigInt(b)), "ceilDiv");
}

/** floor(a·b / c) with an exact product. */
export function mulFloorDiv(a: number, b: number, c: number): number {
  return assertSafe(floorDivBig(BigInt(a) * BigInt(b), BigInt(c)), "mulFloorDiv");
}

/** bp(x,y) = min(10000, floorDiv(10000·x, y)); zero denominator gives null (noSample). */
export function bp(x: number, y: number): number | null {
  if (y === 0) return null;
  if (x < 0 || y < 0) throw new EngineFault("badUnit", "bp requires nonnegative counts", { x, y });
  return Math.min(10000, mulFloorDiv(10000, x, y));
}

/** sat(n,d) = min(10000, floorDiv(10000·n, d)) for nonnegative n and d > 0. */
export function sat(n: number, d: number): number {
  if (d <= 0) throw new EngineFault("zeroDivisor", "sat requires a positive denominator", { n, d });
  if (n < 0) throw new EngineFault("badUnit", "sat requires a nonnegative numerator", { n, d });
  return Math.min(10000, mulFloorDiv(10000, n, d));
}

export function clip(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Exact strict comparison n1/d1 < n2/d2 for positive denominators. */
export function fractionLess(n1: number, d1: number, n2: number, d2: number): boolean {
  if (d1 <= 0 || d2 <= 0) throw new EngineFault("zeroDivisor", "fraction comparison needs positive denominators", { d1, d2 });
  return BigInt(n1) * BigInt(d2) < BigInt(n2) * BigInt(d1);
}

/** 10000·num < limitBp·den, the strict threshold test used by verification windows. */
export function belowBp(num: number, den: number, limitBp: number): boolean {
  return BigInt(10000) * BigInt(num) < BigInt(limitBp) * BigInt(den);
}

export function addSafe(a: number, b: number, what: string): number {
  return assertSafe(BigInt(a) + BigInt(b), what);
}

/**
 * Display a signed fraction num/den rounded half up on the absolute value at
 * `places` decimals, then restore the sign (04 §1 Display). Pure string output.
 */
export function formatHalfUp(num: number, den: number, places: number): string {
  if (den <= 0) throw new EngineFault("zeroDivisor", "display denominator must be positive", { den });
  const negative = num < 0;
  const scale = 10n ** BigInt(places);
  const absNum = BigInt(Math.abs(num));
  const scaled = (absNum * scale * 2n + BigInt(den)) / (2n * BigInt(den));
  const whole = scaled / scale;
  const frac = scaled % scale;
  const body = places > 0 ? `${whole.toString()}.${frac.toString().padStart(places, "0")}` : whole.toString();
  return negative && scaled !== 0n ? `-${body}` : body;
}

/** bp score as percent with two decimals, e.g. 5800 -> "58.00%". */
export function formatBpPercent(value: number): string {
  return `${formatHalfUp(value, 100, 2)}%`;
}

/** Ticks as m:ss using quotient and remainder of 30,000 ms ticks. */
export function formatTicks(ticks: number, tickMs = 30000): string {
  const totalSeconds = floorDiv(ticks * tickMs, 1000);
  const minutes = floorDiv(totalSeconds, 60);
  const seconds = totalSeconds - minutes * 60;
  return `${String(minutes)}:${String(seconds).padStart(2, "0")}`;
}
