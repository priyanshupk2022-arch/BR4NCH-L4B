/**
 * Mulberry32 edition 1 (04 §1). Words are unsigned 32-bit. The draw counter is separate.
 */
import { EngineFault } from "./fault.ts";

export interface RngState {
  readonly word: number;
  readonly draws: number;
}

export const GENERATOR_ID = "mulberry32-1";

/** Parse a canonical unsigned decimal seed in 0…4294967295 with no leading zeros. */
export function parseSeed(text: string): number {
  if (!/^(0|[1-9][0-9]{0,9})$/.test(text)) {
    throw new EngineFault("badInput", `seed "${text}" is not canonical unsigned decimal text`, { seed: text });
  }
  const value = Number(text);
  if (value > 0xffffffff) throw new EngineFault("outOfBounds", `seed ${text} exceeds 4294967295`, { seed: text });
  return value;
}

export function seedRng(seed: number): RngState {
  return { word: seed >>> 0, draws: 0 };
}

/** One Mulberry32 step: returns the output word and the next state. */
export function nextWord(state: RngState): { readonly value: number; readonly state: RngState } {
  const s = (state.word + 0x6d2b79f5) >>> 0;
  let z = Math.imul(s ^ (s >>> 15), s | 1) >>> 0;
  const v = (z + Math.imul(z ^ (z >>> 7), z | 61)) >>> 0;
  z = (z ^ v) >>> 0;
  const value = (z ^ (z >>> 14)) >>> 0;
  return { value, state: { word: s, draws: state.draws + 1 } };
}

/** Inclusive range draw l + floorDiv(word·(u−l+1), 2^32). Always consumes one draw. */
export function drawRange(state: RngState, lo: number, hi: number): { readonly value: number; readonly state: RngState } {
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || lo > hi) {
    throw new EngineFault("outOfBounds", `bad draw range [${String(lo)},${String(hi)}]`, { lo, hi });
  }
  const step = nextWord(state);
  const span = BigInt(hi) - BigInt(lo) + 1n;
  const offset = (BigInt(step.value) * span) >> 32n;
  return { value: Number(BigInt(lo) + offset), state: step.state };
}
