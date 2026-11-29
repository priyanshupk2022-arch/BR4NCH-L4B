/**
 * Display formatting for the view contract. Pure and locale-independent, so a value reads the
 * same in every browser and in exports. Ticks are 30 s of incident time, money is integer
 * cents, scores are basis points. `null` is Unknown and never renders as 0.
 */
import { formatBpPercent, formatHalfUp, formatTicks } from "../engine/arith.ts";

/** Real minus sign for decreases (06b §2 typography). */
export const MINUS = "\u2212";

/** Elapsed incident time as m:ss. */
export function clock(ticks: number): string {
  return formatTicks(ticks);
}

/** Group an integer's digits in threes with commas, e.g. 9999 → "9,999". */
export function count(value: number): string {
  if (!Number.isSafeInteger(value)) throw new RangeError(`count expects a safe integer, got ${String(value)}.`);
  const digits = String(Math.abs(value));
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) groups.unshift(digits.slice(Math.max(0, end - 3), end));
  return `${value < 0 ? MINUS : ""}${groups.join(",")}`;
}

/** Integer cents as dollars, e.g. 1234567 → "$12,345.67". */
export function money(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError(`money expects integer cents, got ${String(cents)}.`);
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs - whole * 100).padStart(2, "0");
  return `${cents < 0 ? MINUS : ""}$${count(whole)}.${frac}`;
}

/** Signed integer delta with a real minus, an explicit + and a literal 0. */
export function signed(value: number): string {
  if (value === 0) return "0";
  return value > 0 ? `+${count(value)}` : count(value);
}

/** Signed money delta. */
export function signedMoney(cents: number): string {
  if (cents === 0) return "$0.00";
  return cents > 0 ? `+${money(cents)}` : money(cents);
}

/** Signed elapsed-time delta in m:ss. */
export function signedClock(ticks: number): string {
  if (ticks === 0) return "0:00";
  return ticks > 0 ? `+${clock(ticks)}` : `${MINUS}${clock(-ticks)}`;
}

/** Basis points as a percentage with two decimals, e.g. 5800 → "58.00%". */
export function percent(bp: number): string {
  return formatBpPercent(bp);
}

/** Signed percentage-point delta from basis points, e.g. 800 → "+8.00 pp". */
export function signedPoints(bp: number): string {
  if (bp === 0) return "0.00 pp";
  const body = formatHalfUp(Math.abs(bp), 100, 2);
  return `${bp > 0 ? "+" : MINUS}${body} pp`;
}

/** Simulated time cost of an action, e.g. 1 tick → "+30s", 0 → "0s". */
export function costText(ticks: number): string {
  if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError(`costText expects whole non-negative ticks, got ${String(ticks)}.`);
  return ticks === 0 ? "0s" : `+${String(ticks * 30)}s`;
}

/** Visible text for an unknown value: a dash plus the word, never 0 (06a §6). */
export const UNKNOWN_TEXT = "— Unknown";
