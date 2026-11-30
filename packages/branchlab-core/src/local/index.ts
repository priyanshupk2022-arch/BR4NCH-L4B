/**
 * Local-first persistence: journal records and chain checks, the IndexedDB and in-memory
 * stores, migration, the portable tree envelope and the practice ledger (03 §§4, 6).
 * Everything except `indexeddb.ts` is pure.
 */
export * from "./journal.ts";
export { MemoryStore } from "./memory.ts";
export { DB_VERSION, IndexedDbStore, OBJECT_STORES, databaseName, openIndexedDb, storageError } from "./indexeddb.ts";
export { MIGRATIONS, copyValidateSwitch, dumpDigest, dumpStore, validateDump } from "./migrate.ts";
export type { DumpedRun, Migration, MigrationReport, StoreDump } from "./migrate.ts";
export * from "./portable.ts";
export * from "./practice.ts";
export * from "./capsule.ts";
export * from "./return.ts";
