/**
 * Maker admission worker (03 §7 "Checking playability", 06a S7). Runs the one admission gate used
 * by build, import and replay on an untrusted candidate and reports the four local rows from the
 * gate's own stage callbacks: a row turns current only when the gate enters that work and passes
 * only when the gate has finished it for every declared start. No network, no storage.
 *
 *   row 1 · read the bounded strict scenario: format, vocabulary, references, authority
 *   row 2 · reproduce the no-action incident to the horizon
 *   row 3 · reproduce two materially different passing routes with timely evidence and ablation
 *   row 4 · verify the wrong turn and its repair, the negative controls and repeat replay
 */
import { admissionSteps } from "../../content/admit.ts";
import type { Admission } from "../../content/admit.ts";
import { parseScenarioBytes, parseFailure } from "../../content/parse.ts";
import type { GateStage } from "../../engine/validateSolvability.ts";

export type MakerRow = 1 | 2 | 3 | 4;

export type AdmissionResult =
  | { readonly status: "admitted"; readonly contentHash: string; readonly scenarioId: string; readonly scenarioVersion: string; readonly seat: "ops" | "talk"; readonly seeds: readonly string[] }
  | { readonly status: "rejected"; readonly row: MakerRow; readonly path: string; readonly reason: string }
  | { readonly status: "inconclusive"; readonly row: MakerRow; readonly path: string; readonly reason: string };

export type AdmissionMessage =
  | { readonly id: number; readonly kind: "row"; readonly row: MakerRow; readonly start: number; readonly starts: number }
  | { readonly id: number; readonly kind: "done"; readonly result: AdmissionResult };

export interface AdmissionRequest {
  readonly id: number;
  readonly bytes: Uint8Array;
}

function rowOf(stage: GateStage): MakerRow {
  return stage === 2 ? 2 : stage === 3 || stage === 4 ? 3 : 4;
}

function finish(id: number, a: Admission, row: MakerRow): AdmissionMessage {
  if (a.status === "admitted") {
    const doc = a.compiled.doc;
    return { id, kind: "done", result: { status: "admitted", contentHash: a.contentHash, scenarioId: doc.scenarioId, scenarioVersion: doc.scenarioVersion, seat: doc.seat, seeds: doc.variation.starts.map((s) => s.seed) } };
  }
  if (a.status === "inconclusive") return { id, kind: "done", result: { status: "inconclusive", row, path: a.path, reason: a.reason } };
  return { id, kind: "done", result: { status: "rejected", row: a.stage === "solvability" ? row : 1, path: a.path, reason: a.reason } };
}

/**
 * Run the gate and post each row as the gate enters its work. `between` runs after each declared
 * start; the in-page fallback awaits a host yield there (cooperative batching).
 */
export async function admitWithRows(id: number, bytes: Uint8Array, post: (m: AdmissionMessage) => void, between: () => Promise<void> | void = () => undefined): Promise<AdmissionMessage> {
  post({ id, kind: "row", row: 1, start: 0, starts: 0 });
  let row: MakerRow = 1;
  let start = 0;
  let starts = 0;
  const steps = admissionSteps(bytes, undefined, (_startId, stage) => {
    row = rowOf(stage);
    post({ id, kind: "row", row, start, starts });
  });
  let step = steps.next();
  while (step.done !== true) {
    starts = step.value.total;
    start = step.value.index + 1;
    await between();
    step = steps.next();
  }
  return finish(id, step.value, row);
}

/** Validate that bytes parse at all, for a quick message before the worker starts. */
export function quickParse(bytes: Uint8Array): string | null {
  try {
    parseScenarioBytes(bytes);
    return null;
  } catch (error) {
    const f = parseFailure(error);
    return `${f.path}: ${f.reason}`;
  }
}

interface Scope {
  onmessage: ((event: { data: AdmissionRequest }) => void) | null;
  postMessage(message: AdmissionMessage): void;
}

export function installAdmissionWorker(scope: Scope): void {
  scope.onmessage = (event) => {
    void admitWithRows(event.data.id, event.data.bytes, (m) => scope.postMessage(m)).then((done) => scope.postMessage(done));
  };
}
