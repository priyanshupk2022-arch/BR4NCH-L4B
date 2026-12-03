/**
 * One admission gate for every source (04 §10, DEC-06 A): parse → compile → prove each
 * declared start. Only a pass on every start admits the file; fail or inconclusive
 * blocks it from both seats with a typed reason. No substitute seed is ever tried.
 */
import type { BudgetLimits } from "../engine/budget.ts";
import { DEFAULT_LIMITS, Meter } from "../engine/budget.ts";
import type { CompiledScenario } from "../engine/model.ts";
import type { GateStage, SolvabilityVerdict } from "../engine/validateSolvability.ts";
import { validateSolvability } from "../engine/validateSolvability.ts";
import { compileScenario } from "./compile.ts";
import { parseFailure, parseScenarioBytes } from "./parse.ts";

export type Admission =
  | { readonly status: "admitted"; readonly compiled: CompiledScenario; readonly contentHash: string; readonly verdicts: readonly SolvabilityVerdict[] }
  | { readonly status: "rejected"; readonly stage: "bytes" | "schema" | "compile" | "solvability"; readonly path: string; readonly reason: string; readonly contentHash: string | null; readonly verdicts: readonly SolvabilityVerdict[] }
  | { readonly status: "inconclusive"; readonly path: string; readonly reason: string; readonly contentHash: string; readonly verdicts: readonly SolvabilityVerdict[] };

/** Parse and compile only (static stage 1). Throws nothing: failures are typed data. */
export function compileBytes(bytes: Uint8Array): { readonly ok: true; readonly compiled: CompiledScenario } | { readonly ok: false; readonly stage: "bytes" | "schema" | "compile"; readonly path: string; readonly reason: string; readonly contentHash: string | null } {
  let parsed;
  try {
    parsed = parseScenarioBytes(bytes);
  } catch (error) {
    const f = parseFailure(error);
    return { ok: false, stage: f.stage, path: f.path, reason: f.reason, contentHash: null };
  }
  try {
    return { ok: true, compiled: compileScenario(parsed.doc, parsed.contentHash) };
  } catch (error) {
    const f = parseFailure(error);
    return { ok: false, stage: "compile", path: f.path, reason: f.reason, contentHash: parsed.contentHash };
  }
}

export interface AdmissionStep {
  readonly startId: string;
  readonly index: number;
  readonly total: number;
}

/**
 * The admission gate as a sequence of per-start steps, so an interactive host can yield between
 * starts (03 §4 cooperative batching). Same stages, budgets and verdicts as `admitScenario`.
 */
export function* admissionSteps(bytes: Uint8Array, limits: BudgetLimits = DEFAULT_LIMITS, onStage?: (startId: string, stage: GateStage) => void): Generator<AdmissionStep, Admission, void> {
  const compiled = compileBytes(bytes);
  if (!compiled.ok) return { status: "rejected", stage: compiled.stage, path: compiled.path, reason: compiled.reason, contentHash: compiled.contentHash, verdicts: [] };
  const c = compiled.compiled;
  const file = new Meter(limits);
  const verdicts: SolvabilityVerdict[] = [];
  const starts = c.doc.variation.starts;
  for (let k = 0; k < starts.length; k += 1) {
    const start = starts[k];
    if (start === undefined) break;
    yield { startId: start.id, index: k, total: starts.length };
    const verdict = validateSolvability(c, start.id, limits, file, onStage === undefined ? undefined : (stage) => onStage(start.id, stage));
    verdicts.push(verdict);
    if (verdict.status === "fail") {
      return { status: "rejected", stage: "solvability", path: `${start.id}:${verdict.path}`, reason: verdict.condition, contentHash: c.contentHash, verdicts };
    }
    if (verdict.status === "inconclusive") {
      return { status: "inconclusive", path: `${start.id}:${verdict.path}`, reason: verdict.reason, contentHash: c.contentHash, verdicts };
    }
    file.fileEvents = verdict.usage.events;
    file.fileFuel = verdict.usage.fuel;
  }
  return { status: "admitted", compiled: c, contentHash: c.contentHash, verdicts };
}

export function admitScenario(bytes: Uint8Array, limits: BudgetLimits = DEFAULT_LIMITS): Admission {
  const steps = admissionSteps(bytes, limits);
  let step = steps.next();
  while (step.done !== true) step = steps.next();
  return step.value;
}
