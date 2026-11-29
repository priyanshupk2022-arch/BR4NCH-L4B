/**
 * Practice, Daily first-attempt and exposure ledger (03 §4 `practice`, §5 "Entry and consent",
 * 06b §4 "Practice and Daily"). Pure: callers pass the current records and receive the records
 * to write inside the same transaction as the decision or root that caused them.
 */
import type { Seat } from "../contracts/scenario.ts";
import type { DailyLedger, ExposureLedger, PracticeRecord, SeatLedger } from "./journal.ts";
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

export function seatHistory(ledger: Ledger, seat: Seat): SeatLedger["finished"] {
  const found = ledger.get(practiceKey("seat", seat));
  return found?.kind === "seat" ? found.finished : [];
}
