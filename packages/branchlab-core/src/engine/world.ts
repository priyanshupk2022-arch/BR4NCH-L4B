/**
 * World mechanics: dated events, the ordered effect queue, register writes with
 * generations, proof epochs, verification windows and observation emission.
 */
import type { Json } from "../contracts/canonical.ts";
import { startSeat, startSeed } from "../contracts/replay.ts";
import type { Cond, Effect, Id, Observation, Seat, Start } from "../contracts/scenario.ts";
import { addSafe, belowBp, mulFloorDiv } from "./arith.ts";
import type { Meter } from "./budget.ts";
import { DEFAULT_LIMITS } from "./budget.ts";
import { evalCond, evalExpr, evalRef } from "./expr.ts";
import { EngineFault } from "./fault.ts";
import { integrateLedger } from "./flow.ts";
import type { FlowParams } from "./flow.ts";
import { at, indexOf, lookup, playerRole } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { PHASE } from "./rules.ts";
import type { DatedEvent, Key, ObservationRecord, RunState, ScheduledItem } from "./state.ts";
import { keyCmp } from "./state.ts";

export interface Ctx {
  readonly c: CompiledScenario;
  readonly start: Start;
  readonly seat: Seat;
  readonly player: Id;
  readonly meter: Meter | undefined;
  /** Phase rank of the mechanic currently executing; synchronous effects inherit it. */
  phase: number;
}

export function makeCtx(c: CompiledScenario, s: RunState, meter: Meter | undefined): Ctx {
  const seed = startSeed(s.start);
  let start: Start | undefined;
  for (const st of c.doc.variation.starts) if (st.seed === seed) start = st;
  if (start === undefined) throw new EngineFault("unknownId", `no start with seed ${seed}`, { seed });
  const seat = startSeat(s.start);
  return { c, start, seat, player: playerRole(c, seat).id, meter, phase: PHASE.actions };
}

// ---------------------------------------------------------------- dated events

export function nextKey(d: RunState, phase: number, inputIndex: number): Key {
  let ordinal = 0;
  for (let i = d.events.length - 1; i >= 0; i -= 1) {
    const ev = d.events[i];
    if (ev === undefined) break;
    const k = ev[0];
    if (k[0] !== d.tick) {
      if (k[0] < d.tick) break;
      continue;
    }
    if (k[1] === phase) ordinal += 1;
  }
  return [d.tick, phase, ordinal, inputIndex];
}

export function emit(
  ctx: Ctx, d: RunState, phase: number, kind: string, actor: Id | null, subject: Id | null, payload: Json,
  parents: readonly Key[], inputIndex: number,
): Key {
  ctx.meter?.event(1);
  const key = nextKey(d, phase, inputIndex);
  const ev: DatedEvent = Object.freeze([key, kind, actor, subject, payload, Object.freeze([...parents])] as const);
  d.events.push(ev);
  return key;
}

// ---------------------------------------------------------------- scheduled queue

function itemCmp(a: ScheduledItem, b: ScheduledItem): number {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] - b[1];
  if (a[2] !== b[2]) return a[2] < b[2] ? -1 : 1;
  if (a[3] !== b[3]) return a[3] - b[3];
  return a[4] - b[4];
}

export function enqueue(ctx: Ctx, d: RunState, due: number, phase: number, source: string, origin: number, kind: string, payload: Json): void {
  if (d.pending.items.length + 1 > (ctx.meter?.limits.maxQueued ?? DEFAULT_LIMITS.maxQueued)) {
    throw new EngineFault("queueLimit", `more than ${String(DEFAULT_LIMITS.maxQueued)} queued effects`, { queued: d.pending.items.length });
  }
  ctx.meter?.event(1);
  const item: ScheduledItem = Object.freeze([due, phase, source, origin, d.pending.next, null, kind, payload] as const);
  d.pending.next += 1;
  const items = d.pending.items;
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const m = items[mid];
    if (m !== undefined && itemCmp(m, item) <= 0) lo = mid + 1;
    else hi = mid;
  }
  items.splice(lo, 0, item);
}

/** Remove and return the first due item at (tick, phase), or undefined. */
export function popDue(ctx: Ctx, d: RunState, tick: number, phase: number): ScheduledItem | undefined {
  const first = d.pending.items[0];
  if (first === undefined || first[0] !== tick || first[1] !== phase) {
    const idx = d.pending.items.findIndex((it) => it[0] === tick && it[1] === phase);
    if (idx < 0) return undefined;
    const [item] = d.pending.items.splice(idx, 1);
    ctx.meter?.event(1);
    return item;
  }
  d.pending.items.shift();
  ctx.meter?.event(1);
  return first;
}

