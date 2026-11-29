/**
 * Ordered transition system (04 §2). One authorized interval per step, phases in
 * fixed rank order, guards on frozen state, and one action executor shared by the
 * player and simulated counterparts.
 */
import type { Json } from "../contracts/canonical.ts";
import type {
  AckArgs, Action, ActionArgs, AssignArgs, Auto, Dispatch, FinishIntent, Id, Seat,
} from "../contracts/scenario.ts";
import { RESERVED_VERBS } from "../contracts/scenario.ts";
import { DecodeError, actionArgsFor, diagnoseArgs, finishArgs, readArgs, waitArgs } from "../contracts/decode.ts";
import type { Meter } from "./budget.ts";
import { DEFAULT_LIMITS } from "./budget.ts";
import { acknowledge, assign, captureFlags, closeDeadlines, delegatedSend, deliver, evaluateDuties, integratePeople, judgeDispatch, resolveDispatch, resolveRef, sendDispatch } from "./comms.ts";
import { judgeDiagnosis } from "./diagnosis.ts";
import { evalCond, evalRef } from "./expr.ts";
import { EngineFault } from "./fault.ts";
import { findRecord, latestValid } from "./knowledge.ts";
import { at, lookup } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { PHASE } from "./rules.ts";
import type { Key, RunState } from "./state.ts";
import { draftState, freezeState, keyCmp } from "./state.ts";
import type { Ctx } from "./world.ts";
import {
  applyWrite, deliverReport, emit, emitObservation, enqueue, flowParams, integrateFlows, makeCtx, markRead, num, payloadObj,
  popDue, scheduleEffects, str, strList,
} from "./world.ts";

// ---------------------------------------------------------------- step t → t+1

function processQueue(ctx: Ctx, d: RunState, phase: number): void {
  ctx.phase = phase;
  for (;;) {
    const item = popDue(ctx, d, d.tick, phase);
    if (item === undefined) return;
    const kind = item[6];
    const p = payloadObj(item[7]);
    const origin = item[3];
    switch (kind) {
      case "write":
        applyWrite(ctx, d, item[7], origin);
        break;
      case "obs": {
        const def = lookup(ctx.c.observations, str(p, "obs"), "observation");
        const seat = p["seat"];
        const reader: Seat | null = seat === "ops" || seat === "talk" ? seat : null;
        if (reader !== null && typeof p["cost"] === "number") chargeProbe(ctx, d, reader, strList(p, "group"), num(p, "cost"));
        emitObservation(ctx, d, def, phase, origin, reader);
        break;
      }
      case "report": {
        const seat = str(p, "seat");
        if (seat !== "ops" && seat !== "talk") throw new EngineFault("invariant", "report seat", {});
        deliverReport(ctx, d, str(p, "obs"), seat, phase, origin);
        break;
      }
      case "deliver":
        deliver(ctx, d, num(p, "dispatch"), str(p, "group"), origin);
        break;
      case "auto":
        issueCounterpart(ctx, d, str(p, "auto"));
        break;
      default:
        throw new EngineFault("invariant", `unknown queue item ${kind}`, { kind });
    }
  }
}

/**
 * Waste (04 §6 Evidence): a paid probe whose every reading reacquires a still-valid,
 * non-superseded identical value in the same visible epoch. Charged once per probe.
 */
function chargeProbe(ctx: Ctx, d: RunState, seat: Seat, group: readonly Id[], cost: number): void {
  const paid = d.diagnoses.paid.find(([s]) => s === seat);
  if (paid === undefined) d.diagnoses.paid.push([seat, cost]);
  else paid[1] += cost;
  const priors: Key[] = [];
  for (const obsId of group) {
    const prior = latestValid(ctx.c, d, seat, obsId, d.tick);
    if (prior === undefined) return;
    const def = lookup(ctx.c.observations, obsId, "observation");
    const epochNow = def.epochFlow === null ? null : at(d.proofs, ctx.c.flowIndex.get(def.epochFlow) ?? -1, "proof").epoch;
    if (prior.epoch !== epochNow || evalRef(ctx.c, d, def.channel) !== prior.value) return;
    priors.push(prior.key);
  }
  const w = d.diagnoses.waste.find(([s]) => s === seat);
  if (w === undefined) d.diagnoses.waste.push([seat, cost]);
  else w[1] += cost;
  emit(ctx, d, ctx.phase, "waste", null, group[0] ?? null, { seat, obs: group[0] ?? null, ticks: cost }, priors, 0);
}

