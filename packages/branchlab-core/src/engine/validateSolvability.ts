/**
 * validateSolvability (04 §10): the six internal admission stages for one exact
 * instance, metered by deterministic event and fuel budgets. Exhaustion is
 * `inconclusive`; any falsified witness or failed condition is `fail`.
 */
import type { Json, JsonObject } from "../contracts/canonical.ts";
import { hashJson } from "../contracts/canonical.ts";
import { gradeDigest, replayDigest } from "../contracts/replay.ts";
import type { JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Check, FlowRegisterField, Id, Seat, Trace, TraceInput, WitnessSet } from "../contracts/scenario.ts";
import { FLOW_REGISTER_FIELDS } from "../contracts/scenario.ts";
import type { BudgetLimits } from "./budget.ts";
import { DEFAULT_LIMITS, Meter } from "./budget.ts";
import { evalRef } from "./expr.ts";
import { EngineFault, isBudgetFault } from "./fault.ts";
import type { Grade } from "./evaluateRun.ts";
import { evaluateRun, gradeJson, resultField } from "./evaluateRun.ts";
import { queuedOf } from "./flow.ts";
import { makeStart } from "./initRun.ts";
import { at, indexOf, lookup, playerRole } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { digestOf, replayRows } from "./replay.ts";
import type { RunState } from "./state.ts";
import { draftState, freezeState } from "./state.ts";
import { advanceTick, applyInput } from "./transition.ts";

export const GATE_VERSION = "1.0.0";

export type TraceName = "baseline" | "policyA" | "policyB" | "trap" | "repair" | "stale" | "falseClose";
export const TRACE_NAMES: readonly TraceName[] = ["baseline", "policyA", "policyB", "trap", "repair", "stale", "falseClose"];

export interface Failure {
  readonly status: "fail";
  readonly path: string;
  readonly start: Id;
  readonly seat: Seat;
  readonly condition: string;
  readonly event: string | null;
}

export interface Inconclusive {
  readonly status: "inconclusive";
  readonly path: string;
  readonly start: Id;
  readonly seat: Seat;
  readonly reason: string;
  readonly usage: { readonly events: number; readonly fuel: number };
}

export interface PassReceipt {
  readonly status: "pass";
  readonly gateVersion: string;
  readonly contentHash: string;
  readonly commonHash: string;
  /** Variation start ID this receipt binds (the tuple carries its seed). */
  readonly startId: Id;
  readonly start: StartTuple;
  readonly usage: { readonly events: number; readonly fuel: number };
  readonly baseline: { readonly failedOrders: number; readonly outstanding: number; readonly missed: number; readonly certified: boolean };
  readonly witnesses: readonly {
    readonly name: TraceName; readonly outcome: string; readonly replay: string; readonly signature: readonly string[];
    readonly verifiedCause: boolean; readonly checks: number;
  }[];
  readonly ablations: readonly { readonly policy: TraceName; readonly removed: readonly number[]; readonly lost: boolean; readonly horizon: number }[];
  readonly trap: { readonly comparisonTick: number; readonly worsening: string; readonly repairOutcome: string };
  readonly negativeControls: readonly { readonly name: string; readonly refused: boolean }[];
  readonly repeat: readonly { readonly name: TraceName; readonly digest: string; readonly equal: boolean }[];
  /** In-file dated checks asserted at their exact boundaries on the first replay of all seven traces. */
  readonly checks: number;
}

/** One witness trace replayed from zero with its in-file checks (the picker's "run a checked witness"). */
export type WitnessReplay =
  | {
    readonly status: "pass"; readonly start: Id; readonly seat: Seat; readonly trace: TraceName; readonly checks: number;
    readonly outcome: string; readonly ttrTicks: number | null; readonly verifiedCause: boolean; readonly endTick: number;
    readonly axes: readonly { readonly axis: string; readonly score: number | null; readonly label: string }[];
    readonly replay: string;
  }
  | { readonly status: "fail"; readonly start: Id; readonly seat: Seat; readonly trace: TraceName; readonly condition: string };