// ---------------------------------------------------------------- effects and writes

export interface OpInfo {
  readonly op: string;
  readonly source: string;
  readonly origin: number;
  readonly impact: readonly Id[];
  readonly actor: Id | null;
}

function payloadObj(p: Json): Readonly<Record<string, Json>> {
  if (typeof p !== "object" || p === null || Array.isArray(p)) throw new EngineFault("invariant", "malformed queue payload", {});
  return p as Readonly<Record<string, Json>>;
}

export function str(p: Readonly<Record<string, Json>>, k: string): string {
  const v = p[k];
  if (typeof v !== "string") throw new EngineFault("invariant", `payload field ${k} is not a string`, { k });
  return v;
}
export function num(p: Readonly<Record<string, Json>>, k: string): number {
  const v = p[k];
  if (typeof v !== "number") throw new EngineFault("invariant", `payload field ${k} is not a number`, { k });
  return v;
}
export function strList(p: Readonly<Record<string, Json>>, k: string): string[] {
  const v = p[k];
  if (!Array.isArray(v)) throw new EngineFault("invariant", `payload field ${k} is not a list`, { k });
  return (v as readonly Json[]).map((x) => {
    if (typeof x !== "string") throw new EngineFault("invariant", `payload field ${k} has a non-string`, { k });
    return x;
  });
}
export { payloadObj };

/**
 * Schedule an effect list. Expressions and conditions are captured now; dates are
 * relative to `base` (the action's effective boundary or the rule firing).
 */
export function scheduleEffects(ctx: Ctx, d: RunState, effects: readonly Effect[], base: number, info: OpInfo, seatForObs: Seat | null): void {
  const H = ctx.c.horizon;
  for (const e of effects) {
    ctx.meter?.burn(1);
    if (e[0] === "if") {
      const branch = evalCond(ctx.c, d, e[1], ctx.meter) ? e[2] : e[3];
      scheduleEffects(ctx, d, branch, base, info, seatForObs);
      continue;
    }
    const offset = e[0] === "report" ? e[3] : e[0] === "observe" ? e[2] : e[3];
    const due = base + offset;
    if (due > H) {
      throw new EngineFault("noTime", `effect would apply at tick ${String(due)} beyond horizon ${String(H)}`, { due, horizon: H });
    }
    const common = { op: info.op, impact: [...info.impact], actor: info.actor };
    switch (e[0]) {
      case "set":
      case "add": {
        const value = evalExpr(ctx.c, d, e[2], ctx.meter);
        if (value === null) throw new EngineFault("badInput", `effect on ${e[1]} captured a missing value`, { reg: e[1] });
        const payload: Json = { ...common, reg: e[1], mode: e[0], value };
        if (due === d.tick) applyWrite(ctx, d, payload, info.origin);
        else enqueue(ctx, d, due, PHASE.changes, info.source, info.origin, "write", payload);
        break;
      }
      case "ramp": {
        const value = evalExpr(ctx.c, d, e[2], ctx.meter);
        if (value === null) throw new EngineFault("badInput", `ramp on ${e[1]} captured a missing value`, { reg: e[1] });
        if (due + e[4] > H) throw new EngineFault("noTime", "ramp extends beyond horizon", { due, steps: e[4] });
        const payload: Json = { ...common, reg: e[1], mode: "rampStart", value, steps: e[4] };
        if (due === d.tick) applyWrite(ctx, d, payload, info.origin);
        else enqueue(ctx, d, due, PHASE.changes, info.source, info.origin, "write", payload);
        break;
      }
      case "observe": {
        const payload: Json = { obs: e[1], seat: null, mode: "observe" };
        if (due === d.tick) emitObservation(ctx, d, lookup(ctx.c.observations, e[1], "observation"), ctx.phase, info.origin, null);
        else enqueue(ctx, d, due, PHASE.observations, info.source, info.origin, "obs", payload);
        break;
      }
      case "report": {
        const payload: Json = { obs: e[1], seat: e[2] };
        if (due === d.tick) deliverReport(ctx, d, e[1], e[2], ctx.phase, info.origin);
        else enqueue(ctx, d, due, PHASE.reports, info.source, info.origin, "report", payload);
        break;
      }
    }
  }
}