export function stepOnce(ctx: Ctx, d: RunState): void {
  const t = d.tick;
  if (t >= ctx.c.horizon) throw new EngineFault("noTime", "the run is at its horizon", { tick: t, horizon: ctx.c.horizon });
  if (d.terminal !== null) throw new EngineFault("terminal", "the run has finished", {});
  ctx.phase = PHASE.deadlines;
  closeDeadlines(ctx, d);
  d.closedThroughTick = t;
  const flags = captureFlags(ctx, d);
  const params = ctx.c.flows.map((_, fi) => flowParams(ctx, d, fi, t));
  d.tick = t + 1;
  ctx.meter?.event(1);
  ctx.phase = PHASE.rows;
  integrateFlows(ctx, d, params);
  processQueue(ctx, d, PHASE.changes);
  ctx.phase = PHASE.observations;
  for (const def of ctx.c.streamObs) emitObservation(ctx, d, def, PHASE.observations, 0, null);
  processQueue(ctx, d, PHASE.observations);
  processQueue(ctx, d, PHASE.reports);
  processQueue(ctx, d, PHASE.acks);
  processQueue(ctx, d, PHASE.deliveries);
  processQueue(ctx, d, PHASE.guards);
  guardPass(ctx, d);
  ctx.phase = PHASE.people;
  integratePeople(ctx, d, flags);
  ctx.phase = PHASE.actions;
}

// ---------------------------------------------------------------- guard pass

function jitterTick(ctx: Ctx, d: RunState): number | null {
  const hooks = ctx.c.doc.variation.hooks;
  if (hooks === null) return null;
  const f = d.mutations.find(([id]) => id === "f-jitter");
  return hooks.jitterBase + (f === undefined ? 0 : f[1]);
}

export function guardPass(ctx: Ctx, d: RunState): void {
  ctx.phase = PHASE.guards;
  const t = d.tick;
  // Rules: resolve every guard on the same frozen input, then apply in rule-ID order.
  const hooks = ctx.c.doc.variation.hooks;
  const jt = jitterTick(ctx, d);
  const fire: number[] = [];
  ctx.c.rules.forEach((rule, i) => {
    ctx.meter?.event(1);
    const latch = at(d.ruleLatches, i, "rule latch");
    const v = hooks !== null && rule.id === hooks.jitterRule ? t === jt : evalCond(ctx.c, d, rule.when, ctx.meter);
    const gapOk = latch.lastFire < 0 || t - latch.lastFire >= rule.minGap;
    const edge = rule.mode === "at" ? v : v && latch.prior === 0;
    if (edge && latch.fires < rule.maxFires && gapOk) fire.push(i);
    latch.prior = v ? 1 : 0;
  });
  const autoTruth = ctx.c.autos.map((auto) => (auto.role === ctx.player ? false : evalCond(ctx.c, d, auto.when, ctx.meter)));
  for (const i of fire) {
    const rule = at(ctx.c.rules, i, "rule");
    const latch = at(d.ruleLatches, i, "rule latch");
    latch.fires += 1;
    latch.lastFire = t;
    emit(ctx, d, PHASE.guards, "rule", null, rule.id, { rule: rule.id, fire: latch.fires }, [], 0);
    scheduleEffects(ctx, d, rule.effects, t, { op: `rule:${rule.id}:${String(t)}`, source: rule.id, origin: 0, impact: [], actor: null }, null);
  }
  // Counterparts: edge detection, then at most one reservation per role, ASCII-lowest eligible ID.
  ctx.c.autos.forEach((_auto, i) => {
    ctx.meter?.event(1);
    const latch = at(d.autoLatches, i, "auto latch");
    const v = autoTruth[i] === true;
    if (v && latch.prior === 0) latch.pending = 1;
    if (!v && latch.reserved === 0) latch.pending = 0;
    latch.prior = v ? 1 : 0;
  });
  const roles = [...new Set(ctx.c.autos.map((a) => a.role))].sort();
  for (const role of roles) {
    if (role === ctx.player) continue;
    if (busyUntil(d, role) > t + 1) continue;
    if (ctx.c.autos.some((a, i) => a.role === role && at(d.autoLatches, i, "auto latch").reserved === 1)) continue;
    let chosen = -1;
    ctx.c.autos.forEach((auto, i) => {
      if (chosen >= 0 || auto.role !== role) return;
      const latch = at(d.autoLatches, i, "auto latch");
      const gapOk = latch.lastAccepted < 0 || t + 1 - latch.lastAccepted >= auto.minGap;
      if (latch.pending === 1 && latch.fires < auto.maxFires && gapOk && autoTruth[i] === true) chosen = i;
    });
    if (chosen < 0) continue;
    const auto = at(ctx.c.autos, chosen, "auto");
    at(d.autoLatches, chosen, "auto latch").reserved = 1;
    if (t + 1 <= ctx.c.horizon) enqueue(ctx, d, t + 1, PHASE.guards, auto.id, 0, "auto", { auto: auto.id });
  }
  evaluateDuties(ctx, d);
}