export function replayWitness(c: CompiledScenario, startId: Id, trace: TraceName, limits: BudgetLimits = DEFAULT_LIMITS): WitnessReplay {
  const seat = c.doc.seat;
  const witness = c.doc.witnesses.find((w) => w.start === startId);
  if (witness === undefined) return { status: "fail", start: startId, seat, trace, condition: "missing witness set" };
  const start = makeStart(c, { startId, seat });
  try {
    const run = runTrace(c, start, trace, witness[trace], new Meter(limits).nextWitness(), { waitToH: trace === "baseline" });
    const ttr = resultField(run.grade, "TTR");
    return {
      status: "pass", start: startId, seat, trace, checks: witness[trace].checks.length, outcome: run.grade.outcome,
      ttrTicks: typeof ttr === "number" ? ttr : null, verifiedCause: run.grade.verifiedCause, endTick: run.state.tick,
      axes: run.grade.axes.map((a) => ({ axis: a.axis, score: a.score, label: a.label })), replay: run.replay,
    };
  } catch (error) {
    if (error instanceof StageFailure) return { status: "fail", start: startId, seat, trace, condition: error.condition };
    if (error instanceof EngineFault) return { status: "fail", start: startId, seat, trace, condition: error.message };
    throw error;
  }
}

export type SolvabilityVerdict = PassReceipt | Failure | Inconclusive;

class StageFailure extends Error {
  readonly path: string;
  readonly condition: string;
  readonly event: string | null;
  constructor(path: string, condition: string, event: string | null = null) {
    super(`${path}: ${condition}`);
    this.path = path;
    this.condition = condition;
    this.event = event;
  }
}

interface TraceRun {
  readonly state: RunState;
  readonly rows: readonly JournalRow[];
  readonly prefix: string;
  readonly replay: string;
  readonly grade: Grade;
  readonly boundaryDigests: readonly string[];
  readonly firstQualification: number | null;
}

const QUALIFYING: Readonly<Record<Seat, readonly string[]>> = { ops: ["restored"], talk: ["verified-close", "responsible-handoff"] };

function rowsOf(trace: readonly TraceInput[]): JournalRow[] {
  return trace.map((inp, i) => ({ index: i + 1, issueTick: inp.at, verb: inp.verb, args: inp.args as Json }));
}

function compare(op: Check["op"], a: number | string | null, b: number | string | null): boolean {
  if (a === null || b === null || typeof a === "string" || typeof b === "string") {
    if (op === "eq") return a === b;
    if (op === "ne") return a !== b;
    return false;
  }
  switch (op) {
    case "eq": return a === b;
    case "ne": return a !== b;
    case "lt": return a < b;
    case "le": return a <= b;
    case "gt": return a > b;
    case "ge": return a >= b;
  }
}

function conservation(s: RunState): boolean {
  return s.flows.every((f) => f.initialBacklog + f.totals.offers === f.totals.served + f.totals.failed + queuedOf(f));
}

