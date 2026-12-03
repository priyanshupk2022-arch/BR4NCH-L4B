/**
 * Compatibility archive and retention policy (03 §6 "Retention contract", 07 V5 §5). Pure rules
 * plus a writer used by `npm run build`:
 *  - superseded majors stay playable at least 180 days after their replacement's public release;
 *    a past-due runner may stay, and nothing unexpired is ever pruned to make room;
 *  - published compatibility artifacts are budgeted at 64 MiB after deduplication by digest;
 *    a release one byte over fails;
 *  - the manifest names each edition's version tuple, digests, retirement date and latest
 *    equivalent seat, so a reader can show a retired edition's summary and a labelled fresh start.
 * Dates are injected; the build writes none, so build IDs stay reproducible.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export const ARCHIVE_BUDGET_BYTES = 64 * 1024 * 1024;
export const RETENTION_DAYS = 180;
const DAY_MS = 86_400_000;

export class ArchiveError extends Error {}

/** Deduplicated size of a set of `{ sha256, bytes }` files. */
export function dedupedBytes(files) {
  const seen = new Map();
  for (const f of files) {
    const prior = seen.get(f.sha256);
    if (prior !== undefined && prior !== f.bytes) throw new ArchiveError(`digest ${f.sha256} names two sizes`);
    seen.set(f.sha256, f.bytes);
  }
  let total = 0;
  for (const b of seen.values()) total += b;
  return total;
}

/** Refuse a release over budget. Never prunes: the caller must reduce the build or retire due editions. */
export function checkArchiveBudget(editions, budget = ARCHIVE_BUDGET_BYTES) {
  const used = dedupedBytes(editions.flatMap((e) => e.files));
  if (used > budget) throw new ArchiveError(`compatibility archive is ${String(used)} bytes after deduplication, over the ${String(budget)}-byte budget; reduce the build (unexpired editions are never pruned)`);
  return used;
}

/** Day count between two instants (ms), floored. */
function days(fromMs, toMs) {
  return Math.floor((toMs - fromMs) / DAY_MS);
}

/** A superseded edition may retire only after the minimum interval from its replacement's public release. */
export function mayRetire(edition, nowMs) {
  if (edition.replacedAt === null) return false;
  return days(Date.parse(edition.replacedAt), nowMs) >= RETENTION_DAYS;
}

/** Retire exactly the requested editions, refusing any that are not yet due. Past-due editions may stay. */
export function retire(editions, requested, nowMs) {
  for (const id of requested) {
    const e = editions.find((x) => x.edition === id);
    if (e === undefined) throw new ArchiveError(`unknown edition ${id}`);
    if (!mayRetire(e, nowMs)) throw new ArchiveError(`edition ${id} is protected until ${RETENTION_DAYS} days after its replacement's release`);
  }
  return editions.filter((e) => !requested.includes(e.edition));
}

/** The archive entry for the edition just built. */
export function currentEdition(manifest, engine) {
  const files = manifest.files.filter((f) => f.path.startsWith("assets/") || f.path === "offline/branchlab.html" || f.path === "sw.js");
  return {
    edition: manifest.edition,
    buildId: manifest.buildId,
    engineVersion: engine.engineVersion,
    rulesDigest: engine.rulesDigest,
    scenarios: manifest.scenarios.map((s) => ({ scenarioId: s.scenarioId, scenarioVersion: s.scenarioVersion, seat: s.seat, contentHash: s.contentHash })),
    replacedAt: null,
    retiresAfter: null,
    latestSeat: { ops: "#/seat/opsarena", talk: "#/seat/talktrack" },
    files: files.map((f) => ({ path: f.path, sha256: f.sha256, bytes: f.bytes })),
  };
}

export function writeArchive(dist, manifest, engine, retained = []) {
  const editions = [currentEdition(manifest, engine), ...retained];
  const used = checkArchiveBudget(editions);
  const archive = { schema: 1, budgetBytes: ARCHIVE_BUDGET_BYTES, usedBytes: used, retentionDays: RETENTION_DAYS, editions };
  writeFileSync(join(dist, "archive-manifest.json"), `${JSON.stringify(archive, null, 2)}\n`);
  return archive;
}

/**
 * The verifier deployment's pinned edition (03 §5 step 2): the two flagship files and their review
 * state from the release registry. Unreviewed content has no official cohort.
 */
export function verifierManifest(root, scenarios, reviewed) {
  const manifestDir = join(root, "supabase", "functions", "verify");
  return {
    format: "branchlab-verifier-edition",
    version: 1,
    files: scenarios.map((s) => relative(manifestDir, join(root, s.path)).split("\\").join("/")),
    contentHashes: scenarios.map((s) => s.contentHash),
    reviewed,
    label: reviewed ? "official" : "unreviewed · no official cohort",
  };
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