/** Apply one register write from the queue or synchronously. */
export function applyWrite(ctx: Ctx, d: RunState, payload: Json, origin: number): void {
  const p = payloadObj(payload);
  const reg = str(p, "reg");
  const op = str(p, "op");
  const mode = str(p, "mode");
  const ri = indexOf(ctx.c.regIndex, reg, "register");
  const def = at(ctx.c.registers, ri, "register");
  const gen = at(d.generations, ri, "generation");
  const phase = ctx.phase;
  if (gen[1] !== op) {
    const previous = gen[1];
    gen[0] += 1;
    gen[1] = op;
    if (previous !== null) {
      const before = d.pending.items.length;
      d.pending.items = d.pending.items.filter((it) => {
        if (it[6] !== "write") return true;
        const q = payloadObj(it[7]);
        return !(q["reg"] === reg && q["op"] === previous);
      });
      const cancelled = before - d.pending.items.length;
      if (cancelled > 0) emit(ctx, d, phase, "supersede", null, reg, { reg, op: previous, cancelled }, [], origin);
    }
  }
  const x = at(d.registers, ri, "register");
  if (mode === "rampStart") {
    const v = num(p, "value");
    const n = num(p, "steps");
    for (let j = 1; j <= n; j += 1) {
      const stepValue = x + mulFloorDiv(v - x, j, n);
      enqueue(ctx, d, d.tick + j, PHASE.changes, op, origin, "write", { op, impact: p["impact"] ?? [], actor: p["actor"] ?? null, reg, mode: "step", value: stepValue });
    }
    return;
  }
  const value = mode === "add" ? addSafe(x, num(p, "value"), "register add") : num(p, "value");
  if (value < def.min || value > def.max) {
    throw new EngineFault("outOfBounds", `register ${reg} write ${String(value)} outside [${String(def.min)},${String(def.max)}]`, { reg, value, min: def.min, max: def.max });
  }
  if (value === x) return;
  d.registers[ri] = value;
  emit(ctx, d, phase, "write", typeof p["actor"] === "string" ? p["actor"] : null, reg, { reg, from: x, to: value, op, generation: gen[0] }, [], origin);
  for (const flowId of strList(p, "impact")) {
    const fi = indexOf(ctx.c.flowIndex, flowId, "flow");
    const proof = at(d.proofs, fi, "proof");
    if (proof.openedBy.includes(op)) continue;
    proof.epoch += 1;
    proof.startTick = d.tick;
    proof.activationOp = op;
    proof.openedBy.push(op);
    proof.rows = 0;
    proof.sumA = 0;
    proof.sumD = 0;
    proof.sumF = 0;
    proof.resourceOk = true;
    proof.integrityOk = true;
    proof.firstRowTick = -1;
    proof.hold = 0;
    proof.windows = [];
    proof.certified = 0;
    emit(ctx, d, phase, "epoch", null, flowId, { flow: flowId, epoch: proof.epoch, op }, [], origin);
  }
}

// ---------------------------------------------------------------- flows and windows

export function flowParams(ctx: Ctx, d: RunState, fi: number, intervalStart: number): FlowParams {
  const flow = at(ctx.c.flows, fi, "flow");
  const r = at(ctx.c.flowRegs, fi, "flow registers");
  const reg = (i: number): number => at(d.registers, i, "register");
  let base = 0;
  for (const [from, orders] of flow.offers) if (from <= intervalStart) base = orders;
  const offers = base + reg(r.offerDelta);
  if (offers < 0 || offers > 10000) throw new EngineFault("outOfBounds", `offers ${String(offers)} outside [0,10000]`, { flow: flow.id, offers });
  return {
    offers, gate: reg(r.gate), workers: reg(r.workers), warmWorkers: reg(r.warmWorkers), slotsPerWorker: reg(r.slotsPerWorker),
    connections: reg(r.connections), holdMs: reg(r.holdMs), bypassHoldMs: reg(r.bypassHoldMs), setupSlots: reg(r.setupSlots),
    queueCap: reg(r.queueCap), retryCap: reg(r.retryCap), gain: reg(r.gain), qGain: reg(r.qGain), herd: reg(r.herd),
    offline: reg(r.offline), featureOff: reg(r.featureOff), baseMs: reg(r.baseMs), timeoutMs: reg(r.timeoutMs),
    slaLatencyMs: reg(r.slaLatencyMs), fanoutDiv: reg(r.fanoutDiv), orderCents: reg(r.orderCents), featureCents: reg(r.featureCents),
  };
}

