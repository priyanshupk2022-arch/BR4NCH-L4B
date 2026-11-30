/**
 * Practice, Daily first-attempt and exposure ledger (03 §4 `practice`, §5 "Entry and consent",
 * 06b §4 "Practice and Daily"). Pure: callers pass the current records and receive the records
 * to write inside the same transaction as the decision or root that caused them.
 */
import type { Seat } from "../contracts/scenario.ts";
import type { DailyLedger, ExposureLedger, MeasureLedger, PracticeRecord, SeatLedger } from "./journal.ts";
import { practiceKey } from "./journal.ts";

export type Ledger = ReadonlyMap<string, PracticeRecord>;

export function ledgerOf(records: readonly PracticeRecord[]): Map<string, PracticeRecord> {
  return new Map(records.map((r) => [r.key, r]));
}

export function dailyLedger(ledger: Ledger, date: string, seat: Seat): DailyLedger | undefined {
  const found = ledger.get(practiceKey("daily", date, seat));
  return found?.kind === "daily" ? found : undefined;
}

export function exposure(ledger: Ledger, contentHash: string, seed: string): ExposureLedger | undefined {
  const found = ledger.get(practiceKey("exposure", contentHash, seed));
  return found?.kind === "exposure" ? found : undefined;
}

/** The first Daily entry for a date and seat, recorded before play is accepted. Null when one already exists. */
export function firstDailyEntry(ledger: Ledger, date: string, seat: Seat, edition: string, runId: string, exposed: boolean): DailyLedger | null {
  if (dailyLedger(ledger, date, seat) !== undefined) return null;
  return { format: 1, key: practiceKey("daily", date, seat), kind: "daily", date, seat, edition, firstRunId: runId, completed: false, outcome: null, exposed };
}

/** Records written when a run finishes: the seat's practice history and, for a first Daily attempt, its completion. */
export function finishRecords(ledger: Ledger, run: { readonly runId: string; readonly seat: Seat; readonly seed: string; readonly dailyDate: string | null }, outcome: string, tick: number): PracticeRecord[] {
  const out: PracticeRecord[] = [];
  const key = practiceKey("seat", run.seat);
  const prior = ledger.get(key);
  const finished = prior?.kind === "seat" ? prior.finished.filter((f) => f.runId !== run.runId) : [];
  const seatRecord: SeatLedger = { format: 1, key, kind: "seat", seat: run.seat, finished: [...finished, { runId: run.runId, seed: run.seed, outcome, tick }].slice(-4096) };
  out.push(seatRecord);
  if (run.dailyDate !== null) {
    const daily = dailyLedger(ledger, run.dailyDate, run.seat);
    if (daily !== undefined && daily.firstRunId === run.runId && !daily.completed) out.push({ ...daily, completed: true, outcome });
  }
  return out;
}

/**
 * Known exposure for one case and seed, recorded before the solution is shown. Open first Daily
 * attempts on that seed lose eligibility; an already completed first result keeps it.
 */
export function exposureRecords(ledger: Ledger, contentHash: string, seed: string, via: ExposureLedger["via"], at: number, dailyRuns: readonly { readonly runId: string; readonly seed: string }[]): PracticeRecord[] {
  const out: PracticeRecord[] = [];
  if (exposure(ledger, contentHash, seed) === undefined) {
    out.push({ format: 1, key: practiceKey("exposure", contentHash, seed), kind: "exposure", contentHash, seed, via, firstAt: at });
  }
  for (const record of ledger.values()) {
    if (record.kind !== "daily" || record.completed || record.exposed) continue;
    if (dailyRuns.some((r) => r.runId === record.firstRunId && r.seed === seed)) out.push({ ...record, exposed: true });
  }
  return out;
}

export type DailyState = "first-attempt" | "resume-first-attempt" | "completed" | "solution-seen";

export function dailyState(ledger: Ledger, date: string, seat: Seat): DailyState {
  const daily = dailyLedger(ledger, date, seat);
  if (daily === undefined) return "first-attempt";
  if (daily.completed) return "completed";
  if (daily.exposed) return "solution-seen";
  return "resume-first-attempt";
}

