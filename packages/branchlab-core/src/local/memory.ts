/**
 * In-memory LocalStore (03 §4 "Memory holds live history, unsaved changes"). The session keeps
 * one per tab as the mirror of everything accepted, so a session-only tree stays complete,
 * listable and exportable. It applies the same expected-head check as IndexedDB. Pure.
 */
import type {
  BranchRecord, CheckpointRecord, CommitPlan, ContentRecord, DecisionRecord, ImportPlan, ImportRecord, LoadedRun, LocalStore,
  PracticeRecord, RunIndex, RunRecord, StorageEstimate,
} from "./journal.ts";
import { StorageError } from "./journal.ts";

/** Records cross the store boundary as copies, as they would through structured clone. */
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class MemoryStore implements LocalStore {
  readonly kind = "memory" as const;
  readonly name: string;
  private readonly runs = new Map<string, RunRecord>();
  private readonly branches = new Map<string, BranchRecord>();
  private readonly decisions = new Map<string, DecisionRecord>();
  private readonly checkpoints = new Map<string, CheckpointRecord>();
  private readonly content = new Map<string, ContentRecord>();
  private readonly imports = new Map<string, ImportRecord>();
  private readonly practice = new Map<string, PracticeRecord>();

  constructor(name = "memory") {
    this.name = name;
  }

  commit(plan: CommitPlan): Promise<void> {
    const stored = this.branches.get(plan.branchId);
    const current = stored?.head.digest ?? null;
    if (current !== plan.expectedHead) {
      return Promise.reject(new StorageError("conflict", "this branch moved in another tab", current));
    }
    this.runs.set(plan.runId, copy(plan.run));
    this.branches.set(plan.branchId, copy(plan.branch));
    for (const d of plan.decisions) {
      const key = `${d.runId}\u0000${d.prefix}`;
      if (!this.decisions.has(key)) this.decisions.set(key, copy(d));
    }
    for (const boundary of plan.dropCheckpoints) this.checkpoints.delete(`${plan.runId}\u0000${boundary}`);
    for (const c of plan.checkpoints) this.checkpoints.set(`${c.runId}\u0000${c.boundary}`, copy(c));
    for (const p of plan.practice) this.practice.set(p.key, copy(p));
    return Promise.resolve();
  }

  importRun(plan: ImportPlan): Promise<void> {
    if (this.runs.has(plan.run.runId)) return Promise.reject(new StorageError("exists", `run ${plan.run.runId} already exists`));
    for (const b of plan.branches) {
      if (this.branches.has(b.branchId)) return Promise.reject(new StorageError("exists", `branch ${b.branchId} already exists`));
    }
    this.runs.set(plan.run.runId, copy(plan.run));
    for (const b of plan.branches) this.branches.set(b.branchId, copy(b));
    for (const d of plan.decisions) this.decisions.set(`${d.runId}\u0000${d.prefix}`, copy(d));
    for (const c of plan.checkpoints) this.checkpoints.set(`${c.runId}\u0000${c.boundary}`, copy(c));
    for (const c of plan.content) this.content.set(c.contentHash, copy(c));
    for (const i of plan.imports) this.imports.set(i.key, copy(i));
    return Promise.resolve();
  }

  putContent(records: readonly ContentRecord[], imports: readonly ImportRecord[]): Promise<void> {
    for (const c of records) this.content.set(c.contentHash, copy(c));
    for (const i of imports) this.imports.set(i.key, copy(i));
    return Promise.resolve();
  }

  putPractice(records: readonly PracticeRecord[]): Promise<void> {
    for (const p of records) this.practice.set(p.key, copy(p));
    return Promise.resolve();
  }

  listRuns(): Promise<RunIndex> {
    return Promise.resolve({ runs: [...this.runs.values()].map(copy), branches: [...this.branches.values()].map(copy), problems: [] });
  }

  loadRun(runId: string): Promise<LoadedRun | null> {
    const run = this.runs.get(runId);
    if (run === undefined) return Promise.resolve(null);
    return Promise.resolve({
      run: copy(run),
      branches: [...this.branches.values()].filter((b) => b.runId === runId).map(copy),
      decisions: [...this.decisions.values()].filter((d) => d.runId === runId).map(copy),
      checkpoints: [...this.checkpoints.values()].filter((c) => c.runId === runId).map(copy),
      problems: [],
    });
  }

  listContent(): Promise<{ readonly records: readonly ContentRecord[]; readonly problems: readonly [] }> {
    return Promise.resolve({ records: [...this.content.values()].map(copy), problems: [] });
  }

  getImport(key: string): Promise<ImportRecord | null> {
    const found = this.imports.get(key);
    return Promise.resolve(found === undefined ? null : copy(found));
  }

  listPractice(): Promise<{ readonly records: readonly PracticeRecord[]; readonly problems: readonly [] }> {
    return Promise.resolve({ records: [...this.practice.values()].map(copy), problems: [] });
  }

  deleteRun(runId: string): Promise<void> {
    this.runs.delete(runId);
    for (const [k, b] of this.branches) if (b.runId === runId) this.branches.delete(k);
    for (const [k, d] of this.decisions) if (d.runId === runId) this.decisions.delete(k);
    for (const [k, c] of this.checkpoints) if (c.runId === runId) this.checkpoints.delete(k);
    return Promise.resolve();
  }

  pruneCheckpoints(): Promise<number> {
    let removed = 0;
    for (const [k, c] of this.checkpoints) {
      if (c.kind === "every-32") {
        this.checkpoints.delete(k);
        removed += 1;
      }
    }
    return Promise.resolve(removed);
  }

  estimate(): Promise<StorageEstimate> {
    let usage = 0;
    for (const map of [this.runs, this.branches, this.decisions, this.checkpoints, this.content, this.imports, this.practice] as const) {
      for (const value of map.values()) usage += JSON.stringify(value).length;
    }
    return Promise.resolve({ usage, quota: null });
  }

  close(): void {
    // Nothing to release: the maps live as long as the tab.
  }
}
