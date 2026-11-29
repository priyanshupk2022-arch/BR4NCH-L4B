/**
 * Customer traffic law for one 30-second interval (04 §3). Pure integer arithmetic.
 */
import { addSafe, belowBp, bp, ceilDiv, floorDiv, mulFloorDiv } from "./arith.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import type { FlowLedger, FlowRow } from "./state.ts";

export interface FlowParams {
  readonly offers: number;
  readonly gate: number;
  readonly workers: number;
  readonly warmWorkers: number;
  readonly slotsPerWorker: number;
  readonly connections: number;
  readonly holdMs: number;
  readonly bypassHoldMs: number;
  readonly setupSlots: number;
  readonly queueCap: number;
  readonly retryCap: number;
  readonly gain: number;
  readonly qGain: number;
  readonly herd: number;
  readonly offline: number;
  readonly featureOff: number;
  readonly baseMs: number;
  readonly timeoutMs: number;
  readonly slaLatencyMs: number;
  readonly fanoutDiv: number;
  readonly orderCents: number;
  readonly featureCents: number;
}

export interface IntervalCounts {
  readonly A: number;
  readonly L: number;
  readonly J: number;
  readonly R: number;
  readonly C: number;
  readonly P0: number;
  readonly tax: number;
  readonly P: number;
  readonly K: number;
  readonly D: number;
  readonly W: number;
  readonly Q: number;
  readonly X: number;
  readonly F: number;
  readonly U: number;
  readonly timeouts: number;
}

/** The scalar law. prevX = previous uncontrolled original failures, prevQ = previous closing backlog. */
export function intervalCounts(p: FlowParams, prevX: number, prevQ: number): IntervalCounts {
  const A = p.offers;
  const L = mulFloorDiv(A, p.gate, 10000);
  const J = A - L;
  const R = Math.min(p.retryCap, mulFloorDiv(p.gain, prevX, 10000) + mulFloorDiv(p.qGain, prevQ, 10000) + p.herd);
  const C = p.workers * p.slotsPerWorker;
  const hold = p.featureOff === 1 ? p.bypassHoldMs : p.holdMs;
  if (hold <= 0) throw new EngineFault("zeroDivisor", "hold time must be positive", { hold });
  const P0 = floorDiv(p.connections * 30000, hold);
  const tax = Math.min(P0, Math.max(0, p.workers - p.warmWorkers) * p.setupSlots);
  const P = p.offline === 1 ? 0 : P0 - tax;
  const K = Math.min(C, P);
  const D = Math.min(prevQ + L, Math.max(0, K - R));
  const W = prevQ + L - D;
  const Q = Math.min(p.queueCap, W);
  const X = W - Q;
  const F = J + X;
  const U = Math.min(prevQ + L + R, K);
  const timeouts = Math.max(0, R - K);
  if (prevQ + A !== D + F + Q) {
    throw new EngineFault("invariant", "flow conservation Q+A=D+F+Q' violated", { prevQ, A, D, F, Q });
  }
  return { A, L, J, R, C, P0, tax, P, K, D, W, Q, X, F, U, timeouts };
}

export function latencyMs(p: FlowParams, n: IntervalCounts, prevQ: number): number | null {
  const demand = prevQ + n.L + n.R;
  if (demand === 0) return null;
  if (n.K === 0) return p.timeoutMs;
  return Math.min(p.timeoutMs, p.baseMs + ceilDiv(30000 * ceilDiv(95 * n.W, 100), n.K));
}

function markRange(bits: number[], size: number, start: number, count: number, meter?: Meter): void {
  if (count <= 0) return;
  const n = Math.min(count, size);
  meter?.burn(Math.ceil(n / 32));
  let subject = ((start % size) + size) % size;
  for (let i = 0; i < n; i += 1) {
    const word = subject >>> 5;
    bits[word] = ((bits[word] ?? 0) | (1 << (subject & 31))) >>> 0;
    subject += 1;
    if (subject === size) subject = 0;
  }
}

export function popcount(bits: readonly number[]): number {
  let total = 0;
  for (const w of bits) {
    let x = w >>> 0;
    while (x !== 0) {
      x &= x - 1;
      total += 1;
    }
  }
  return total;
}

export interface IntervalContext {
  readonly tick: number;
  readonly epoch: number;
  readonly populationSize: number;
  readonly failLimitBp: number;
  readonly meter: Meter | undefined;
}

/**
 * Integrate one interval into a mutable ledger draft and return the stamped row.
 * Originals are ordered by ordinal; refusals are the final J of this tick's offers.
 */
