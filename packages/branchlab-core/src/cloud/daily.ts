/**
 * Daily identity shared by the browser, the Edge verifier and the cohort table (03 §5 "Daily
 * identity", 04 §7). Pure: the UTC date enters as a string from the caller's clock adapter.
 */
import { hashJson, jcsBytes, sha256 } from "../contracts/canonical.ts";
import { ENGINE_VERSION, RULES_DIGEST } from "../engine/rules.ts";

export interface EditionSide {
  readonly contentHash: string;
  readonly generatorVersion: string;
  readonly rubricVersion: string;
}

export interface OrderedStart {
  readonly id: string;
  readonly seed: string;
}

/** Digest of the immutable daily edition: pair, ordered starts, both content hashes and the rules tuple. */
export function editionDigest(incidentId: string, starts: readonly OrderedStart[], ops: EditionSide, talk: EditionSide): string {
  return hashJson([
    "branchlab-daily-edition-v1",
    incidentId,
    starts.map((s) => [s.id, s.seed]),
    [ops.contentHash, talk.contentHash],
    ENGINE_VERSION,
    RULES_DIGEST,
    ops.generatorVersion,
    ops.rubricVersion,
    "standard",
    "standard",
  ]);
}

/** 04 §7: first four SHA-256 bytes of JCS ["branchlab-daily-v1", editionDigest, date], big-endian, mod n. */
export function dailyIndex(edition: string, date: string, n: number): number {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError("a daily edition needs at least one start");
  const d = sha256(jcsBytes(["branchlab-daily-v1", edition, date]));
  const word = ((d[0] ?? 0) * 2 ** 24) + ((d[1] ?? 0) << 16) + ((d[2] ?? 0) << 8) + (d[3] ?? 0);
  return word % n;
}

const DATE = /^([0-9]{4})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

/** Strict `YYYY-MM-DD` that names a real proleptic Gregorian day. */
export function isUtcDate(value: string): boolean {
  const m = DATE.exec(value);
  if (m === null) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1] ?? 0;
  return d <= days;
}

/** The UTC day before `date` (both `YYYY-MM-DD`), by integer calendar arithmetic. */
export function previousUtcDate(date: string): string {
  if (!isUtcDate(date)) throw new RangeError(`not a UTC date: ${date}`);
  let y = Number(date.slice(0, 4));
  let m = Number(date.slice(5, 7));
  let d = Number(date.slice(8, 10)) - 1;
  if (d === 0) {
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    d = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 31;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
