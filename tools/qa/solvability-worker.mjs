/**
 * Candidate job for tools/qa/solvability.mjs. Runs the pure parse → compile → admit gate on
 * bytes handed over by the parent. File I/O and wall-clock limits stay in the parent.
 */
import { parentPort, workerData } from "node:worker_threads";
import { admitScenario } from "../../packages/branchlab-core/src/content/index.ts";

const admission = admitScenario(new Uint8Array(workerData.bytes));
const summary = {
  status: admission.status,
  contentHash: admission.contentHash,
  path: admission.status === "admitted" ? null : admission.path,
  reason: admission.status === "admitted" ? null : admission.reason,
  starts: admission.verdicts.map((v) => (v.status === "pass"
    ? { status: v.status, start: v.start[8], seat: v.start[9], usage: v.usage, ablations: v.ablations.map((a) => `${a.policy}:${a.lost ? "lost" : "kept"}`), worsening: v.trap.worsening }
    : { status: v.status, start: v.start, seat: v.seat, path: v.path })),
};
parentPort.postMessage(summary);
