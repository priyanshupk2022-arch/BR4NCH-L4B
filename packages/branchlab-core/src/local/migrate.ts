/**
 * Copy → validate → switch migration between two LocalStores (03 §4 write policy). The source
 * stays readable and untouched until the target holds a validated copy; any failure leaves the
 * source in use. Pure orchestration over the LocalStore contract.
 *
 * Format 1 is the first local format, so no production migration is registered. Every record
 * is still decoded on read, and `copyValidateSwitch` is the only path a later format may use.
 */
import type { Json } from "../contracts/canonical.ts";
import { hashJson } from "../contracts/canonical.ts";
import type { D } from "../contracts/decode.ts";
import type { BranchRecord, CheckpointRecord, ContentRecord, DecisionRecord, LocalStore, PracticeRecord, RecordProblem, RunRecord, StoreName } from "./journal.ts";
import { StorageError, branchRecord, chainTo, checkpointRecord, contentRecord, decisionRecord, decodeStored, practiceRecord, runRecord } from "./journal.ts";

export interface DumpedRun {
  readonly run: RunRecord;
  readonly branches: readonly BranchRecord[];
  readonly decisions: readonly DecisionRecord[];
  readonly checkpoints: readonly CheckpointRecord[];
}

export interface StoreDump {
  readonly runs: readonly DumpedRun[];
  readonly content: readonly ContentRecord[];
  readonly practice: readonly PracticeRecord[];
}

export interface Migration {
  readonly from: number;
  readonly to: number;
  readonly migrate: (dump: StoreDump) => StoreDump;
}

/** Registered production migrations, oldest first. Empty for format 1. */
export const MIGRATIONS: readonly Migration[] = [];

export interface MigrationReport {
  readonly runs: number;
  readonly decisions: number;
  readonly digest: string;
}

/** Read every record of a store. Unreadable records stop the migration with their names. */
export async function dumpStore(store: LocalStore): Promise<StoreDump> {
  const index = await store.listRuns();
  const problems: RecordProblem[] = [...index.problems];
  const runs: DumpedRun[] = [];
  for (const run of index.runs) {
    const loaded = await store.loadRun(run.runId);
    if (loaded === null) continue;
    problems.push(...loaded.problems);
    runs.push({ run: loaded.run, branches: loaded.branches, decisions: loaded.decisions, checkpoints: loaded.checkpoints });
  }
  const content = await store.listContent();
  const practice = await store.listPractice();
  problems.push(...content.problems, ...practice.problems);
  if (problems.length > 0) {
    throw new StorageError("corrupt", `cannot migrate: ${problems.map((p) => `${p.store}/${p.key}: ${p.reason}`).join("; ")}`);
  }
  return { runs, content: content.records, practice: practice.records };
}

function byText<T>(key: (value: T) => string): (a: T, b: T) => number {
  return (a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
}

/** Order-independent digest of a dump, so a copy can be compared with its source. */
export function dumpDigest(dump: StoreDump): string {
  const runs = [...dump.runs].sort(byText((r) => r.run.runId)).map((r) => ({
    run: r.run,
    branches: [...r.branches].sort(byText((b) => b.branchId)),
    decisions: [...r.decisions].sort(byText((d) => d.prefix)),
    checkpoints: [...r.checkpoints].sort(byText((c) => c.boundary)),
  }));
  const value = { runs, content: [...dump.content].sort(byText((c) => c.contentHash)), practice: [...dump.practice].sort(byText((p) => p.key)) };
  return hashJson(JSON.parse(JSON.stringify(value)) as Json);
}

/** Decode every record with the current format and verify every branch head chain. Returns problems. */
export function validateDump(dump: StoreDump): readonly string[] {
  const problems: string[] = [];
  const check = <T>(decoder: D<T>, store: StoreName, key: string, value: unknown) => {
    const decoded = decodeStored(decoder, store, key, value);
    if (!decoded.ok) problems.push(`${store}/${key}: ${decoded.problem.reason}`);
  };
  for (const r of dump.runs) {
    check(runRecord, "runs", r.run.runId, r.run);
    const byPrefix = new Map<string, DecisionRecord>();
    for (const d of r.decisions) {
      check(decisionRecord, "decisions", d.prefix, d);
      byPrefix.set(d.prefix, d);
    }
    for (const c of r.checkpoints) check(checkpointRecord, "checkpoints", c.boundary, c);
    for (const b of r.branches) {
      check(branchRecord, "branches", b.branchId, b);
      const chain = chainTo(r.run.start, b.head, byPrefix);
      if (!chain.ok) problems.push(`branches/${b.branchId}: ${chain.reason}`);
    }
  }
  for (const c of dump.content) check(contentRecord, "content", c.contentHash, c);
  for (const p of dump.practice) check(practiceRecord, "practice", p.key, p);
  return problems;
}

/**
 * Copy every record from `source` through `migrate` into an empty `target`, validate the copy
 * by decoding, chain verification and digest comparison, then call `activate`. Nothing is
 * deleted from `source`. Throws StorageError("corrupt") before `activate` on any mismatch.
 */
export async function copyValidateSwitch(source: LocalStore, target: LocalStore, migrate: (dump: StoreDump) => StoreDump, activate: () => Promise<void>): Promise<MigrationReport> {
  const original = await dumpStore(source);
  const next = migrate(original);
  const problems = validateDump(next);
  if (problems.length > 0) throw new StorageError("corrupt", `migrated records failed validation: ${problems.join("; ")}`);
  const existing = await target.listRuns();
  if (existing.runs.length > 0) throw new StorageError("exists", `target store ${target.name} is not empty`);
  for (const r of next.runs) {
    await target.importRun({ run: r.run, branches: r.branches, decisions: r.decisions, checkpoints: r.checkpoints, content: [], imports: [] });
  }
  await target.putContent(next.content, []);
  await target.putPractice(next.practice);
  const copied = await dumpStore(target);
  const want = dumpDigest(next);
  const have = dumpDigest(copied);
  if (want !== have) throw new StorageError("corrupt", `the copy in ${target.name} differs from the validated records (${have} ≠ ${want})`);
  await activate();
  return { runs: next.runs.length, decisions: next.runs.reduce((n, r) => n + r.decisions.length, 0), digest: want };
}
