export const ARCHIVE_BUDGET_BYTES: number;
export const RETENTION_DAYS: number;
export class ArchiveError extends Error {}
export interface ArchiveFile { path: string; sha256: string; bytes: number }
export interface ArchiveEdition {
  edition: string;
  buildId: string;
  engineVersion: string;
  rulesDigest: string;
  scenarios: { scenarioId: string; scenarioVersion: string; seat: string; contentHash: string }[];
  replacedAt: string | null;
  retiresAfter: string | null;
  latestSeat: { ops: string; talk: string };
  files: ArchiveFile[];
}
export function dedupedBytes(files: readonly { sha256: string; bytes: number }[]): number;
export function checkArchiveBudget(editions: readonly ArchiveEdition[], budget?: number): number;
export function mayRetire(edition: Pick<ArchiveEdition, "replacedAt">, nowMs: number): boolean;
export function retire(editions: readonly ArchiveEdition[], requested: readonly string[], nowMs: number): ArchiveEdition[];
export function currentEdition(manifest: unknown, engine: { engineVersion: string; rulesDigest: string }): ArchiveEdition;
export function writeArchive(dist: string, manifest: unknown, engine: { engineVersion: string; rulesDigest: string }, retained?: readonly ArchiveEdition[]): unknown;
export function verifierManifest(root: string, scenarios: readonly { path: string; contentHash: string }[], reviewed: boolean): { format: string; version: number; files: string[]; contentHashes: string[]; reviewed: boolean; label: string };
export function readJson(path: string): unknown;
