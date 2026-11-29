/**
 * Typed engine failures. A fault aborts the transition; callers keep the
 * previous immutable state, which gives atomic rollback.
 */
export type FaultCode =
  | "unsafeInteger"
  | "zeroDivisor"
  | "badUnit"
  | "outOfBounds"
  | "invalidIndex"
  | "unknownId"
  | "badInput"
  | "unauthorized"
  | "missingEvidence"
  | "guardFailed"
  | "busy"
  | "noTime"
  | "terminal"
  | "illegalCitation"
  | "inputLimit"
  | "queueLimit"
  | "commitmentLimit"
  | "eventBudget"
  | "fuelBudget"
  | "truthMismatch"
  | "invariant"
  | "badCursor";

export interface FaultData {
  readonly code: FaultCode;
  readonly message: string;
  readonly details: Readonly<Record<string, string | number | boolean | null>>;
}

export class EngineFault extends Error {
  readonly code: FaultCode;
  readonly details: Readonly<Record<string, string | number | boolean | null>>;
  constructor(code: FaultCode, message: string, details: Readonly<Record<string, string | number | boolean | null>> = {}) {
    super(`${code}: ${message}`);
    this.name = "EngineFault";
    this.code = code;
    this.details = details;
  }
  toData(): FaultData {
    return { code: this.code, message: this.message, details: this.details };
  }
}

export function isBudgetFault(error: unknown): boolean {
  return error instanceof EngineFault && (error.code === "eventBudget" || error.code === "fuelBudget" || error.code === "queueLimit" || error.code === "commitmentLimit" || error.code === "inputLimit");
}
