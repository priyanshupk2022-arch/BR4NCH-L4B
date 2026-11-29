/**
 * initRun (04 §2, §7): instantiate an admitted tuple. Mutation slots are drawn once in
 * sorted slot order; handover, tick-0 setup and one guard pass complete boundary 0.
 */
import type { StartTuple } from "../contracts/replay.ts";
import type { Seat, Start } from "../contracts/scenario.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import { at, indexOf, lookup } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { drawRange, parseSeed, seedRng } from "./prng.ts";
import { ENGINE_VERSION, PHASE, RULES_DIGEST } from "./rules.ts";
import type { FlowLedger, ProofEpoch, RunState } from "./state.ts";
import { freezeState } from "./state.ts";
import { guardPass } from "./transition.ts";
import { emit, emitObservation, enqueue, makeCtx } from "./world.ts";

export interface StartOptions {
  readonly startId?: string;
  readonly seat?: Seat;
  readonly dailyDate?: string | null;
  readonly dailyEdition?: string | null;
}

export function selectStart(c: CompiledScenario, startId?: string): Start {
  const st = startId === undefined ? c.doc.variation.starts[0] : c.starts.get(startId);
  if (st === undefined) throw new EngineFault("unknownId", `unknown start ${String(startId)}`, { start: startId ?? null });
  return st;
}

/** The pinned start tuple for an admitted file and start (04 §1 Replay identity). */
export function makeStart(c: CompiledScenario, options: StartOptions = {}): StartTuple {
  const st = selectStart(c, options.startId);
  const seat = options.seat ?? c.doc.seat;
  return [
    c.doc.scenarioId, c.doc.scenarioVersion, c.contentHash, c.doc.incidentId, ENGINE_VERSION, RULES_DIGEST,
    c.doc.generatorVersion, c.doc.rubricVersion, st.seed, seat, "standard", "standard", options.dailyDate ?? null, options.dailyEdition ?? null,
  ];
}

function emptyLedger(id: string, priorBacklog: number, priorFailed: number, words: number): FlowLedger {
  return {
    id,
    row: null,
    fifo: priorBacklog > 0 ? [[-1, -priorBacklog, priorBacklog]] : [],
    nextOrdinal: 0,
    initialBacklog: priorBacklog,
    priorFailed,
    totals: {
      offers: 0, admitted: 0, refused: 0, served: 0, backlogServed: 0, failed: 0, overflow: 0, retries: 0, timeouts: 0, delayed: 0,
      featureOffers: 0, featureTicks: 0, degraded: 0, burnCents: 0, slaBadMs: 0,
    },
    affected: new Array<number>(words).fill(0),
    featureLoss: [],
  };
}

function emptyProof(id: string): ProofEpoch {
  return {
    id, epoch: 0, startTick: 0, activationOp: null, openedBy: [], rows: 0, sumA: 0, sumD: 0, sumF: 0, resourceOk: true, integrityOk: true,
    firstRowTick: -1, hold: 0, windows: [], certified: 0, firstPairEnd: null, episodes: [],
  };
}

export function initRun(c: CompiledScenario, start: StartTuple, meter?: Meter): RunState {
  if (start[2] !== c.contentHash) throw new EngineFault("badInput", "start tuple content hash does not match the admitted file", {});
  if (start[4] !== ENGINE_VERSION || start[5] !== RULES_DIGEST) throw new EngineFault("badInput", "start tuple pins a different engine or rules edition", {});
  const seed = parseSeed(start[8]);
  let def: Start | undefined;
  for (const st of c.doc.variation.starts) if (st.seed === start[8]) def = st;
  if (def === undefined) throw new EngineFault("unknownId", `seed ${start[8]} is not an admitted start`, { seed: start[8] });
  const registers = c.registers.map((r) => r.initial);
  const setReg = (id: string, value: number, what: string): void => {
    const i = indexOf(c.regIndex, id, "register");
    const r = at(c.registers, i, "register");
    if (value < r.min || value > r.max) throw new EngineFault("outOfBounds", `${what} ${id}=${String(value)} outside [${String(r.min)},${String(r.max)}]`, { reg: id, value });
    registers[i] = value;
  };
  for (const [reg, value] of def.overrides) setReg(reg, value, "override");
  let rng = seedRng(seed);
  const mutations: [string, number][] = [];
  for (const slot of [...def.slots].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const draw = drawRange(rng, slot.lo, slot.hi);
    rng = draw.state;
    mutations.push([slot.id, draw.value]);
    setReg(slot.target, draw.value, "mutation");
  }
  const state: RunState = {
    start,
    tick: 0,
    acceptedIndex: 0,
    active: null,
    elapsed: 0,
    closedThroughTick: -1,
    terminal: null,
    rngWord: rng.word,
    rngDraws: rng.draws,
    mutations,
    registers,
    generations: c.registers.map(() => [0, null]),
    pending: { next: 0, items: [] },
    ruleLatches: c.rules.map((r) => ({ id: r.id, prior: 0, fires: 0, lastFire: -1 })),
    busyUntil: [],
    autoLatches: c.autos.map((a) => ({ id: a.id, prior: 0, pending: 0, fires: 0, lastAccepted: -1, reserved: 0 })),
    flows: c.flows.map((f) => emptyLedger(f.id, f.priorBacklog, f.priorFailed, Math.ceil(lookup(c.populations, f.population, "population").size / 32))),
    proofs: c.flows.map((f) => emptyProof(f.id)),
    observations: [],
    reads: [],
    citations: [],
    groups: c.groups.map((g) => ({
      id: g.id, trust: g.trustBp, confidence: g.confidenceBp, pressure: g.pressureBp, morale: g.moraleBp, tickets: g.tickets,
      lastHonest: -1, lastBriefing: -1, lastAssurance: -1, briefUntil: 0, reworkTickets: 0, silenceTicks: 0,
    })),
    duties: c.duties.map((d) => ({
      id: d.id, open: 0, openedAt: null, closedAt: null, cycle: 0, cycleDue: null, covered: 0, coveredCycles: 0, missedCycles: 0,
      overdue: 0, assignment: null, acknowledged: 0, liaisonCycles: 0,
    })),
    assignments: [],
    dispatches: [],
    corrections: [],
    promises: [],
    diagnoses: { submissions: [], waste: [], paid: [] },
    events: [],
  };
  const ctx = makeCtx(c, state, meter);
  ctx.phase = PHASE.changes;
  emit(ctx, state, PHASE.changes, "run-init", null, null, { seed: start[8], draws: rng.draws }, [], 0);
  for (const [slot, value] of mutations) {
    const target = def.slots.find((s) => s.id === slot)?.target ?? null;
    emit(ctx, state, PHASE.changes, "mutation", null, target, { slot, target, value }, [], 0);
  }
  // Launch hooks (04 §7): noise reports at selected opportunities; jitter is resolved by the guard pass.
  const hooks = c.doc.variation.hooks;
  if (hooks !== null) {
    const noise = mutations.find(([id]) => id === "e-noise")?.[1] ?? 0;
    hooks.noiseTicks.forEach((t, j) => {
      if (j % 10 < noise && t > 0) enqueue(ctx, state, t, PHASE.observations, hooks.noiseObs, 0, "obs", { obs: hooks.noiseObs, seat: null, mode: "observe" });
    });
  }
  ctx.phase = PHASE.observations;
  for (const h of c.doc.common.handover) {
    emitObservation(ctx, state, lookup(c.observations, h.obs, "observation"), PHASE.observations, 0, h.seat);
  }
  guardPass(ctx, state);
  ctx.phase = PHASE.actions;
  return freezeState(state);
}