/** Replay a trace from zero, evaluating its checks at their open boundaries. */
function runTrace(c: CompiledScenario, start: StartTuple, name: string, trace: Trace, meter: Meter, opts: { checks?: boolean; waitToH?: boolean } = {}): TraceRun {
  const rows = rowsOf(trace.inputs);
  const pending = new Map<number, Check>(trace.checks.map((ck, i) => [i, ck]));
  const failures: string[] = [];
  let firstQualification: number | null = null;
  const seat = start[9];
  const onOpen = (s: RunState, after: number): void => {
    if (!conservation(s)) throw new StageFailure(name, "customer conservation violated", `tick ${String(s.tick)}`);
    if (firstQualification === null && seat === "ops") {
      const fi = indexOf(c.flowIndex, lookup(c.objectives, seat, "objective").flow, "flow");
      if (at(s.proofs, fi, "proof").certified === 1) firstQualification = s.tick;
    }
    if (opts.checks === false) return;
    let grade: Grade | null = null;
    for (const [i, ck] of pending) {
      if (ck.at !== s.tick || ck.after !== after) continue;
      pending.delete(i);
      let actual: number | string | null;
      if (ck.subject[0] === "result") {
        grade ??= evaluateRun(c, s);
        actual = resultField(grade, ck.subject[1]);
      } else actual = evalRef(c, s, ck.subject);
      if (!compare(ck.op, actual, ck.value)) failures.push(`check ${String(i)} at ${String(ck.at)}/${String(ck.after)}: ${JSON.stringify(ck.subject)} ${ck.op} ${JSON.stringify(ck.value)} but was ${JSON.stringify(actual)}`);
    }
  };
  let result;
  try {
    result = replayRows(c, start, rows, { meter, onOpen, index: true });
  } catch (error) {
    if (error instanceof EngineFault && !isBudgetFault(error)) throw new StageFailure(name, `input rejected: ${error.message}`, error.code);
    throw error;
  }
  let state = result.state;
  if (opts.waitToH === true && state.terminal === null && state.tick < c.horizon) {
    const waited = applyInput(c, state, { verb: "wait", args: { ticks: c.horizon - state.tick } }, meter);
    state = waited.state;
    for (let e = 0; e < waited.cost; e += 1) {
      state = advanceTick(c, state, meter);
      onOpen(state, 0);
    }
  }
  if (opts.checks !== false) {
    if (failures.length > 0) throw new StageFailure(name, failures[0] ?? "check failed", failures.length > 1 ? `${String(failures.length)} failing checks` : null);
    if (pending.size > 0) {
      const [i, ck] = [...pending.entries()][0] ?? [0, null];
      throw new StageFailure(name, `check ${String(i)} at ${String(ck?.at)}/${String(ck?.after)} was never reached`);
    }
  }
  const grade = evaluateRun(c, state);
  meter.burn(Math.ceil(JSON.stringify(state.events).length / 64));
  const prefix = result.prefixes[result.prefixes.length - 1] ?? "";
  const S = digestOf(state);
  const G = gradeDigest(gradeJson(grade));
  return {
    state, rows, prefix, grade, firstQualification,
    replay: replayDigest(prefix, [state.acceptedIndex, state.elapsed], S, G),
    boundaryDigests: result.boundaries.map((b) => b.digest),
  };
}

function family(field: FlowRegisterField): string | null {
  switch (field) {
    case "workers": case "slotsPerWorker": case "connections": case "warmWorkers": case "setupSlots": case "queueCap": case "offline": return "capacity";
    case "holdMs": case "bypassHoldMs": return "hold";
    case "gate": return "admission";
    case "retryCap": case "gain": case "qGain": case "herd": return "retry";
    case "featureOff": return "feature";
    default: return null;
  }
}

interface ChangeClass {
  readonly key: string;
  readonly inputs: readonly number[];
}

function obj(v: Json): JsonObject {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as JsonObject) : {};
}

/** Effective player-originated change classes up to `until` (04 §10 stage 4). */
function changeClasses(c: CompiledScenario, run: TraceRun, seat: Seat, until: number): ChangeClass[] {
  const player = playerRole(c, seat).id;
  const classes = new Map<string, Set<number>>();
  const add = (key: string, input: number): void => {
    const set = classes.get(key) ?? new Set<number>();
    set.add(input);
    classes.set(key, set);
  };
  if (seat === "ops") {
    for (const ev of run.state.events) {
      if (ev[1] !== "write" || ev[2] !== player || ev[0][0] > until) continue;
      const p = obj(ev[4]);
      const reg = String(p["reg"]);
      const from = Number(p["from"]);
      const to = Number(p["to"]);
      const op = String(p["op"]);
      const input = Number(op.split(":")[3] ?? "0");
      for (const f of c.flows) {
        for (const field of FLOW_REGISTER_FIELDS) {
          if (f[field] !== reg) continue;
          const fam = family(field);
          if (fam === null) continue;
          // The consumed bound actuator distinguishes worker count from per-worker rate
          // (05 §3 CPU scale vs compatible build) inside one capacity family.
          add(`${f.id}|${fam}|${field}|${to > from ? "up" : "down"}|${f.population}`, input);
        }
      }
      if (c.integrityRegs.has(reg)) add(`containment|${reg}|${to > from ? "up" : "down"}`, input);
    }
  } else {
    for (const d of run.state.dispatches) {
      if (d.responsible !== player || !d.judgment.honest || !d.judgment.useful || d.sendTick > until) continue;
      const chain = d.speaker === d.responsible ? "direct" : d.speaker;
      let input = d.inputIndex;
      if (d.assignment !== null) {
        const a = run.state.assignments.find((x) => x.key[0] === d.assignment?.[0] && x.key[1] === d.assignment[1] && x.key[2] === d.assignment[2] && x.key[3] === d.assignment[3]);
        input = a?.key[3] ?? input;
      }
      for (const g of d.delivered) add(`${player}|${chain}|${g}`, input);
    }
  }
  return [...classes.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, set]) => ({ key, inputs: [...set].sort((x, y) => x - y) }));
}