export function integrityConds(ctx: Ctx, flowId: Id): Cond[] {
  const out: Cond[] = [];
  for (const seat of ["ops", "talk"] as const) {
    const obj = ctx.c.objectives.get(seat);
    if (obj !== undefined && obj.flow === flowId) out.push(obj.integrity);
  }
  return out;
}

/** Phase 0 at boundary t+1: integrate every flow for (t, t+1] with parameters effective at t. */
export function integrateFlows(ctx: Ctx, d: RunState, paramsAtT: readonly FlowParams[]): void {
  for (let fi = 0; fi < ctx.c.flows.length; fi += 1) {
    const flow = at(ctx.c.flows, fi, "flow");
    const ledger = at(d.flows, fi, "flow ledger");
    const proof = at(d.proofs, fi, "proof");
    const pop = lookup(ctx.c.populations, flow.population, "population");
    const row = integrateLedger(ledger, at(paramsAtT, fi, "params"), {
      tick: d.tick, epoch: proof.epoch, populationSize: pop.size, failLimitBp: ctx.start.failLimitBp, meter: ctx.meter,
    });
    emit(ctx, d, PHASE.rows, "row", null, flow.id, { flow: flow.id, row: { ...row } }, [], 0);
    if (ctx.c.certifiedFlows.has(flow.id)) updateWindow(ctx, d, fi);
  }
}

function updateWindow(ctx: Ctx, d: RunState, fi: number): void {
  const flow = at(ctx.c.flows, fi, "flow");
  const proof = at(d.proofs, fi, "proof");
  const row = at(d.flows, fi, "flow ledger").row;
  if (row === null || row.tick <= proof.startTick) return;
  const st = ctx.start;
  if (proof.rows === 0) proof.firstRowTick = row.tick;
  proof.rows += 1;
  proof.sumA = addSafe(proof.sumA, row.offers, "windowOffers");
  proof.sumD = addSafe(proof.sumD, row.served, "windowServed");
  proof.sumF = addSafe(proof.sumF, row.failed, "windowFailed");
  const reading = st.resource === "pool"
    ? (row.offline === 1 || row.poolBase === 0 ? null : [row.used + row.tax, row.poolBase] as const)
    : (row.capacity === 0 ? null : [row.used, row.capacity] as const);
  if (reading === null || !belowBp(reading[0], reading[1], st.useLimitBp)) proof.resourceOk = false;
  for (const cond of integrityConds(ctx, flow.id)) if (!evalCond(ctx.c, d, cond, ctx.meter)) proof.integrityOk = false;
  if (proof.rows < st.windowTicks) return;
  const pass = proof.sumA > 0 && proof.sumD > 0 && belowBp(proof.sumF, proof.sumA, st.failLimitBp) && proof.resourceOk && proof.integrityOk;
  proof.windows.push([row.tick, pass ? 1 : 0, proof.firstRowTick]);
  if (pass) proof.hold += 1;
  else proof.hold = 0;
  const wasCertified = proof.certified;
  proof.certified = proof.hold >= st.holdWindows ? 1 : 0;
  emit(ctx, d, PHASE.rows, "proofWindow", null, flow.id, { flow: flow.id, epoch: proof.epoch, end: row.tick, pass, hold: proof.hold }, [], 0);
  if (proof.certified === 1 && wasCertified === 0) {
    proof.episodes.push([proof.epoch, row.tick]);
    if (proof.firstPairEnd === null) proof.firstPairEnd = row.tick;
    emit(ctx, d, PHASE.rows, "certified", null, flow.id, { flow: flow.id, epoch: proof.epoch, pairEnd: row.tick }, [], 0);
  }
  proof.rows = 0;
  proof.sumA = 0;
  proof.sumD = 0;
  proof.sumF = 0;
  proof.resourceOk = true;
  proof.integrityOk = true;
  proof.firstRowTick = -1;
}

/** Rows covered by the trailing credited windows of a currently certified flow. */
export function certificateRows(ctx: Ctx, d: RunState, fi: number): readonly [number, number] | null {
  const proof = at(d.proofs, fi, "proof");
  if (proof.certified !== 1) return null;
  const credited = proof.windows.slice(-ctx.start.holdWindows);
  const first = credited[0];
  const last = credited[credited.length - 1];
  if (first === undefined || last === undefined) return null;
  return [first[2], last[0]];
}

