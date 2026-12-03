/**
 * Optional verified community comparison (03 §5 "Entry and consent", "Read contract"; 06a S5).
 * Submission happens only after the player previews the exact structured replay and cohort and
 * elects to submit. Reads return aggregates only. The view below 30 non-null values shows the
 * count, and at 30 the median and, for a verified player, their own percentile.
 */
import type { CohortTuple } from "../cloud/attempt.ts";
import { COMMUNITY_MINIMUM } from "../cloud/limits.ts";
import { decodeUtf8Strict } from "../contracts/canonical.ts";
import type { Seat } from "../contracts/scenario.ts";
import { formatHalfUp } from "../engine/arith.ts";
import type { CapabilityBreaker, ServiceOutcome } from "./breaker.ts";
import { ServiceError } from "./breaker.ts";
import { exchangeJson } from "./http.ts";
import type { Endpoint, FetchLike } from "./http.ts";

export type Metric = "ttr" | "first-update";

export interface Aggregate {
  readonly count: number;
  readonly sufficient: boolean;
  readonly metric: Metric;
  readonly unresolved: number;
  readonly attempts: number;
  readonly window: string | null;
  readonly seat: Seat | null;
  readonly median: number | null;
  readonly companions: { readonly failedOrders: number; readonly featureLossMs: number } | { readonly kept: number; readonly missed: number } | null;
  readonly own: { readonly value: number; readonly atLeast: number } | null;
}

export interface AttemptReceipt {
  readonly attemptId: string;
  readonly replayed: boolean;
  readonly verifiedAt: string;
  readonly replayDigest: string;
  readonly metrics: { readonly outcome: string; readonly ttrMs: number | null; readonly firstUpdateMs: number | null };
}

const num = (v: unknown): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new ServiceError("an aggregate field is malformed");
  return v;
};

export function aggregateOf(body: unknown): Aggregate {
  const a = typeof body === "object" && body !== null && "aggregate" in body ? body.aggregate : null;
  if (typeof a !== "object" || a === null) throw new ServiceError("the aggregate is malformed");
  const o = a as Record<string, unknown>;
  const metric = o["metric"];
  if (metric !== "ttr" && metric !== "first-update") throw new ServiceError("the aggregate metric is malformed");
  const sufficient = o["sufficient"] === true;
  const count = num(o["count"]);
  if (sufficient !== count >= COMMUNITY_MINIMUM) throw new ServiceError("the aggregate sample flag disagrees with its count");
  const seat = o["seat"] === "ops" || o["seat"] === "talk" ? o["seat"] : null;
  const c = o["companions"];
  let companions: Aggregate["companions"] = null;
  if (typeof c === "object" && c !== null) {
    const cc = c as Record<string, unknown>;
    companions = "failedOrders" in cc ? { failedOrders: num(cc["failedOrders"]), featureLossMs: num(cc["featureLossMs"]) } : { kept: num(cc["kept"]), missed: num(cc["missed"]) };
  }
  const own = o["own"];
  return {
    count, sufficient, metric, unresolved: num(o["unresolved"]), attempts: num(o["attempts"]), window: typeof o["window"] === "string" ? o["window"] : null, seat,
    median: sufficient ? num(o["median"]) : null, companions: sufficient ? companions : null,
    own: sufficient && typeof own === "object" && own !== null ? { value: num((own as Record<string, unknown>)["value"]), atLeast: num((own as Record<string, unknown>)["atLeast"]) } : null,
  };
}