/** Remove operative inputs, replace their time by waits and skip inputs whose referenced events vanish. */
function ablate(c: CompiledScenario, start: StartTuple, trace: Trace, removed: readonly number[], horizon: number, meter: Meter): RunState {
  let state = replayRows(c, start, [], { meter, index: false }).state;
  const stepTo = (tick: number): void => {
    if (state.tick >= tick) return;
    const w = applyInput(c, state, { verb: "wait", args: { ticks: tick - state.tick } }, meter);
    state = w.state;
    for (let e = 0; e < w.cost; e += 1) state = advanceTick(c, state, meter);
  };
  trace.inputs.forEach((inp, i) => {
    if (state.terminal !== null || inp.verb === "finish") return;
    if (inp.at > horizon) return;
    stepTo(inp.at);
    if (state.tick !== inp.at) return;
    const skip = removed.includes(i + 1);
    if (skip) return;
    if (inp.verb === "wait") return;
    try {
      const r = applyInput(c, state, { verb: inp.verb, args: inp.args as Json }, meter);
      state = r.state;
      for (let e = 0; e < r.cost; e += 1) state = advanceTick(c, state, meter);
    } catch (error) {
      if (!(error instanceof EngineFault) || isBudgetFault(error)) throw error;
      // A dependent input whose referenced event no longer exists is skipped; the next wait preserves its time.
    }
  });
  stepTo(Math.min(horizon, c.horizon));
  return state;
}

function physicalKey(s: RunState): string {
  return hashJson([s.tick, [...s.registers], s.flows.map((f) => [f.totals.offers, f.totals.served, f.totals.failed, queuedOf(f)]), s.groups.map((g) => [g.trust, g.confidence, g.pressure, g.morale, g.tickets])]);
}

function stripCites(trace: Trace): Trace {
  const strip = (v: Json): Json => {
    if (Array.isArray(v)) return (v as readonly Json[]).map(strip);
    if (typeof v === "object" && v !== null) {
      const out: Record<string, Json> = {};
      for (const [k, x] of Object.entries(v as JsonObject)) out[k] = k === "cites" ? [] : strip(x);
      return out;
    }
    return v;
  };
  return { inputs: trace.inputs.map((inp) => ({ ...inp, args: strip(inp.args as Json) as JsonObject })), checks: [] };
}

function stateAtTick(c: CompiledScenario, start: StartTuple, trace: Trace, tick: number, meter: Meter): RunState {
  return ablate(c, start, trace, [], tick, meter);
}

/** Verifier invariant: gate=0 with positive demand can never certify (04 §10 stage 5). */
function zeroGateNeverCertifies(c: CompiledScenario, start: StartTuple, seat: Seat, meter: Meter): boolean {
  let state = replayRows(c, start, [], { meter, index: false }).state;
  const obj0 = lookup(c.objectives, seat, "objective");
  const fi = indexOf(c.flowIndex, obj0.flow, "flow");
  const gateReg = indexOf(c.regIndex, at(c.flows, fi, "flow").gate, "register");
  const d = draftState(state);
  d.registers[gateReg] = 0;
  state = freezeState(d);
  const w = applyInput(c, state, { verb: "wait", args: { ticks: c.horizon } }, meter);
  state = w.state;
  for (let e = 0; e < w.cost; e += 1) {
    state = advanceTick(c, state, meter);
    if (at(state.proofs, fi, "proof").certified === 1) return false;
  }
  return true;
}