// ---------------------------------------------------------------- observations

function addRead(d: RunState, seat: Seat, key: Key): void {
  for (const entry of d.reads) {
    if (entry[0] === seat) {
      if (!entry[1].some((k) => keyCmp(k, key) === 0)) entry[1].push(key);
      return;
    }
  }
  d.reads.push([seat, [key]]);
  d.reads.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

export function markRead(ctx: Ctx, d: RunState, seat: Seat, key: Key, phase: number, origin: number): void {
  addRead(d, seat, key);
  emit(ctx, d, phase, "read", null, seat, { seat, ref: [...key] }, [key], origin);
}

/**
 * Emit a measurement now. `reader` is the paying seat for a probe (read on completion);
 * auto-read observations are read by every visible seat on delivery.
 */
export function emitObservation(ctx: Ctx, d: RunState, def: Observation, phase: number, origin: number, reader: Seat | null): ObservationRecord {
  const value = evalRef(ctx.c, d, def.channel);
  let symbol: Id | null = null;
  if (def.fact !== null) {
    const mapped = def.valueMap.find(([v]) => v === value);
    if (mapped === undefined) {
      throw new EngineFault("invariant", `observation ${def.id} value ${String(value)} has no mapped symbol`, { obs: def.id, value });
    }
    symbol = mapped[1];
    if (def.quality === "verified") {
      const fact = lookup(ctx.c.facts, def.fact, "fact");
      const truth = evalRef(ctx.c, d, fact.truth);
      if (truth !== value) {
        throw new EngineFault("truthMismatch", `verified observation ${def.id} disagrees with fact ${fact.id}`, { obs: def.id, value, truth });
      }
    }
  }
  let rows: readonly [number, number] | null = null;
  if (def.channel[0] === "flow" && def.channel[2] === "currentCertified" && value === 1) {
    rows = certificateRows(ctx, d, indexOf(ctx.c.flowIndex, def.channel[1], "flow"));
  }
  const epoch = def.epochFlow === null ? null : at(d.proofs, indexOf(ctx.c.flowIndex, def.epochFlow, "flow"), "proof").epoch;
  const seats: Seat[] = reader === null ? [...def.visible] : [reader];
  const key = emit(ctx, d, phase, "observation", def.source, def.id, {
    obs: def.id, value, symbol, sampleTick: d.tick, expiryTick: Math.min(ctx.c.horizon, d.tick + def.ttlTicks), quality: def.quality, seats: [...seats],
  }, [], origin);
  const rec: ObservationRecord = Object.freeze({
    key, obs: def.id, value, symbol, sampleTick: d.tick, deliveryTick: d.tick, expiryTick: Math.min(ctx.c.horizon, d.tick + def.ttlTicks),
    quality: def.quality, epoch, seats: Object.freeze(seats), rows: rows === null ? null : Object.freeze([rows[0], rows[1]] as const),
  });
  d.observations.push(rec);
  if (reader !== null) markRead(ctx, d, reader, key, phase, origin);
  else if (def.autoRead) for (const seat of seats) markRead(ctx, d, seat, key, phase, origin);
  return rec;
}

/** Re-deliver the latest acquired sample of an observation to a seat, preserving sample time and quality. */
export function deliverReport(ctx: Ctx, d: RunState, obsId: Id, seat: Seat, phase: number, origin: number): void {
  let latest: ObservationRecord | undefined;
  for (const rec of d.observations) if (rec.obs === obsId && (latest === undefined || keyCmp(rec.key, latest.key) > 0)) latest = rec;
  if (latest === undefined) {
    emit(ctx, d, phase, "report-unavailable", null, obsId, { obs: obsId, seat }, [], origin);
    return;
  }
  const def = lookup(ctx.c.observations, obsId, "observation");
  const key = emit(ctx, d, phase, "observation", def.source, obsId, {
    obs: obsId, value: latest.value, symbol: latest.symbol, sampleTick: latest.sampleTick, expiryTick: latest.expiryTick, quality: latest.quality, seats: [seat],
  }, [latest.key], origin);
  const rec: ObservationRecord = Object.freeze({ ...latest, key, deliveryTick: d.tick, seats: Object.freeze([seat]) });
  d.observations.push(rec);
  if (def.autoRead) markRead(ctx, d, seat, key, phase, origin);
}
