/**
 * Real inputs for the gateway suites: moments and Daily attempts built from the shipped flagship
 * witness traces through the same engine, codecs and digests as the browser.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ATTEMPT_FORMAT, ATTEMPT_VERSION, attemptStart, encodeAttempt, officialStart, replayAttempt, verifierEdition } from "../../packages/branchlab-core/src/cloud/index.ts";
import type { AttemptEnvelope, Exposure, VerifierEdition } from "../../packages/branchlab-core/src/cloud/index.ts";
import { compileBytes } from "../../packages/branchlab-core/src/content/index.ts";
import type { Json } from "../../packages/branchlab-core/src/contracts/canonical.ts";
import type { JournalRow, StartTuple } from "../../packages/branchlab-core/src/contracts/replay.ts";
import type { Seat, TraceName } from "../../packages/branchlab-core/src/engine/index.ts";
import { boundaryOf, makeStart, replayRows } from "../../packages/branchlab-core/src/engine/index.ts";
import type { CompiledScenario } from "../../packages/branchlab-core/src/engine/index.ts";
import { makeCapsule } from "../../packages/branchlab-core/src/local/capsule.ts";
import { encodeMoment } from "../../packages/branchlab-core/src/local/return.ts";
import type { AncestorRef } from "../../packages/branchlab-core/src/local/return.ts";

export const root = join(import.meta.dirname, "..", "..");

export function edition(reviewed = true): VerifierEdition {
  const files = ["checkout-meltdown", "customer-stakeholder-crisis"].map((n) => new Uint8Array(readFileSync(join(root, "scenarios", `${n}.scenario.json`))));
  const hashes = files.map((b) => {
    const r = compileBytes(b);
    if (!r.ok) throw new Error(r.reason);
    return r.compiled.contentHash;
  });
  return verifierEdition(files, { format: "branchlab-verifier-edition", version: 1, files: [], contentHashes: hashes, reviewed, label: "isolated test cohort" });
}

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function traceRows(c: CompiledScenario, start: StartTuple, trace: TraceName): JournalRow[] {
  const w = c.doc.witnesses.find((x) => x.start === c.doc.variation.starts.find((s) => s.seed === start[8])?.id);
  if (w === undefined) throw new Error(`no witness for seed ${start[8]}`);
  return w[trace].inputs.map((inp, i) => ({ index: i + 1, issueTick: inp.at, verb: inp.verb, args: inp.args as Json }));
}

export interface AttemptOptions {
  readonly seat: Seat;
  readonly trace: TraceName;
  readonly day?: string;
  readonly requestId?: string;
  readonly claimed?: "match" | "tampered" | "none";
  readonly exposure?: readonly Exposure[];
  readonly firstAttempt?: boolean;
  readonly boundary?: "match" | "forged";
}

export function attempt(ed: VerifierEdition, o: AttemptOptions): AttemptEnvelope {
  const day = o.day ?? today();
  const start = officialStart(ed, o.seat, day);
  const c = o.seat === "ops" ? ed.ops : ed.talk;
  const rows = traceRows(c, start, o.trace);
  const r = replayAttempt(c, start, rows);
  return {
    format: ATTEMPT_FORMAT, version: ATTEMPT_VERSION, requestId: o.requestId ?? randomUUID(), start: attemptStart(start),
    rows: rows.map((x) => [x.index, x.issueTick, x.verb, x.args] as const),
    boundary: { index: rows.length, digest: o.boundary === "forged" ? "0".repeat(64) : r.boundary },
    claimed: o.claimed === "none" ? null : o.claimed === "tampered" ? r.digest.replace(/^./, (ch) => (ch === "0" ? "1" : "0")) : r.digest,
    facts: { firstAttempt: o.firstAttempt ?? true, exposure: o.exposure ?? [] },
  };
}

export function attemptBody(e: AttemptEnvelope): string {
  return new TextDecoder().decode(encodeAttempt(e));
}

export function attemptMetrics(ed: VerifierEdition, seat: Seat, trace: TraceName) {
  const start = officialStart(ed, seat, today());
  const c = seat === "ops" ? ed.ops : ed.talk;
  return replayAttempt(c, start, traceRows(c, start, trace)).metrics;
}

/** A moment of the Ops flagship, seed 0, at the end of `rows` (an original, or a return when `ancestor` is set). */
export function moment(rootId: string, trace: TraceName, take: number, ancestor: number | null, pinnedEngine: string | null = null): Uint8Array {
  const ed = edition();
  const c = ed.ops;
  const made = makeStart(c, { startId: c.doc.variation.starts[0]?.id ?? "", seat: "ops" });
  // An older edition pins a different engine version in its start tuple (and so its P0).
  const start: StartTuple = pinnedEngine === null ? made : [made[0], made[1], made[2], made[3], pinnedEngine, made[5], made[6], made[7], made[8], made[9], made[10], made[11], made[12], made[13]];
  const rows = traceRows(c, made, trace).slice(0, take);
  // The boundaries come from this engine; an older pinned engine is never replayed here.
  const r = replayRows(c, made, rows);
  const head = boundaryOf(r.state, r.prefixes[r.prefixes.length - 1] ?? "");
  let anc: AncestorRef | null = null;
  if (ancestor !== null) {
    const prefix = r.prefixes[ancestor] ?? "";
    const at = r.boundaries.filter((b) => b.cursor[0] === ancestor).at(-1);
    if (at === undefined) throw new Error("no ancestor boundary");
    anc = { index: ancestor, cursor: at.cursor, tick: at.tick, digest: at.digest };
    if (at.prefix !== prefix) throw new Error("ancestor prefix mismatch");
  }
  const capsule = makeCapsule({
    incident: "Checkout meltdown", scenarioId: start[0], scenarioVersion: start[1], seat: "ops", seed: start[8], edition: start[2].slice(0, 12), tick: head.tick,
    kind: "predecision", decision: rows.length, outcome: "in-progress", time: null, blast: null, cost: null, digest: head.digest, target: "#/seat/opsarena",
  }, []);
  return encodeMoment({
    kind: ancestor === null ? "original" : "return", rootId, branchId: randomUUID(), start,
    boundary: { index: rows.length, cursor: head.cursor, tick: head.tick, kind: "predecision", digest: head.digest }, rows, ancestor: anc, capsule,
  });
}

export function installSecret(): string {
  return randomBytes(32).toString("base64url");
}