/** The measure record of one finished branch (written with its finish decision). */
export function measureRecord(m: Omit<MeasureLedger, "format" | "key" | "kind">): MeasureLedger {
  return { format: 1, key: practiceKey("measure", m.runId, m.branchId), kind: "measure", ...m };
}

/** A seat outcome that earns Responder (04 §6): Ops restored, TalkTrack verified close or responsible handoff. */
export function qualifies(seat: Seat, outcome: string): boolean {
  return seat === "ops" ? outcome === "restored" : outcome === "verified-close" || outcome === "responsible-handoff";
}

export interface PracticeSummary {
  readonly seat: Seat;
  readonly incidentId: string;
  /** "ttr" on OpsArena, "first-update" on TalkTrack (04 §6 typed measures). */
  readonly metric: "ttr" | "first-update";
  /** Finished branches of this incident in this seat on this device. */
  readonly runs: number;
  /** Runs with a value for the metric, and their mean in ms (null for none). Never an elapsed-time substitute. */
  readonly withValue: number;
  readonly without: number;
  readonly meanMs: number | null;
  readonly values: readonly { readonly runId: string; readonly branchId: string; readonly seed: string; readonly ms: number | null; readonly outcome: string }[];
  readonly responder: { readonly earned: boolean; readonly by: { readonly seed: string; readonly outcome: string } | null };
  readonly investigator: { readonly earned: boolean; readonly seeds: readonly string[]; readonly remaining: number };
}

const TICK = 30_000;

/**
 * Local practice measures for one incident and seat (06a S5 "Practice and Daily", AC-26). The mean
 * covers only runs with a value; unresolved runs are counted separately, never as zero. Rank keys
 * on the distinct (incident, seed, seat) of reviewed cases, so a repeated seed adds nothing.
 */
export function practiceSummary(ledger: Ledger, seat: Seat, incidentId: string): PracticeSummary {
  const all = [...ledger.values()].filter((r): r is MeasureLedger => r.kind === "measure" && r.seat === seat);
  const mine = all.filter((r) => r.incidentId === incidentId).sort((a, b) => a.finishedAt - b.finishedAt || (a.key < b.key ? -1 : 1));
  const metric = seat === "ops" ? "ttr" : "first-update";
  const valueOf = (r: MeasureLedger): number | null => {
    const ticks = metric === "ttr" ? r.ttrTicks : r.firstUpdateTicks;
    return ticks === null ? null : ticks * TICK;
  };
  const values = mine.map((r) => ({ runId: r.runId, branchId: r.branchId, seed: r.seed, ms: valueOf(r), outcome: r.outcome }));
  const present = values.flatMap((v) => (v.ms === null ? [] : [v.ms]));
  const meanMs = present.length === 0 ? null : Math.round(present.reduce((a, b) => a + b, 0) / present.length);
  const reviewed = all.filter((r) => r.reviewed);
  const first = reviewed.slice().sort((a, b) => a.finishedAt - b.finishedAt).find((r) => qualifies(seat, r.outcome));
  const seeds = new Set<string>();
  for (const r of reviewed) if (r.verifiedCause) seeds.add(`${r.incidentId}|${r.seed}`);
  const distinct = [...seeds].sort();
  const earnedInvestigator = first !== undefined && distinct.length >= 2;
  return {
    seat, incidentId, metric, runs: mine.length, withValue: present.length, without: mine.length - present.length, meanMs, values,
    responder: { earned: first !== undefined, by: first === undefined ? null : { seed: first.seed, outcome: first.outcome } },
    investigator: { earned: earnedInvestigator, seeds: distinct.map((k) => k.split("|")[1] ?? k), remaining: Math.max(0, 2 - distinct.length) },
  };
}

export function seatHistory(ledger: Ledger, seat: Seat): SeatLedger["finished"] {
  const found = ledger.get(practiceKey("seat", seat));
  return found?.kind === "seat" ? found.finished : [];
}
