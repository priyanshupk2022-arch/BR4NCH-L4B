/**
 * Deterministic work meters (04 §10 Resource accounting). Exhaustion is a typed
 * fault that the gate maps to `inconclusive`. Wall-clock guards live outside.
 */
import { EngineFault } from "./fault.ts";

export interface BudgetLimits {
  readonly eventsPerWitness: number;
  readonly fuelPerWitness: number;
  readonly eventsPerFile: number;
  readonly fuelPerFile: number;
  readonly maxInputs: number;
  readonly reservedInputs: number;
  readonly maxQueued: number;
  readonly maxOpenCommitments: number;
  readonly batchUnits: number;
}

export const DEFAULT_LIMITS: BudgetLimits = {
  eventsPerWitness: 10_000,
  fuelPerWitness: 2_000_000,
  eventsPerFile: 200_000,
  fuelPerFile: 20_000_000,
  maxInputs: 4_096,
  reservedInputs: 2,
  maxQueued: 512,
  maxOpenCommitments: 256,
  batchUnits: 64,
};

/** Mutable counters shared by one witness replay and its enclosing file. */
export class Meter {
  readonly limits: BudgetLimits;
  events = 0;
  fuel = 0;
  fileEvents: number;
  fileFuel: number;
  constructor(limits: BudgetLimits = DEFAULT_LIMITS, file?: { events: number; fuel: number }) {
    this.limits = limits;
    this.fileEvents = file?.events ?? 0;
    this.fileFuel = file?.fuel ?? 0;
  }
  /** Charge events before performing the operation they count. */
  event(n = 1): void {
    if (this.events + n > this.limits.eventsPerWitness) {
      throw new EngineFault("eventBudget", `witness event budget ${String(this.limits.eventsPerWitness)} exhausted`, { used: this.events, limit: this.limits.eventsPerWitness });
    }
    if (this.fileEvents + n > this.limits.eventsPerFile) {
      throw new EngineFault("eventBudget", `file event budget ${String(this.limits.eventsPerFile)} exhausted`, { used: this.fileEvents, limit: this.limits.eventsPerFile });
    }
    this.events += n;
    this.fileEvents += n;
  }
  /** Charge primitive work units (expression nodes, FIFO segments, bitset words, hash blocks). */
  burn(n: number): void {
    if (this.fuel + n > this.limits.fuelPerWitness) {
      throw new EngineFault("fuelBudget", `witness fuel ${String(this.limits.fuelPerWitness)} exhausted`, { used: this.fuel, limit: this.limits.fuelPerWitness });
    }
    if (this.fileFuel + n > this.limits.fuelPerFile) {
      throw new EngineFault("fuelBudget", `file fuel ${String(this.limits.fuelPerFile)} exhausted`, { used: this.fileFuel, limit: this.limits.fuelPerFile });
    }
    this.fuel += n;
    this.fileFuel += n;
  }
  /** Start a fresh witness while keeping file totals. */
  nextWitness(): Meter {
    return new Meter(this.limits, { events: this.fileEvents, fuel: this.fileFuel });
  }
}

/** A meter with only the per-replay structural limits, used for ordinary play. */
export function playMeter(): Meter {
  return new Meter({ ...DEFAULT_LIMITS, eventsPerWitness: Number.MAX_SAFE_INTEGER, fuelPerWitness: Number.MAX_SAFE_INTEGER, eventsPerFile: Number.MAX_SAFE_INTEGER, fuelPerFile: Number.MAX_SAFE_INTEGER });
}
