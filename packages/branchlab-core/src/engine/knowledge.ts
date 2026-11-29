/**
 * Information frontier (04 §5): what a seat has read, freshness and supersession.
 */
import type { Id, Seat } from "../contracts/scenario.ts";
import type { CompiledScenario } from "./model.ts";
import { keyCmp, keyEq, seatReads } from "./state.ts";
import type { Key, ObservationRecord, RunState } from "./state.ts";

/** Derived lookup index. It is rebuilt from the canonical log and never enters a digest. */
const recordIndex = new WeakMap<readonly ObservationRecord[], { size: number; map: Map<string, ObservationRecord> }>();

export function keyString(k: Key): string {
  return `${String(k[0])},${String(k[1])},${String(k[2])},${String(k[3])}`;
}

export function findRecord(s: RunState, key: Key): ObservationRecord | undefined {
  let entry = recordIndex.get(s.observations);
  if (entry === undefined || entry.size !== s.observations.length) {
    const map = new Map<string, ObservationRecord>();
    for (const rec of s.observations) map.set(keyString(rec.key), rec);
    entry = { size: s.observations.length, map };
    recordIndex.set(s.observations, entry);
  }
  return entry.map.get(keyString(key));
}

export function hasRead(s: RunState, seat: Seat, key: Key): boolean {
  for (const k of seatReads(s, seat)) if (keyEq(k, key)) return true;
  return false;
}

export function isFresh(rec: ObservationRecord, tick: number): boolean {
  return rec.sampleTick <= tick && tick <= rec.expiryTick;
}

/**
 * A read record is superseded when the seat has read a later sample of the same observation
 * channel of at least equal quality (a later attributed report never supersedes a verified reading).
 */
export function isSuperseded(c: CompiledScenario, s: RunState, seat: Seat, rec: ObservationRecord): boolean {
  const def = c.observations.get(rec.obs);
  for (const k of seatReads(s, seat)) {
    const other = findRecord(s, k);
    if (other === undefined || keyEq(other.key, rec.key)) continue;
    const sameChannel = other.obs === rec.obs || (def !== undefined && JSON.stringify(c.observations.get(other.obs)?.channel) === JSON.stringify(def.channel));
    if (!sameChannel) continue;
    if (other.quality === "report" && rec.quality === "verified") continue;
    // A different observation sampled at the same tick is a concurrent reading, not a later
    // one (05 §4: Support's report and its intake receipt both stand at tick 4).
    if (other.sampleTick > rec.sampleTick || (other.sampleTick === rec.sampleTick && other.obs === rec.obs && keyCmp(other.key, rec.key) > 0)) return true;
  }
  return false;
}

/** Valid evidence for a seat at a tick: read, fresh and not superseded. */
export function isValidEvidence(c: CompiledScenario, s: RunState, seat: Seat, rec: ObservationRecord, tick: number): boolean {
  return hasRead(s, seat, rec.key) && isFresh(rec, tick) && !isSuperseded(c, s, seat, rec);
}

/** Latest read, fresh, non-superseded record of an observation for a seat. */
export function latestValid(c: CompiledScenario, s: RunState, seat: Seat, obs: Id, tick: number): ObservationRecord | undefined {
  let best: ObservationRecord | undefined;
  for (const k of seatReads(s, seat)) {
    const rec = findRecord(s, k);
    if (rec === undefined || rec.obs !== obs) continue;
    if (!isValidEvidence(c, s, seat, rec, tick)) continue;
    if (best === undefined || keyCmp(rec.key, best.key) > 0) best = rec;
  }
  return best;
}

/** Latest read record of an observation (any freshness), used by authored `["latest",obs]` selectors. */
export function latestRead(s: RunState, seat: Seat, obs: Id): ObservationRecord | undefined {
  let best: ObservationRecord | undefined;
  for (const k of seatReads(s, seat)) {
    const rec = findRecord(s, k);
    if (rec === undefined || rec.obs !== obs) continue;
    if (best === undefined || keyCmp(rec.key, best.key) > 0) best = rec;
  }
  return best;
}

export function readKeysSorted(keys: readonly Key[]): Key[] {
  return [...keys].sort(keyCmp);
}