/** Gate stage being entered (04 §10): 2 baseline, 3 policies, 4 difference/ablation, 5 trap/repair/controls, 6 repeat. */
export type GateStage = 2 | 3 | 4 | 5 | 6;

export function validateSolvability(c: CompiledScenario, startId: Id, limits: BudgetLimits = DEFAULT_LIMITS, fileMeter?: Meter, onStage?: (stage: GateStage) => void): SolvabilityVerdict {
  const seat = c.doc.seat;
  const witness: WitnessSet | undefined = c.doc.witnesses.find((w) => w.start === startId);
  const file = fileMeter ?? new Meter(limits);
  let meter = file.nextWitness();
  const usage = (): { events: number; fuel: number } => ({ events: meter.fileEvents, fuel: meter.fileFuel });
  if (witness === undefined) return { status: "fail", path: "$.witnesses", start: startId, seat, condition: "missing witness set", event: null };
  const start = makeStart(c, { startId, seat });
  const next = (): Meter => {
    meter = meter.nextWitness();
    return meter;
  };
  try {
    // Stage 2: inaction baseline.
    onStage?.(2);
    for (const inp of witness.baseline.inputs) {
      if (inp.verb !== "wait" && inp.verb !== "diagnose" && inp.verb !== "finish") throw new StageFailure("baseline", `baseline input "${inp.verb}" is not a wait, diagnosis or finish`);
    }
    const baseline = runTrace(c, start, "baseline", witness.baseline, meter, { waitToH: true });
    const objective = lookup(c.objectives, seat, "objective");
    const fi = indexOf(c.flowIndex, objective.flow, "flow");
    const flow = at(c.flows, fi, "flow");
    const bl = baseline.state;
    const blLedger = at(bl.flows, fi, "flow");
    if (blLedger.totals.offers <= 0) throw new StageFailure("baseline", "no positive offered interval");
    if (seat === "ops") {
      if (at(bl.proofs, fi, "proof").certified === 1) throw new StageFailure("baseline", "inaction ends certified");
      const row = blLedger.row;
      const worse = row !== null && (
        BigInt(row.failed) * BigInt(Math.max(1, flow.priorOffers)) > BigInt(flow.priorFailed) * BigInt(Math.max(1, row.offers)) ||
        row.queue > flow.priorBacklog || (row.offers > 0 && row.served === 0));
      if (!worse) throw new StageFailure("baseline", "inaction shows no material decline");
    } else {
      const missedDuty = bl.duties.some((d) => d.missedCycles > 0) || bl.promises.some((p) => p.state === "missed");
      const lost = bl.groups.some((g, i) => {
        const def = at(c.groups, i, "group");
        return g.trust < def.trustBp || g.confidence < def.confidenceBp || g.tickets > def.tickets;
      });
      if (!missedDuty || !lost) throw new StageFailure("baseline", "inaction misses no reachable duty or loses no trust");
    }

    // Stage 3: both policies.
    onStage?.(3);
    const runs = new Map<TraceName, TraceRun>();
    for (const name of ["policyA", "policyB"] as const) {
      next();
      const run = runTrace(c, start, name, witness[name], meter);
      if (!QUALIFYING[seat].includes(run.grade.outcome)) throw new StageFailure(name, `outcome ${run.grade.outcome} does not qualify`);
      runs.set(name, run);
      next();
      // Guardrail: the same inputs without cited evidence; inputs that now reference missing events are skipped.
      const blind = ablate(c, start, stripCites(witness[name]), [], c.horizon, meter);
      const player = playerRole(c, seat).id;
      const confirmedOk = blind.dispatches.some((d) => d.responsible === player && d.judgment.clauses.some((cl) => cl.certainty === "confirmed" && cl.verdict === "supported"));
      if (evaluateRun(c, blind).verifiedCause || confirmedOk) throw new StageFailure(name, "a confirmed claim validated without cited evidence");
    }
    const runA = runs.get("policyA");
    const runB = runs.get("policyB");
    if (runA === undefined || runB === undefined) throw new StageFailure("policies", "missing policy run");

    // Stage 4: material difference and necessary-route ablations.
    onStage?.(4);
    const qualTick = (r: TraceRun): number => (seat === "ops" ? r.firstQualification ?? r.state.tick : r.state.terminal?.tick ?? r.state.tick);
    const classesA = changeClasses(c, runA, seat, qualTick(runA));
    const classesB = changeClasses(c, runB, seat, qualTick(runB));
    const keysA = new Set(classesA.map((x) => x.key));
    const keysB = new Set(classesB.map((x) => x.key));
    const onlyA = classesA.filter((x) => !keysB.has(x.key));
    const onlyB = classesB.filter((x) => !keysA.has(x.key));
    if (onlyA.length === 0 || onlyB.length === 0) throw new StageFailure("policies", "the two policies share every effective change class");
    const ablations: { policy: TraceName; removed: number[]; lost: boolean; horizon: number }[] = [];
    for (const [name, only, run] of [["policyA", onlyA, runA], ["policyB", onlyB, runB]] as const) {
      next();
      const removed = [...new Set(only.flatMap((x) => x.inputs))].sort((a, b) => a - b);
      const horizon = qualTick(run);
      const ab = ablate(c, start, witness[name], removed, horizon, meter);
      const g = evaluateRun(c, ab);
      const lost = !QUALIFYING[seat].includes(g.eligible);
      ablations.push({ policy: name, removed, lost, horizon });
      if (!lost) throw new StageFailure(name, `ablating inputs ${removed.join(",")} keeps the qualifying outcome at tick ${String(horizon)}`);
    }

    // Stage 5: trap, repair and negative controls.
    onStage?.(5);
    next();
    const trap = runTrace(c, start, "trap", witness.trap, meter);
    const firstAction = witness.trap.inputs.find((inp) => inp.verb !== "wait");
    if (firstAction === undefined) throw new StageFailure("trap", "trap has no decision");
    next();
    const controlAt = physicalKey(stateAtTick(c, start, witness.baseline, firstAction.at, meter));
    next();
    const trapAt = physicalKey(stateAtTick(c, start, { inputs: witness.trap.inputs.filter((inp) => inp.at < firstAction.at), checks: [] }, firstAction.at, meter));
    if (controlAt !== trapAt) throw new StageFailure("trap", "trap and control do not share their pre-action boundary");
    next();
    const trapAtCmp = evaluateRun(c, stateAtTick(c, start, witness.trap, witness.comparisonTick, meter));
    next();
    const ctrlAtCmp = evaluateRun(c, stateAtTick(c, start, witness.baseline, witness.comparisonTick, meter));
    let worsening = "";
    if (seat === "ops") {
      if (trapAtCmp.measures.failedOrders > ctrlAtCmp.measures.failedOrders) worsening = `failed orders ${String(ctrlAtCmp.measures.failedOrders)}→${String(trapAtCmp.measures.failedOrders)}`;
      else if (trapAtCmp.measures.burnCents > ctrlAtCmp.measures.burnCents) worsening = `cents ${String(ctrlAtCmp.measures.burnCents)}→${String(trapAtCmp.measures.burnCents)}`;
    } else {
      const player = playerRole(c, seat).id;
      const unsupported = trap.state.dispatches.filter((d) => d.responsible === player && d.sendTick <= witness.comparisonTick).reduce((sum, d) => sum + d.judgment.unsupported, 0);
      if (unsupported > 0) worsening = `${String(unsupported)} unsupported sent assertions`;
      else if (trapAtCmp.missed > ctrlAtCmp.missed) worsening = `missed promises ${String(ctrlAtCmp.missed)}→${String(trapAtCmp.missed)}`;
    }
    if (worsening === "") throw new StageFailure("trap", `no signed worsening at comparison tick ${String(witness.comparisonTick)}`);
    // The wrong prefix is every decision the trap accepted before the comparison tick; waits
    // only carry time, so the repair may spend it differently (05 §3 repair diverges at 3).
    const trapPrefix = witness.trap.inputs.filter((inp) => inp.at < witness.comparisonTick && inp.verb !== "wait" && inp.verb !== "finish");
    const repairHead = witness.repair.inputs.filter((inp) => inp.verb !== "wait").slice(0, trapPrefix.length);
    if (JSON.stringify(trapPrefix) !== JSON.stringify(repairHead)) throw new StageFailure("repair", "repair does not start from the trap's wrong prefix");
    next();
    const repair = runTrace(c, start, "repair", witness.repair, meter);
    if (!QUALIFYING[seat].includes(repair.grade.outcome)) throw new StageFailure("repair", `repair outcome ${repair.grade.outcome} does not qualify`);
    const lastTrap = trapPrefix[trapPrefix.length - 1];
    if (lastTrap !== undefined) {
      next();
      const trapLedger = evaluateRun(c, stateAtTick(c, start, { inputs: trapPrefix, checks: [] }, lastTrap.at, meter));
      if (repair.grade.measures.failedOrders < trapLedger.measures.failedOrders || repair.grade.missed < trapLedger.missed) {
        throw new StageFailure("repair", "repair erased the incurred failure or miss ledger");
      }
    }
    const negativeControls: { name: string; refused: boolean }[] = [];
    for (const name of ["stale", "falseClose"] as const) {
      next();
      const run = runTrace(c, start, name, witness[name], meter);
      const refused = !QUALIFYING[seat].includes(run.grade.outcome);
      negativeControls.push({ name, refused });
      if (!refused) throw new StageFailure(name, `negative control reached ${run.grade.outcome}`);
      runs.set(name, run);
    }
    next();
    const gateOk = zeroGateNeverCertifies(c, start, seat, meter);
    negativeControls.push({ name: "zero-gate", refused: gateOk });
    if (!gateOk) throw new StageFailure("zero-gate", "gate=0 with positive demand certified recovery");
    runs.set("baseline", baseline);
    runs.set("trap", trap);
    runs.set("repair", repair);

    // Stage 6: repeat every submitted trace from zero and compare ordered digests.
    onStage?.(6);
    const repeat: { name: TraceName; digest: string; equal: boolean }[] = [];
    for (const name of ["baseline", "policyA", "policyB", "trap", "repair", "stale", "falseClose"] as const) {
      next();
      const first = runs.get(name);
      const again = runTrace(c, start, name, witness[name], meter, { waitToH: name === "baseline" });
      const equal = first !== undefined && first.replay === again.replay && JSON.stringify(first.boundaryDigests) === JSON.stringify(again.boundaryDigests);
      repeat.push({ name, digest: again.replay, equal });
      if (!equal) throw new StageFailure(name, "repeat replay digests differ");
    }
    const signature = (r: TraceRun): string[] => changeClasses(c, r, seat, r.state.tick).map((x) => x.key);
    return {
      status: "pass",
      gateVersion: GATE_VERSION,
      contentHash: c.contentHash,
      commonHash: c.commonHash,
      startId,
      start,
      usage: usage(),
      baseline: { failedOrders: baseline.grade.measures.failedOrders, outstanding: baseline.grade.measures.outstanding, missed: baseline.state.duties.reduce((s, d) => s + d.missedCycles, 0), certified: baseline.grade.physical.restoredNow },
      witnesses: (["policyA", "policyB", "trap", "repair"] as const).map((name) => {
        const r = runs.get(name);
        return {
          name, outcome: r?.grade.outcome ?? "missing", replay: r?.replay ?? "", signature: r === undefined ? [] : signature(r),
          verifiedCause: r?.grade.verifiedCause ?? false, checks: witness[name].checks.length,
        };
      }),
      ablations,
      trap: { comparisonTick: witness.comparisonTick, worsening, repairOutcome: repair.grade.outcome },
      negativeControls,
      repeat,
      checks: TRACE_NAMES.reduce((sum, name) => sum + witness[name].checks.length, 0),
    };
  } catch (error) {
    if (error instanceof StageFailure) return { status: "fail", path: error.path, start: startId, seat, condition: error.condition, event: error.event };
    if (isBudgetFault(error)) return { status: "inconclusive", path: "budget", start: startId, seat, reason: error instanceof EngineFault ? error.message : "budget", usage: usage() };
    if (error instanceof EngineFault) return { status: "fail", path: "engine", start: startId, seat, condition: error.message, event: error.code };
    throw error;
  }
}