export function integrateLedger(ledger: FlowLedger, p: FlowParams, ctx: IntervalContext): FlowRow {
  const prev = ledger.row;
  const prevX = prev === null ? priorFailedOf(ledger) : prev.overflow;
  const prevQ = ledger.fifo.reduce((sum, [, , count]) => sum + count, 0);
  const n = intervalCounts(p, prevX, prevQ);
  ctx.meter?.burn(ledger.fifo.length + 4);

  const firstOrdinal = ledger.nextOrdinal;
  // Serve FIFO, older cohorts first.
  let toServe = n.D;
  const remaining: [number, number, number][] = [];
  let backlogServed = 0;
  for (const [offerTick, first, count] of ledger.fifo) {
    const take = Math.min(toServe, count);
    toServe -= take;
    if (offerTick < 0) backlogServed += take;
    if (count - take > 0) remaining.push([offerTick, first + take, count - take]);
  }
  const newServed = toServe;
  const newWaiting = n.L - newServed;
  if (newWaiting > 0) remaining.push([ctx.tick, firstOrdinal + newServed, newWaiting]);
  // Overflow: newest unserved beyond the cap become terminal failures.
  let overflow = n.X;
  const overflowRanges: [number, number][] = [];
  while (overflow > 0) {
    const last = remaining[remaining.length - 1];
    if (last === undefined) throw new EngineFault("invariant", "overflow exceeds waiting orders", {});
    const take = Math.min(overflow, last[2]);
    overflowRanges.push([last[1] + last[2] - take, take]);
    if (take === last[2]) remaining.pop();
    else remaining[remaining.length - 1] = [last[0], last[1], last[2] - take];
    overflow -= take;
  }
  ledger.fifo = remaining;
  const delayedNew = remaining.filter(([t]) => t === ctx.tick).reduce((sum, [, , count]) => sum + count, 0);

  // Unique blast radius marks.
  const size = ctx.populationSize;
  markRange(ledger.affected, size, firstOrdinal + n.L, n.J, ctx.meter);
  for (const [first, count] of overflowRanges) markRange(ledger.affected, size, first, count, ctx.meter);
  for (const [t, first, count] of remaining) if (t === ctx.tick) markRange(ledger.affected, size, first, count, ctx.meter);
  if (p.featureOff === 1) markRange(ledger.affected, size, firstOrdinal, n.L, ctx.meter);
  ledger.nextOrdinal = addSafe(firstOrdinal, n.A, "ordinal");

  const featureOffers = p.featureOff === 1 ? n.L : 0;
  const burn = addSafe(n.F * p.orderCents, featureOffers * p.featureCents, "burnCents");
  const lat = latencyMs(p, n, prevQ);
  const failureBp = bp(n.F, n.A);
  const slaBad = n.A > 0 && (!belowBp(n.F, n.A, ctx.failLimitBp) || (lat !== null && lat > p.slaLatencyMs) || n.D === 0) ? 1 : 0;
  const row: FlowRow = {
    tick: ctx.tick,
    epoch: ctx.epoch,
    offers: n.A,
    admitted: n.L,
    refused: n.J,
    retries: n.R,
    served: n.D,
    queue: n.Q,
    rawWaiters: n.W,
    overflow: n.X,
    failed: n.F,
    featureOffers,
    timeouts: n.timeouts,
    capacity: n.C,
    poolBase: n.P0,
    tax: n.tax,
    permits: n.P,
    slots: n.K,
    used: n.U,
    offline: p.offline,
    featureOff: p.featureOff,
    cpuBp: bp(n.U, n.C),
    poolBp: p.offline === 1 ? null : bp(n.U + n.tax, n.P0),
    failureBp,
    latencyMs: lat,
    paymentTimeouts: prevQ + n.L + n.R === 0 ? null : Math.min(n.L + prevQ, floorDiv(n.W, p.fanoutDiv)),
    protocolErrorBp: bp(n.X + n.timeouts, n.L + n.R),
    slaBad,
    burnCents: burn,
  };
  const t = ledger.totals;
  t.offers = addSafe(t.offers, n.A, "offers");
  t.admitted = addSafe(t.admitted, n.L, "admitted");
  t.refused = addSafe(t.refused, n.J, "refused");
  t.served = addSafe(t.served, n.D, "served");
  t.backlogServed = addSafe(t.backlogServed, backlogServed, "backlogServed");
  t.failed = addSafe(t.failed, n.F, "failed");
  t.overflow = addSafe(t.overflow, n.X, "overflow");
  t.retries = addSafe(t.retries, n.R, "retries");
  t.timeouts = addSafe(t.timeouts, n.timeouts, "timeouts");
  t.delayed = addSafe(t.delayed, delayedNew, "delayed");
  t.featureOffers = addSafe(t.featureOffers, featureOffers, "featureOffers");
  t.featureTicks = addSafe(t.featureTicks, p.featureOff, "featureTicks");
  t.degraded = addSafe(t.degraded, n.J + (p.featureOff === 1 ? n.L : n.X), "degraded");
  t.burnCents = addSafe(t.burnCents, burn, "burnCents");
  t.slaBadMs = addSafe(t.slaBadMs, slaBad * 30000, "slaBadMs");
  if (p.featureOff === 1) {
    const lastLoss = ledger.featureLoss[ledger.featureLoss.length - 1];
    if (lastLoss !== undefined && lastLoss[1] === ctx.tick - 1) lastLoss[1] = ctx.tick;
    else ledger.featureLoss.push([ctx.tick - 1, ctx.tick]);
  }
  ledger.row = row;
  return row;
}

function priorFailedOf(ledger: FlowLedger): number {
  return ledger.priorFailed;
}

/** Closing backlog currently queued. */
export function queuedOf(ledger: FlowLedger): number {
  return ledger.fifo.reduce((sum, [, , count]) => sum + count, 0);
}
