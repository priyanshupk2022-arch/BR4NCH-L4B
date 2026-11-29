/**
 * IndexedDB LocalStore `branchlab:<installation-base>:v1` (03 §4). Every commit is one
 * read/write transaction that reads the stored branch head, aborts unless it equals the
 * expected head, writes the journal and checkpoints, then the head. Success is reported only
 * from the transaction's `complete` event. Every failure, including opening the database,
 * becomes a typed StorageError.
 */
import type {
  BranchRecord, CheckpointRecord, CommitPlan, ContentRecord, DecisionRecord, ImportPlan, ImportRecord, LoadedRun, LocalStore,
  PracticeRecord, RecordProblem, RunIndex, RunRecord, StorageErrorCode, StorageEstimate, StoreName,
} from "./journal.ts";
import type { D } from "../contracts/decode.ts";
import {
  StorageError, STORE_NAMES, branchRecord, checkpointRecord, contentRecord, decisionRecord, decodeStored, importRecord, practiceRecord, runRecord,
} from "./journal.ts";

export const DB_VERSION = 1;
const OPEN_TIMEOUT_MS = 4000;

/** Database name scoped to the installation base, so sibling repositories on one origin never collide. */
export function databaseName(base: string): string {
  return `branchlab:${base}:v1`;
}

function errorName(error: unknown): string {
  if (typeof error === "object" && error !== null && "name" in error && typeof error.name === "string") return error.name;
  return "Error";
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") return error.message;
  return String(error);
}

/** Map a DOMException (or anything thrown by the IndexedDB API) to a typed storage error. */
export function storageError(error: unknown, fallback: StorageErrorCode = "aborted"): StorageError {
  if (error instanceof StorageError) return error;
  const name = errorName(error);
  const message = errorText(error);
  if (name === "QuotaExceededError") return new StorageError("quota", `device storage is full: ${message}`);
  if (name === "SecurityError" || name === "NotAllowedError") return new StorageError("denied", `device storage is not allowed here: ${message}`);
  if (name === "ConstraintError") return new StorageError("exists", message);
  if (name === "InvalidStateError") return new StorageError("unavailable", `device storage closed: ${message}`);
  return new StorageError(fallback, `${name}: ${message}`);
}

function createStores(db: IDBDatabase): void {
  const has = (name: string) => db.objectStoreNames.contains(name);
  if (!has("runs")) db.createObjectStore("runs", { keyPath: "runId" });
  if (!has("branches")) db.createObjectStore("branches", { keyPath: "branchId" }).createIndex("runId", "runId");
  if (!has("decisions")) db.createObjectStore("decisions", { keyPath: ["runId", "prefix"] }).createIndex("runId", "runId");
  if (!has("checkpoints")) db.createObjectStore("checkpoints", { keyPath: ["runId", "boundary"] }).createIndex("runId", "runId");
  if (!has("content")) db.createObjectStore("content", { keyPath: "contentHash" });
  if (!has("imports")) db.createObjectStore("imports", { keyPath: "key" });
  if (!has("practice")) db.createObjectStore("practice", { keyPath: "key" });
}

