/**
 * Thin M2 engine worker adapter. It owns the only host boundary in the browser: message
 * transport and a wall-clock watchdog reading. The engine and content gate stay pure.
 * Protocol (request → response, matched by `id`):
 *   { op: "admit", bytes }                     → { verdict: status, path, reason, contentHash }
 *   { op: "replay", bytes, trace }             → { prefixes, boundaryDigests, replay, grade }
 *   { op: "session", bytes, steps }            → { receipts, heads }
 */
import { admitScenario, compileBytes } from "../../content/admit.ts";
import type { Trace } from "../../contracts/scenario.ts";
import type { Json } from "../../contracts/canonical.ts";
import { gradeDigest, replayDigest } from "../../contracts/replay.ts";
import { openSession, submitCommand } from "../../engine/applyAction.ts";
import { evaluateRun, gradeJson } from "../../engine/evaluateRun.ts";
import { makeStart } from "../../engine/initRun.ts";
import { digestOf, replayRows } from "../../engine/replay.ts";

export interface WorkerRequest {
  readonly id: number;
  readonly op: "admit" | "replay" | "session";
  readonly bytes: Uint8Array;
  readonly trace?: string;
  readonly steps?: readonly (readonly [string, Json])[];
}

export type WorkerResponse =
  | { readonly id: number; readonly ok: true; readonly result: Json }
  | { readonly id: number; readonly ok: false; readonly error: string };

/** Pure request handler, shared by the worker and Node tests. */
export function handleRequest(req: WorkerRequest): WorkerResponse {
  if (req.op === "admit") {
    const a = admitScenario(req.bytes);
    const result: Json = a.status === "admitted"
      ? { status: a.status, contentHash: a.contentHash, path: null, reason: null }
      : { status: a.status, contentHash: a.contentHash, path: a.path, reason: a.reason };
    return { id: req.id, ok: true, result };
  }
  const compiled = compileBytes(req.bytes);
  if (!compiled.ok) return { id: req.id, ok: false, error: `${compiled.path}: ${compiled.reason}` };
  const c = compiled.compiled;
  const start = makeStart(c);
  if (req.op === "replay") {
    const witness = c.doc.witnesses[0];
    const name = req.trace ?? "policyA";
    const traces: Readonly<Record<string, Trace>> = witness === undefined ? {} : {
      baseline: witness.baseline, policyA: witness.policyA, policyB: witness.policyB, trap: witness.trap, repair: witness.repair, stale: witness.stale, falseClose: witness.falseClose,
    };
    const trace = traces[name];
    if (trace === undefined) return { id: req.id, ok: false, error: `no trace ${name}` };
    const rows = trace.inputs.map((inp, i) => ({ index: i + 1, issueTick: inp.at, verb: inp.verb, args: inp.args as Json }));
    const r = replayRows(c, start, rows);
    const S = digestOf(r.state);
    const G = gradeDigest(gradeJson(evaluateRun(c, r.state)));
    const P = r.prefixes[r.prefixes.length - 1] ?? "";
    return {
      id: req.id, ok: true,
      result: { prefixes: [...r.prefixes], boundaryDigests: r.boundaries.map((b) => b.digest), state: S, grade: G, replay: replayDigest(P, [r.state.acceptedIndex, r.state.elapsed], S, G) },
    };
  }
  let session = openSession(c, start, "root", "main");
  const receipts: Json[] = [];
  (req.steps ?? []).forEach(([verb, args], i) => {
    const head = session.branches.get("main")?.head.digest ?? "";
    const out = submitCommand(session, { kind: "input", requestId: `w-${String(i)}`, branchId: "main", expectedHead: head, verb, args });
    session = out.session;
    receipts.push(out.response.ok ? { ok: true, head: out.response.head, prefix: out.response.prefix } : { ok: false, code: out.response.code });
  });
  return { id: req.id, ok: true, result: { receipts } };
}

interface WorkerScope {
  onmessage: ((event: { data: WorkerRequest }) => void) | null;
  postMessage(message: WorkerResponse): void;
}

/** Install the handler when running inside a dedicated worker. */
export function installWorker(scope: WorkerScope): void {
  scope.onmessage = (event) => {
    const req = event.data;
    try {
      scope.postMessage(handleRequest(req));
    } catch (error) {
      scope.postMessage({ id: req.id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  };
}