function receiptOf(body: unknown): { readonly receipt: AttemptReceipt; readonly aggregate: Aggregate } {
  const r = typeof body === "object" && body !== null && "receipt" in body ? body.receipt : null;
  if (typeof r !== "object" || r === null) throw new ServiceError("the verification receipt is malformed");
  const o = r as Record<string, unknown>;
  const m = o["metrics"] as Record<string, unknown> | undefined;
  if (typeof o["attemptId"] !== "string" || typeof o["verifiedAt"] !== "string" || typeof o["replayDigest"] !== "string" || typeof o["replayed"] !== "boolean" || m === undefined || typeof m["outcome"] !== "string") throw new ServiceError("the verification receipt is malformed");
  const t = m["ttrMs"];
  const f = m["firstUpdateMs"];
  return {
    receipt: { attemptId: o["attemptId"], replayed: o["replayed"], verifiedAt: o["verifiedAt"], replayDigest: o["replayDigest"], metrics: { outcome: m["outcome"], ttrMs: typeof t === "number" ? t : null, firstUpdateMs: typeof f === "number" ? f : null } },
    aggregate: aggregateOf(body),
  };
}

export class Benchmarks {
  constructor(
    readonly reads: CapabilityBreaker,
    readonly verifier: CapabilityBreaker,
    private readonly read: Endpoint | null,
    private readonly verify: Endpoint | null,
    private readonly fetchImpl: FetchLike,
    private readonly installSecret: () => string,
  ) {}

  aggregate(cohort: CohortTuple, metric: Metric, own: boolean, manual: boolean): Promise<ServiceOutcome<Aggregate>> {
    const endpoint = this.read;
    if (endpoint === null) return Promise.resolve({ kind: "unconfigured" });
    return this.reads.run(manual, exchangeJson(this.fetchImpl, endpoint, this.installSecret(), JSON.stringify({ op: "aggregate", cohort, metric, own })), aggregateOf);
  }

  /** Submit the consented attempt bytes exactly as previewed. Only an explicit choice calls this. */
  submit(attemptBytes: Uint8Array): Promise<ServiceOutcome<{ readonly receipt: AttemptReceipt; readonly aggregate: Aggregate }>> {
    const endpoint = this.verify;
    if (endpoint === null) return Promise.resolve({ kind: "unconfigured" });
    return this.verifier.run(true, exchangeJson(this.fetchImpl, endpoint, this.installSecret(), decodeUtf8Strict(attemptBytes)), receiptOf);
  }
}

/** A median of integers is an integer or the midpoint of two, so at most one decimal (.5). */
function medianCount(x: number): string {
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

export function clockMs(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${String(Math.floor(total / 60))}:${String(total % 60).padStart(2, "0")}`;
}

export interface CommunityLine {
  readonly heading: string;
  readonly lines: readonly string[];
}

/** 06a S5 copy for one aggregate. Percentile is `100 × count(time ≥ own) / N`, ties included, half-up. */
export function communityLines(a: Aggregate, seat: Seat): CommunityLine {
  const what = a.metric === "ttr" ? "time to restore" : "time to first delivered update";
  const window = a.window === null ? "" : ` · UTC ${a.window}`;
  const unresolved = `${String(a.unresolved)} unresolved`;
  if (!a.sufficient || a.median === null) {
    return { heading: `Community comparison needs ${String(COMMUNITY_MINIMUM)} verified attempts · ${String(a.count)} available`, lines: [`${seat === "ops" ? "OpsArena" : "TalkTrack"} ${what}${window} · ${unresolved}`] };
  }
  const lines = [`Median ${what} ${clockMs(a.median)} over ${String(a.count)} verified attempts${window} · ${seat === "ops" ? "OpsArena" : "TalkTrack"} · minutes:seconds · ${unresolved}`];
  const c = a.companions;
  if (c !== null && "failedOrders" in c) lines.push(`Same attempts · median ${medianCount(c.failedOrders)} failed orders · median feature loss ${clockMs(c.featureLossMs)}`);
  if (c !== null && "kept" in c) lines.push(`Same attempts · median ${medianCount(c.kept)} kept and ${medianCount(c.missed)} missed commitments`);
  if (a.own !== null) {
    const pct = formatHalfUp(100 * a.own.atLeast, a.count, 0);
    lines.push(`Your verified ${what} ${clockMs(a.own.value)} · as fast as or faster than ${pct}% of verified attempts`);
  }
  return { heading: `Community comparison · ${String(a.count)} verified attempts`, lines };
}