/** Open the base-scoped database. Rejects with `unavailable`, `denied`, `quota` or `aborted`. */
export function openIndexedDb(base: string, factory: IDBFactory | undefined = globalThis.indexedDB): Promise<IndexedDbStore> {
  const name = databaseName(base);
  return new Promise((resolve, reject) => {
    if (factory === undefined) {
      reject(new StorageError("unavailable", "this browser offers no IndexedDB"));
      return;
    }
    let settled = false;
    const finish = (outcome: { ok: true; db: IDBDatabase } | { ok: false; error: StorageError }) => {
      if (settled) {
        if (outcome.ok) outcome.db.close();
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (outcome.ok) resolve(new IndexedDbStore(name, outcome.db));
      else reject(outcome.error);
    };
    const timer = setTimeout(() => finish({ ok: false, error: new StorageError("unavailable", "opening device storage did not finish within 4 seconds") }), OPEN_TIMEOUT_MS);
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(name, DB_VERSION);
    } catch (error) {
      finish({ ok: false, error: storageError(error, "denied") });
      return;
    }
    request.onupgradeneeded = () => {
      try {
        createStores(request.result);
      } catch (error) {
        finish({ ok: false, error: storageError(error) });
        request.transaction?.abort();
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Another tab upgrading the schema closes this connection; later writes then fail visibly.
      db.onversionchange = () => db.close();
      finish({ ok: true, db });
    };
    request.onerror = () => finish({ ok: false, error: storageError(request.error, "denied") });
  });
}

interface TxScope {
  readonly tx: IDBTransaction;
  readonly fail: (error: StorageError) => void;
}

export class IndexedDbStore implements LocalStore {
  readonly kind = "indexeddb" as const;
  readonly name: string;
  private readonly db: IDBDatabase;

  constructor(name: string, db: IDBDatabase) {
    this.name = name;
    this.db = db;
  }

  /** Run `body` in one transaction. Resolves with `result()` only on `complete`. */
  private run<T>(stores: readonly StoreName[], mode: IDBTransactionMode, body: (scope: TxScope) => void, result: () => T): Promise<T> {
    return new Promise((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = this.db.transaction([...stores], mode);
      } catch (error) {
        reject(storageError(error, "unavailable"));
        return;
      }
      let failure: StorageError | null = null;
      const fail = (error: StorageError) => {
        if (failure === null) failure = error;
        try {
          tx.abort();
        } catch (abortError) {
          // The transaction already finished; report the first cause plus why abort was refused.
          failure = new StorageError(failure.code, `${failure.message} (abort refused: ${errorText(abortError)})`, failure.currentHead);
        }
      };
      tx.oncomplete = () => {
        if (failure !== null) {
          reject(failure);
          return;
        }
        try {
          resolve(result());
        } catch (error) {
          reject(storageError(error, "corrupt"));
        }
      };
      tx.onabort = () => reject(failure ?? storageError(tx.error));
      try {
        body({ tx, fail });
      } catch (error) {
        fail(storageError(error));
      }
    });
  }

  commit(plan: CommitPlan): Promise<void> {
    return this.run(["runs", "branches", "decisions", "checkpoints", "practice"], "readwrite", ({ tx, fail }) => {
      const branches = tx.objectStore("branches");
      const read = branches.get(plan.branchId);
      read.onsuccess = () => {
        const raw: unknown = read.result;
        let current: string | null = null;
        if (raw !== undefined) {
          const decoded = decodeStored(branchRecord, "branches", plan.branchId, raw);
          if (!decoded.ok) {
            fail(new StorageError("corrupt", `stored branch is unreadable: ${decoded.problem.reason}`));
            return;
          }
          current = decoded.value.head.digest;
        }
        if (current !== plan.expectedHead) {
          fail(new StorageError("conflict", "this branch moved in another tab", current));
          return;
        }
        try {
          tx.objectStore("runs").put(plan.run);
          for (const boundary of plan.dropCheckpoints) tx.objectStore("checkpoints").delete([plan.runId, boundary]);
          for (const c of plan.checkpoints) tx.objectStore("checkpoints").put(c);
          for (const p of plan.practice) tx.objectStore("practice").put(p);
          // Journal first: shared prefixes keep their first receipt. The head is written only after every decision.
          const decisions = tx.objectStore("decisions");
          let pending = plan.decisions.length;
          const writeHead = () => {
            try {
              branches.put(plan.branch);
            } catch (error) {
              fail(storageError(error));
            }
          };
          if (pending === 0) writeHead();
          for (const d of plan.decisions) {
            const probe = decisions.get([d.runId, d.prefix]);
            probe.onsuccess = () => {
              try {
                if (probe.result === undefined) decisions.put(d);
                pending -= 1;
                if (pending === 0) writeHead();
              } catch (error) {
                fail(storageError(error));
              }
            };
          }
        } catch (error) {
          fail(storageError(error));
        }
      };
    }, () => undefined);
  }

  importRun(plan: ImportPlan): Promise<void> {
    return this.run(["runs", "branches", "decisions", "checkpoints", "content", "imports"], "readwrite", ({ tx, fail }) => {
      const runs = tx.objectStore("runs");
      const read = runs.get(plan.run.runId);
      read.onsuccess = () => {
        if (read.result !== undefined) {
          fail(new StorageError("exists", `run ${plan.run.runId} already exists on this device`));
          return;
        }
        try {
          for (const c of plan.content) tx.objectStore("content").put(c);
          for (const d of plan.decisions) tx.objectStore("decisions").put(d);
          for (const c of plan.checkpoints) tx.objectStore("checkpoints").put(c);
          for (const b of plan.branches) tx.objectStore("branches").add(b);
          for (const i of plan.imports) tx.objectStore("imports").put(i);
          runs.add(plan.run);
        } catch (error) {
          fail(storageError(error));
        }
      };
    }, () => undefined);
  }

  putContent(records: readonly ContentRecord[], imports: readonly ImportRecord[]): Promise<void> {
    return this.run(["content", "imports"], "readwrite", ({ tx }) => {
      for (const c of records) tx.objectStore("content").put(c);
      for (const i of imports) tx.objectStore("imports").put(i);
    }, () => undefined);
  }

  putPractice(records: readonly PracticeRecord[]): Promise<void> {
    return this.run(["practice"], "readwrite", ({ tx }) => {
      for (const p of records) tx.objectStore("practice").put(p);
    }, () => undefined);
  }

  private readAll<T>(tx: IDBTransaction, store: StoreName, decoder: D<T>, keyOf: (value: unknown, i: number) => string, out: T[], problems: RecordProblem[], query?: IDBValidKey): void {
    const source = query === undefined ? tx.objectStore(store) : tx.objectStore(store).index("runId");
    const request = query === undefined ? source.getAll() : source.getAll(query);
    request.onsuccess = () => {
      const values: unknown[] = request.result;
      values.forEach((value, i) => {
        const decoded = decodeStored(decoder, store, keyOf(value, i), value);
        if (decoded.ok) out.push(decoded.value);
        else problems.push(decoded.problem);
      });
    };
  }

  listRuns(): Promise<RunIndex> {
    const runs: RunRecord[] = [];
    const branches: BranchRecord[] = [];
    const problems: RecordProblem[] = [];
    return this.run(["runs", "branches"], "readonly", ({ tx }) => {
      this.readAll(tx, "runs", runRecord, (v, i) => keyText(v, "runId", i), runs, problems);
      this.readAll(tx, "branches", branchRecord, (v, i) => keyText(v, "branchId", i), branches, problems);
    }, () => ({ runs, branches, problems }));
  }

  loadRun(runId: string): Promise<LoadedRun | null> {
    const runs: RunRecord[] = [];
    const branches: BranchRecord[] = [];
    const decisions: DecisionRecord[] = [];
    const checkpoints: CheckpointRecord[] = [];
    const problems: RecordProblem[] = [];
    return this.run(["runs", "branches", "decisions", "checkpoints"], "readonly", ({ tx }) => {
      const read = tx.objectStore("runs").get(runId);
      read.onsuccess = () => {
        if (read.result === undefined) return;
        const decoded = decodeStored(runRecord, "runs", runId, read.result);
        if (decoded.ok) runs.push(decoded.value);
        else problems.push(decoded.problem);
      };
      this.readAll(tx, "branches", branchRecord, (v, i) => keyText(v, "branchId", i), branches, problems, runId);
      this.readAll(tx, "decisions", decisionRecord, (v, i) => keyText(v, "prefix", i), decisions, problems, runId);
      this.readAll(tx, "checkpoints", checkpointRecord, (v, i) => keyText(v, "boundary", i), checkpoints, problems, runId);
    }, () => {
      const run = runs[0];
      if (run === undefined) {
        if (problems.some((p) => p.store === "runs")) throw new StorageError("corrupt", `run ${runId} is unreadable: ${problems.map((p) => p.reason).join("; ")}`);
        return null;
      }
      return { run, branches, decisions, checkpoints, problems };
    });
  }

  listContent(): Promise<{ readonly records: readonly ContentRecord[]; readonly problems: readonly RecordProblem[] }> {
    const records: ContentRecord[] = [];
    const problems: RecordProblem[] = [];
    return this.run(["content"], "readonly", ({ tx }) => {
      this.readAll(tx, "content", contentRecord, (v, i) => keyText(v, "contentHash", i), records, problems);
    }, () => ({ records, problems }));
  }

  getImport(key: string): Promise<ImportRecord | null> {
    let found: ImportRecord | null = null;
    let problem: RecordProblem | null = null;
    return this.run(["imports"], "readonly", ({ tx }) => {
      const read = tx.objectStore("imports").get(key);
      read.onsuccess = () => {
        if (read.result === undefined) return;
        const decoded = decodeStored(importRecord, "imports", key, read.result);
        if (decoded.ok) found = decoded.value;
        else problem = decoded.problem;
      };
    }, () => {
      if (problem !== null) throw new StorageError("corrupt", `import record ${key} is unreadable`);
      return found;
    });
  }

  listPractice(): Promise<{ readonly records: readonly PracticeRecord[]; readonly problems: readonly RecordProblem[] }> {
    const records: PracticeRecord[] = [];
    const problems: RecordProblem[] = [];
    return this.run(["practice"], "readonly", ({ tx }) => {
      this.readAll(tx, "practice", practiceRecord, (v, i) => keyText(v, "key", i), records, problems);
    }, () => ({ records, problems }));
  }

  deleteRun(runId: string): Promise<void> {
    return this.run(["runs", "branches", "decisions", "checkpoints"], "readwrite", ({ tx, fail }) => {
      tx.objectStore("runs").delete(runId);
      for (const store of ["branches", "decisions", "checkpoints"] as const) {
        const keys = tx.objectStore(store).index("runId").getAllKeys(runId);
        keys.onsuccess = () => {
          try {
            for (const key of keys.result) tx.objectStore(store).delete(key);
          } catch (error) {
            fail(storageError(error));
          }
        };
      }
    }, () => undefined);
  }

  pruneCheckpoints(): Promise<number> {
    let removed = 0;
    return this.run(["checkpoints"], "readwrite", ({ tx, fail }) => {
      const cursor = tx.objectStore("checkpoints").openCursor();
      cursor.onsuccess = () => {
        const at = cursor.result;
        if (at === null) return;
        try {
          const value: unknown = at.value;
          if (typeof value === "object" && value !== null && "kind" in value && value.kind === "every-32") {
            at.delete();
            removed += 1;
          }
          at.continue();
        } catch (error) {
          fail(storageError(error));
        }
      };
    }, () => removed);
  }

  async estimate(): Promise<StorageEstimate> {
    const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
    if (storage === undefined || typeof storage.estimate !== "function") return { usage: null, quota: null };
    const result = await storage.estimate();
    return { usage: result.usage ?? null, quota: result.quota ?? null };
  }

  close(): void {
    this.db.close();
  }
}

function keyText(value: unknown, field: string, index: number): string {
  if (typeof value === "object" && value !== null && field in value) {
    const key: unknown = (value as Record<string, unknown>)[field];
    if (typeof key === "string") return key;
  }
  return `#${String(index)}`;
}

/** Names of every object store in the schema, for tests that inspect a real database. */
export const OBJECT_STORES: readonly StoreName[] = STORE_NAMES;