function busyUntil(d: RunState, role: Id): number {
  for (const [r, t] of d.busyUntil) if (r === role) return t;
  return 0;
}

function setBusy(d: RunState, role: Id, until: number): void {
  for (const entry of d.busyUntil) {
    if (entry[0] === role) {
      entry[1] = until;
      return;
    }
  }
  d.busyUntil.push([role, until]);
  d.busyUntil.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

function issueCounterpart(ctx: Ctx, d: RunState, autoId: Id): void {
  const index = ctx.c.autos.findIndex((a) => a.id === autoId);
  const auto: Auto = at(ctx.c.autos, index, "auto");
  const latch = at(d.autoLatches, index, "auto latch");
  latch.reserved = 0;
  const trial = draftState(d);
  try {
    if (busyUntil(trial, auto.role) > trial.tick) throw new EngineFault("busy", `${auto.role} is busy`, { role: auto.role });
    executeAction(ctx, trial, auto.role, ctx.c.roles.get(auto.role)?.seat ?? null, auto.action, auto.args, 0);
    Object.assign(d, trial);
    const l = at(d.autoLatches, index, "auto latch");
    l.fires += 1;
    l.lastAccepted = d.tick;
    l.pending = 0;
    emit(ctx, d, PHASE.guards, "counterpart", auto.role, auto.id, { auto: auto.id, action: auto.action, accepted: true, reason: null }, [], 0);
  } catch (error) {
    if (!(error instanceof EngineFault)) throw error;
    if (error.code === "eventBudget" || error.code === "fuelBudget") throw error;
    if (error.code !== "busy") latch.pending = 0;
    emit(ctx, d, PHASE.guards, "counterpart", auto.role, auto.id, { auto: auto.id, action: auto.action, accepted: false, reason: error.code }, [], 0);
  }
}

// ---------------------------------------------------------------- action execution

function isDispatch(args: ActionArgs): args is Dispatch {
  return typeof args === "object" && "audiences" in args;
}
function isAssign(args: ActionArgs): args is AssignArgs {
  return typeof args === "object" && "brief" in args;
}
function isAck(args: ActionArgs): args is AckArgs {
  return typeof args === "object" && "kind" in args;
}

/** Validate and commit one declared action for an actor. Returns its time cost in ticks. */
export function executeAction(ctx: Ctx, d: RunState, actor: Id, seat: Seat | null, actionId: Id, args: ActionArgs, origin: number): number {
  const action = ctx.c.actions.get(actionId);
  if (action === undefined) throw new EngineFault("badInput", `unknown command "${actionId}"`, { action: actionId });
  const role = lookup(ctx.c.roles, actor, "role");
  if (!role.can.includes(action.id) || !action.roles.includes(actor)) {
    throw new EngineFault("unauthorized", `${actor} is not authorized for ${action.id}`, { actor, action: action.id });
  }
  if (!evalCond(ctx.c, d, action.guard, ctx.meter)) throw new EngineFault("guardFailed", `${action.id} is not available now`, { action: action.id });
  for (const obsId of action.proofNeeded) {
    if (seat === null || latestValid(ctx.c, d, seat, obsId, d.tick) === undefined) {
      throw new EngineFault("missingEvidence", `${action.id} needs a current reading of ${obsId}`, { action: action.id, obs: obsId });
    }
  }
  if (d.tick + action.costTicks > ctx.c.horizon) {
    throw new EngineFault("noTime", `${action.id} costs ${String(action.costTicks)} ticks; ${String(ctx.c.horizon - d.tick)} remain`, { remaining: ctx.c.horizon - d.tick });
  }
  if (d.tick === ctx.c.horizon) throw new EngineFault("noTime", "only finalization, diagnosis and reads are allowed at the horizon", { remaining: 0 });
  emit(ctx, d, ctx.phase, "input", actor, action.id, { index: origin, verb: action.verb, action: action.id, cost: action.costTicks }, [], origin);
  const info = { op: `${actor}:${action.id}:${String(d.tick)}:${String(origin)}`, source: action.id, origin, impact: action.impactFlows, actor };
  scheduleEffects(ctx, d, action.effects, d.tick + action.effectiveDelay, info, seat);
  switch (action.verb) {
    case "inspect":
    case "change":
    case "request": {
      action.obs.forEach((obsId, k) => {
        const def = lookup(ctx.c.observations, obsId, "observation");
        const reader = seat !== null && def.visible.includes(seat) ? seat : null;
        if (action.costTicks === 0) emitObservation(ctx, d, def, ctx.phase, origin, reader);
        else if (k === 0) enqueue(ctx, d, d.tick + action.costTicks, PHASE.observations, action.id, origin, "obs", { obs: obsId, seat: reader, cost: action.costTicks, group: [...action.obs] });
        else enqueue(ctx, d, d.tick + action.costTicks, PHASE.observations, action.id, origin, "obs", { obs: obsId, seat: reader });
      });
      break;
    }
    case "send": {
      if (!isDispatch(args)) throw new EngineFault("badInput", "send requires a Dispatch", { action: action.id });
      if (args.assignment !== null && seat === null) {
        delegatedSend(ctx, d, actor, resolveRef(d, null, args.assignment), action.effectiveDelay, origin);
      } else {
        if (seat === null) throw new EngineFault("unauthorized", `${actor} has no read frontier to compose a message`, { actor });
        const resolved = resolveDispatch(ctx, d, seat, actor, args);
        const judgment = judgeDispatch(ctx, d, seat, actor, resolved);
        sendDispatch(ctx, d, actor, actor, seat, resolved, judgment, action.effectiveDelay, origin);
      }
      break;
    }
    case "assign": {
      if (!isAssign(args) || seat === null) throw new EngineFault("badInput", "assign requires {duty,to,brief} from a seated actor", {});
      assign(ctx, d, actor, seat, args, origin);
      break;
    }
    case "ack": {
      if (!isAck(args)) throw new EngineFault("badInput", "ack requires an acknowledgement", {});
      acknowledge(ctx, d, actor, seat, args, origin);
      break;
    }
  }
  if (action.costTicks > 0 && actor !== ctx.player) setBusy(d, actor, d.tick + action.costTicks);
  return action.costTicks;
}

// ---------------------------------------------------------------- player input at an open boundary

export interface PlayerInput {
  readonly verb: string;
  readonly args: Json;
}

export interface InputResult {
  readonly state: RunState;
  readonly cost: number;
  readonly interruptible: boolean;
}

function strict<T>(decoder: (v: Json | undefined, path: string) => T, args: Json, verb: string): T {
  try {
    return decoder(args, verb);
  } catch (error) {
    if (error instanceof DecodeError) throw new EngineFault("badInput", error.message, { path: error.path });
    throw error;
  }
}

/**
 * Apply one semantic player input at the open boundary (no stepping). The caller
 * advances `cost` ticks afterwards; a wait is interruptible, a paid action is not.
 * Throws EngineFault with no mutation of `state` on any rejection.
 */
export function applyInput(c: CompiledScenario, state: RunState, input: PlayerInput, meter: Meter | undefined): InputResult {
  const ctx = makeCtx(c, state, meter);
  if (state.terminal !== null) throw new EngineFault("terminal", "the run has finished; inspect or fork instead", {});
  if (state.active !== null) throw new EngineFault("busy", "an input is still in progress", { remaining: state.active.cost - state.elapsed });
  const limits = meter?.limits ?? DEFAULT_LIMITS;
  const reservedVerb = input.verb === "diagnose" || input.verb === "finish";
  const cap = reservedVerb ? limits.maxInputs : limits.maxInputs - limits.reservedInputs;
  if (state.acceptedIndex + 1 > cap) throw new EngineFault("inputLimit", `input limit ${String(cap)} reached`, { cap });
  const d = draftState(state);
  const index = d.acceptedIndex + 1;
  const seat = ctx.seat;
  ctx.phase = PHASE.actions;
  meter?.event(1);
  let cost = 0;
  let interruptible = false;
  const remaining = c.horizon - d.tick;
  if ((RESERVED_VERBS as readonly string[]).includes(input.verb)) {
    switch (input.verb) {
      case "wait": {
        const { ticks } = strict(waitArgs, input.args, "wait");
        if (ticks > remaining) throw new EngineFault("noTime", `wait needs 1…${String(remaining)} ticks`, { remaining });
        emit(ctx, d, PHASE.actions, "input", ctx.player, null, { index, verb: "wait", action: null, cost: ticks }, [], index);
        cost = ticks;
        interruptible = true;
        break;
      }
      case "read": {
        const key = resolveRef(d, seat, strict(readArgs, input.args, "read").ref);
        const rec = findRecord(d, key);
        if (rec === undefined || !rec.seats.includes(seat)) throw new EngineFault("illegalCitation", "nothing delivered to this seat at that reference", {});
        emit(ctx, d, PHASE.actions, "input", ctx.player, rec.obs, { index, verb: "read", action: null, cost: 0 }, [key], index);
        markRead(ctx, d, seat, key, PHASE.actions, index);
        break;
      }
      case "diagnose": {
        const dx = strict(diagnoseArgs, input.args, "diagnose");
        emit(ctx, d, PHASE.actions, "input", ctx.player, dx.path, { index, verb: "diagnose", action: null, cost: 0 }, [], index);
        const cites = dx.cites.map((r) => resolveRef(d, seat, r));
        judgeDiagnosis(ctx, d, seat, dx, cites, index);
        d.citations.push([index, [...cites].sort(keyCmp)]);
        break;
      }
      case "finish": {
        const fin: FinishIntent = strict(finishArgs, input.args, "finish").intent;
        emit(ctx, d, PHASE.actions, "input", ctx.player, null, { index, verb: "finish", action: null, cost: 0 }, [], index);
        ctx.phase = PHASE.deadlines;
        closeDeadlines(ctx, d);
        emit(ctx, d, PHASE.deadlines, "finish", ctx.player, null, { intent: fin }, [], index);
        d.terminal = { intent: fin, tick: d.tick };
        break;
      }
    }
  } else {
    const action = c.actions.get(input.verb);
    if (action === undefined) throw new EngineFault("badInput", `unknown command "${input.verb}"`, { verb: input.verb });
    const role = lookup(c.roles, ctx.player, "role");
    if (!role.can.includes(action.id) || !action.roles.includes(ctx.player)) {
      throw new EngineFault("unauthorized", `${ctx.player} is not authorized for ${action.id}`, { actor: ctx.player, action: action.id });
    }
    cost = executeAction(ctx, d, ctx.player, seat, action.id, decodeActionArgs(action, input.args), index);
  }
  d.acceptedIndex = index;
  d.elapsed = 0;
  d.active = cost > 0 ? { index, verb: input.verb, cost, interruptible, issueTick: d.tick } : null;
  return { state: freezeState(d), cost, interruptible };
}

export function decodeActionArgs(action: Action, args: Json): ActionArgs {
  try {
    return actionArgsFor(action.verb)(args, "args");
  } catch (error) {
    if (error instanceof DecodeError) throw new EngineFault("badInput", `${action.id}: ${error.message}`, { path: error.path });
    throw error;
  }
}

/** Advance one tick of the active input (or an idle step when called by tests). */
export function advanceTick(c: CompiledScenario, state: RunState, meter: Meter | undefined): RunState {
  const ctx = makeCtx(c, state, meter);
  const d = draftState(state);
  stepOnce(ctx, d);
  if (d.active !== null) {
    d.elapsed += 1;
    if (d.elapsed >= d.active.cost) d.active = null;
  }
  return freezeState(d);
}

/** Truncate an interruptible wait at its current elapsed tick so a replacement can be accepted. */
export function cutActiveWait(state: RunState): RunState {
  if (state.active === null || !state.active.interruptible) throw new EngineFault("busy", "only an interruptible wait can be cut", {});
  const d = draftState(state);
  d.active = null;
  return freezeState(d);
}

export function isReservedVerb(verb: string): boolean {
  return (RESERVED_VERBS as readonly string[]).includes(verb);
}

export function counterpartSeat(c: CompiledScenario, role: Id): Seat | null {
  return lookup(c.roles, role, "role").seat;
}
