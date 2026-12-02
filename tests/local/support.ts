/**
 * Shared helpers for the M5 local-first suites: the real bundled catalogue, a session store on
 * an in-memory device, and storage-boundary failure wrappers. Failures are injected only at the
 * LocalStore boundary; the session store and engine run unchanged.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCatalogue } from "@branchlab/core/catalogue";
import type { Catalogue, CatalogueItem } from "@branchlab/core/catalogue";
import type { CommitPlan, ImportPlan, LoadedRun, LocalStore } from "@branchlab/core/local";
import { MemoryStore, StorageError } from "@branchlab/core/local";
import { SessionStore } from "@branchlab/core/session";
import type { SessionDeps } from "@branchlab/core/session";
import { buildCatalogueModule } from "../../tools/catalogue/vite-plugin.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

let cached: Catalogue | null = null;
export function bundled(): Catalogue {
  cached ??= loadCatalogue(buildCatalogueModule({ root: ROOT }));
  return cached;
}

export function flagship(seat: "ops" | "talk"): CatalogueItem {
  const item = bundled().items.find((i) => i.seat === seat);
  if (item === undefined) throw new Error(`no bundled ${seat} flagship`);
  return item;
}

let ids = 0;
export function newId(): string {
  ids += 1;
  return `id-${String(ids).padStart(6, "0")}`;
}

export function deps(open: () => Promise<LocalStore>, overrides: Partial<SessionDeps> = {}): SessionDeps {
  let clock = 1_700_000_000_000;
  return {
    base: "/test-base/",
    catalogue: bundled(),
    now: () => (clock += 1000),
    utcDate: () => "2026-11-29",
    newId,
    openDevice: open,
    yieldToHost: () => Promise.resolve(),
    yieldForDisk: () => Promise.resolve(),
    ...overrides,
  };
}

export async function storeOn(device: LocalStore, overrides: Partial<SessionDeps> = {}): Promise<SessionStore> {
  const store = new SessionStore(deps(() => Promise.resolve(device), overrides));
  await store.open();
  return store;
}

/** A device whose writes fail on demand at the storage boundary, like a full disk or a revoked permission. */
export class FlakyStore implements LocalStore {
  readonly kind = "indexeddb" as const;
  readonly name = "flaky";
  readonly inner = new MemoryStore("flaky-inner");
  failCommits: StorageError | null = null;
  commits = 0;
  tamper: ((run: LoadedRun) => LoadedRun) | null = null;

  commit(plan: CommitPlan): Promise<void> {
    if (this.failCommits !== null) return Promise.reject(this.failCommits);
    this.commits += 1;
    return this.inner.commit(plan);
  }
  importRun(plan: ImportPlan): Promise<void> {
    if (this.failCommits !== null) return Promise.reject(this.failCommits);
    return this.inner.importRun(plan);
  }
  putContent(...args: Parameters<LocalStore["putContent"]>): Promise<void> {
    return this.inner.putContent(...args);
  }
  putPractice(...args: Parameters<LocalStore["putPractice"]>): Promise<void> {
    if (this.failCommits !== null) return Promise.reject(this.failCommits);
    return this.inner.putPractice(...args);
  }
  listRuns(): ReturnType<LocalStore["listRuns"]> {
    return this.inner.listRuns();
  }
  async loadRun(runId: string): Promise<LoadedRun | null> {
    const run = await this.inner.loadRun(runId);
    return run === null || this.tamper === null ? run : this.tamper(run);
  }
  listContent(): ReturnType<LocalStore["listContent"]> {
    return this.inner.listContent();
  }
  getImport(key: string): ReturnType<LocalStore["getImport"]> {
    return this.inner.getImport(key);
  }
  listPractice(): ReturnType<LocalStore["listPractice"]> {
    return this.inner.listPractice();
  }
  deleteRun(runId: string): Promise<void> {
    return this.inner.deleteRun(runId);
  }
  pruneCheckpoints(): Promise<number> {
    return this.inner.pruneCheckpoints();
  }
  estimate(): ReturnType<LocalStore["estimate"]> {
    return this.inner.estimate();
  }
  close(): void {
    this.inner.close();
  }
}

export function quota(): StorageError {
  return new StorageError("quota", "QuotaExceededError: injected at the storage boundary");
}

export function headOf(store: SessionStore, branchId: string): string {
  for (const run of store.getSnapshot().runs.values()) {
    const b = run.branches.find((x) => x.branchId === branchId);
    if (b !== undefined) return b.head.digest;
  }
  throw new Error(`branch ${branchId} is not open`);
}

export function branchOf(store: SessionStore, branchId: string) {
  for (const run of store.getSnapshot().runs.values()) {
    const b = run.branches.find((x) => x.branchId === branchId);
    if (b !== undefined) return b;
  }
  throw new Error(`branch ${branchId} is not open`);
}
