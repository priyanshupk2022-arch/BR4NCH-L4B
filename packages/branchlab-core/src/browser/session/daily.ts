/**
 * Daily Seeded Outage selection (04 §7 step 4, 03 §5 "Daily identity"). The UTC calendar day
 * enters through `utcDateOf`, the only place a host clock is read. The edition digest pins the
 * connected pair; the literal seed is chosen from the pair's starts in ASCII ID order before the
 * seat, so both seats share it. A run records its date and edition in its start tuple and stays
 * pinned to them through midnight.
 */
import { hashJson, jcsBytes, sha256 } from "../../contracts/canonical.ts";
import type { Seat } from "../../contracts/scenario.ts";
import { ENGINE_VERSION, RULES_DIGEST } from "../../engine/rules.ts";
import type { CatalogueItem } from "../catalogue.ts";

export interface DailyPair {
  readonly incidentId: string;
  readonly ops: CatalogueItem;
  readonly talk: CatalogueItem;
  /** Both seat files' practitioner review status. Unreviewed content backs a local rehearsal only. */
  readonly reviewed: boolean;
  readonly starts: readonly { readonly id: string; readonly seed: string }[];
  readonly editionDigest: string;
}

export interface DailyChoice {
  readonly date: string;
  readonly pair: DailyPair;
  readonly index: number;
  readonly startId: string;
  readonly seed: string;
  readonly label: string;
}

/** `YYYY-MM-DD` of the UTC calendar day containing `epochMs`. */
export function utcDateOf(epochMs: number): string {
  const d = new Date(epochMs);
  const y = String(d.getUTCFullYear()).padStart(4, "0");
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function ascii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Digest of the immutable daily edition: pair, ordered starts, both content hashes and the rules tuple. */
export function dailyEditionDigest(incidentId: string, starts: readonly { readonly id: string; readonly seed: string }[], ops: CatalogueItem, talk: CatalogueItem): string {
  return hashJson([
    "branchlab-daily-edition-v1",
    incidentId,
    starts.map((s) => [s.id, s.seed]),
    [ops.contentHash, talk.contentHash],
    ENGINE_VERSION,
    RULES_DIGEST,
    ops.compiled.doc.generatorVersion,
    ops.compiled.doc.rubricVersion,
    "standard",
    "standard",
  ]);
}

/** 04 §7: first four SHA-256 bytes of JCS ["branchlab-daily-v1", editionDigest, date], big-endian, mod n. */
export function dailyIndex(editionDigest: string, date: string, n: number): number {
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError("a daily edition needs at least one start");
  const d = sha256(jcsBytes(["branchlab-daily-v1", editionDigest, date]));
  const word = ((d[0] ?? 0) * 2 ** 24) + ((d[1] ?? 0) << 16) + ((d[2] ?? 0) << 8) + (d[3] ?? 0);
  return word % n;
}

/**
 * The connected pair for the Daily: the first incident (ASCII order) that has exactly one admitted
 * file per seat with equal pair hashes and identical start lists.
 */
export function findDailyPair(items: readonly CatalogueItem[], reviewed: (item: CatalogueItem) => boolean): DailyPair | null {
  const incidents = [...new Set(items.map((i) => i.incidentId))].sort(ascii);
  for (const incidentId of incidents) {
    const ops = items.filter((i) => i.incidentId === incidentId && i.seat === "ops");
    const talk = items.filter((i) => i.incidentId === incidentId && i.seat === "talk");
    const o = ops[0];
    const t = talk[0];
    if (ops.length !== 1 || talk.length !== 1 || o === undefined || t === undefined || o.pairHash !== t.pairHash) continue;
    const starts = [...o.starts].map((s) => ({ id: s.id, seed: s.seed })).sort((a, b) => ascii(a.id, b.id));
    const same = starts.length === t.starts.length && starts.every((s) => t.starts.some((x) => x.id === s.id && x.seed === s.seed));
    if (!same || starts.length === 0) continue;
    return { incidentId, ops: o, talk: t, reviewed: reviewed(o) && reviewed(t), starts, editionDigest: dailyEditionDigest(incidentId, starts, o, t) };
  }
  return null;
}

export function chooseDaily(pair: DailyPair, date: string): DailyChoice {
  const index = dailyIndex(pair.editionDigest, date, pair.starts.length);
  const start = pair.starts[index];
  if (start === undefined) throw new RangeError("daily index outside the start list");
  return { date, pair, index, startId: start.id, seed: start.seed, label: pair.reviewed ? "Daily" : "Local rehearsal Daily" };
}

export function dailyItem(pair: DailyPair, seat: Seat): CatalogueItem {
  return seat === "ops" ? pair.ops : pair.talk;
}
