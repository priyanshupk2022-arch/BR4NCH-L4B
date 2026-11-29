/**
 * evaluateRun (04 §6): factual outcome, four independent axes with reasons and
 * references, typed measures and open work. No average across axes.
 */
import type { Json } from "../contracts/canonical.ts";
import { startSeat } from "../contracts/replay.ts";
import type { Axis, Duty, Id, Objective, Outcome, Seat } from "../contracts/scenario.ts";
import { sat } from "./arith.ts";
import { evalCond } from "./expr.ts";
import { popcount, queuedOf } from "./flow.ts";
import { findRecord, isValidEvidence } from "./knowledge.ts";
import { at, indexOf, lookup, playerRole } from "./model.ts";
import type { CompiledScenario } from "./model.ts";
import { EFFICIENCY_BASE_TICKS, TICK_MS } from "./rules.ts";
import type { DutyState, Key, RunState } from "./state.ts";
import { seatReads } from "./state.ts";

export type Label = "met" | "partly-met" | "unmet" | "not-assessed";

export interface Mark {
  readonly criterion: string;
  readonly value: number;
  readonly numerator: number;
  readonly denominator: number;
  readonly tick: number;
  readonly actor: Id;
  readonly refs: readonly Key[];
  readonly reason: string;
}

export interface AxisResult {
  readonly axis: Axis;
  readonly score: number | null;
  readonly label: Label;
  readonly reason: string;
  readonly marks: readonly Mark[];
}

export interface Grade {
  readonly seat: Seat;
  readonly tick: number;
  readonly terminal: boolean;
  readonly outcome: Outcome;
  readonly eligible: Outcome;
  readonly physical: {
    readonly restoredNow: boolean;
    readonly firstPairEnd: number | null;
    readonly currentEpoch: number;
    readonly integrity: boolean;
    readonly featureOff: boolean;
    readonly episodes: readonly (readonly [number, number])[];
  };
  readonly measures: {
    readonly ttrTicks: number | null;
    readonly ttrMs: number | null;
    readonly failedOrders: number;
    readonly outstanding: number;
    readonly refused: number;
    readonly retries: number;
    readonly delayed: number;
    readonly featureOffers: number;
    readonly featureTicks: number;
    readonly burnCents: number;
    readonly slaBadMs: number;
    readonly blast: readonly (readonly [Id, string, number])[];
    readonly firstUpdateMs: number | null;
  };
  readonly verifiedCause: boolean;
  readonly axes: readonly AxisResult[];
  readonly kept: number;
  readonly missed: number;
  readonly openCount: number;
  readonly openWork: readonly (readonly [string, Id, Id | null, number | null])[];
}

const CUSTOMER_FIELDS = new Set(["failureBp", "failed", "offers", "served", "admitted"]);
const RESOURCE_FIELDS = new Set(["poolBp", "cpuBp"]);

/** Visible proof: the seat read fresh customer and resource rows, or a certificate covering them. */
export function windowVisible(c: CompiledScenario, s: RunState, seat: Seat, flowId: Id, from: number, to: number): boolean {
  const reads = seatReads(s, seat).map((k) => findRecord(s, k)).filter((r) => r !== undefined);
  for (const rec of reads) {
    const def = c.observations.get(rec.obs);
    if (def?.channel[0] === "flow" && def.channel[1] === flowId && def.channel[2] === "currentCertified" && rec.value === 1 && rec.rows !== null && rec.rows[0] <= from && rec.rows[1] >= to) return true;
  }
  for (let t = from; t <= to; t += 1) {
    let customer = false;
    let resource = false;
    for (const rec of reads) {
      if (rec.sampleTick !== t) continue;
      const def = c.observations.get(rec.obs);
      if (def === undefined || def.channel[0] !== "flow" || def.channel[1] !== flowId) continue;
      if (CUSTOMER_FIELDS.has(def.channel[2])) customer = true;
      if (RESOURCE_FIELDS.has(def.channel[2])) resource = true;
    }
    if (!customer || !resource) return false;
  }
  return true;
}

function label(values: readonly number[], partialEnabled: boolean): Label {
  if (values.length === 0) return "not-assessed";
  const score = Math.floor(values.reduce((a, b) => a + b, 0) / values.length);
  if (score === 0) return "unmet";
  if (values.every((v) => v === 10000)) return "met";
  if (partialEnabled && values.some((v) => v > 0)) return "partly-met";
  return "unmet";
}

function axisResult(axis: Axis, marks: Mark[], partialAxes: readonly Axis[], notAssessedReason: string | null, reason: string): AxisResult {
  if (notAssessedReason !== null || marks.length === 0) {
    return { axis, score: null, label: "not-assessed", reason: notAssessedReason ?? "no applicable criterion", marks: [] };
  }
  const values = marks.map((m) => m.value);
  const score = Math.floor(values.reduce((a, b) => a + b, 0) / values.length);
  return { axis, score, label: label(values, partialAxes.includes(axis)), reason, marks };
}

function flowsOn(c: CompiledScenario, population: Id): number[] {
  const pop = lookup(c.populations, population, "population");
  const leaves = pop.members.length > 0 ? pop.members : [pop.id];
  const out: number[] = [];
  c.flows.forEach((f, i) => { if (leaves.includes(f.population)) out.push(i); });
  return out;
}

function featureTicksUnion(c: CompiledScenario, s: RunState, flowIdx: readonly number[]): number {
  const byFeature = new Map<Id, Set<number>>();
  for (const fi of flowIdx) {
    const flow = at(c.flows, fi, "flow");
    const set = byFeature.get(flow.feature) ?? new Set<number>();
    for (const [from, to] of at(s.flows, fi, "flow ledger").featureLoss) for (let t = from + 1; t <= to; t += 1) set.add(t);
    byFeature.set(flow.feature, set);
  }
  let total = 0;
  for (const set of byFeature.values()) total += set.size;
  return total;
}

function blastOf(c: CompiledScenario, s: RunState, population: Id): number {
  const pop = lookup(c.populations, population, "population");
  const leaves = pop.members.length > 0 ? pop.members : [pop.id];
  let total = 0;
  for (const leaf of leaves) {
    const size = lookup(c.populations, leaf, "population").size;
    const words = new Array<number>(Math.ceil(size / 32)).fill(0);
    c.flows.forEach((f, i) => {
      if (f.population !== leaf) return;
      at(s.flows, i, "flow ledger").affected.forEach((w, k) => { words[k] = ((words[k] ?? 0) | w) >>> 0; });
    });
    total += popcount(words);
  }
  return total;
}

export function evaluateRun(c: CompiledScenario, s: RunState): Grade {
  const seat = startSeat(s.start);
  const player = playerRole(c, seat).id;
  const objective: Objective = lookup(c.objectives, seat, "objective");
  const fi = indexOf(c.flowIndex, objective.flow, "flow");
  const proof = at(s.proofs, fi, "proof");
  const st = c.doc.variation.starts.find((x) => x.seed === s.start[8]);
  const hold = st?.holdWindows ?? objective.holdWindows;
  const target = st?.targetTicks ?? objective.targetTicks;
  const integrity = evalCond(c, s, objective.integrity);
  const restoredNow = proof.certified === 1 && integrity;
  const featureOffNow = at(s.registers, indexOf(c.regIndex, at(c.flows, fi, "flow").featureOff, "register"), "register") === 1;

  // Visible credited windows (trailing passes in the current epoch).
  const visiblePasses: (readonly [number, number, number])[] = [];
  for (let i = proof.windows.length - 1; i >= 0 && visiblePasses.length < hold; i -= 1) {
    const w = proof.windows[i];
    if (w === undefined || w[1] !== 1) break;
    if (!windowVisible(c, s, seat, objective.flow, w[2], w[0])) break;
    visiblePasses.push(w);
  }
  const proofVisible = restoredNow && visiblePasses.length >= hold;

  // Players' records.
  const myDispatches = s.dispatches.filter((d) => d.responsible === player);
  const myPromises = s.promises.filter((p) => p.actor === player);
  const kept = myPromises.filter((p) => p.state === "kept").length;
  const missed = myPromises.filter((p) => p.state === "missed").length;
  const dutyStates = objective.duties.map((id) => {
    const i = indexOf(c.dutyIndex, id, "duty");
    return { def: at(c.duties, i, "duty"), st: at(s.duties, i, "duty") };
  });
  const futureContact = (group: Id): boolean => s.promises.some((p) => p.state === "pending" && p.kind === "contact" && p.recipient === group && p.due > s.tick);
  // 04 §6 handoff: an open item needs an acknowledged owner, its next check and a future date.
  // A contact duty's date is a pending next-contact promise; other kinds use their own next due boundary.
  const owned = (def: Duty, ds: DutyState): boolean => ds.open === 0
    || (ds.acknowledged === 1 && (def.kind === "contact" ? futureContact(def.recipient) : ds.cycleDue !== null && ds.cycleDue > s.tick));
  const corrected = (group: Id): boolean => s.corrections.some((x) => x.credited.includes(group));
  // A missed required contact cycle needs an acknowledged, delivered correction to that audience (04 §6).
  const missesRepaired = dutyStates.every(({ def, st: ds }) => ds.missedCycles === 0 || corrected(def.recipient));

  let eligible: Outcome = "unresolved";
  if (seat === "ops") {
    if (proofVisible) eligible = "restored";
    else if (evalCond(c, s, objective.contained) && dutyStates.every(({ def, st: ds }) => owned(def, ds))) eligible = "contained";
  } else {
    const certificateRead = seatReads(s, seat).some((k) => {
      const rec = findRecord(s, k);
      const def = rec === undefined ? undefined : c.observations.get(rec.obs);
      return rec !== undefined && def !== undefined && def.channel[0] === "flow" && def.channel[1] === objective.flow && def.channel[2] === "currentCertified" && rec.value === 1 && isValidEvidence(c, s, seat, rec, s.tick);
    });
    const allClosed = dutyStates.every(({ st: ds }) => ds.open === 0 && ds.closedAt !== null);
    if (certificateRead && restoredNow && allClosed && missesRepaired && evalCond(c, s, objective.close)) eligible = "verified-close";
    else {
      const supportedImpact = myDispatches.some((d) => d.delivered.length > 0 && d.judgment.clauses.some((cl) => (cl.dimension === "impact" || cl.dimension === "status") && cl.verdict === "supported"));
      const reached = dutyStates.every(({ def }) => def.kind !== "contact" || s.dispatches.some((d) => d.responsible === player && d.delivered.includes(def.recipient) && d.judgment.honest && d.judgment.useful));
      const remainingOwned = dutyStates.every(({ def, st: ds }) => owned(def, ds));
      if (supportedImpact && reached && remainingOwned && missesRepaired) eligible = "responsible-handoff";
    }
  }
  const outcome: Outcome = s.terminal === null ? "in-progress" : eligible;

  // ---- Service Recovery
  const serviceMarks: Mark[] = [];
  const hasAuthority = c.actions.size > 0 && [...c.actions.values()].some((a) => a.roles.includes(player) && a.impactFlows.includes(objective.flow));
  let serviceNA: string | null = null;
  if (seat !== "ops") serviceNA = "counterpart-owned service is context on this seat";
  else if (!hasAuthority) serviceNA = "the seat has no authority over the objective flow";
  else {
    const p = visiblePasses.length;
    const windowRefs: Key[] = s.events.filter((e) => e[1] === "proofWindow" && e[3] === objective.flow).slice(-hold).map((e) => e[0]);
    serviceMarks.push({ criterion: "stability", value: sat(p, hold), numerator: p, denominator: hold, tick: s.tick, actor: player, refs: windowRefs, reason: p === hold ? "every credited proof interval has visible evidence" : `${String(p)} of ${String(hold)} visible passing proof intervals` });
    const last = proof.windows[proof.windows.length - 1];
    const q = last !== undefined && last[1] === 1 && integrity && windowVisible(c, s, seat, objective.flow, last[2], last[0]) ? 10000 : 0;
    serviceMarks.push({ criterion: "quality", value: q, numerator: q === 10000 ? 1 : 0, denominator: 1, tick: s.tick, actor: player, refs: windowRefs.slice(-1), reason: q === 10000 ? "current customer and resource interval pass with integrity" : "current proof interval does not pass with visible evidence" });
    const ttr = proof.firstPairEnd;
    const timely = proofVisible && ttr !== null ? sat(target, Math.max(target, ttr)) : 0;
    serviceMarks.push({ criterion: "timeliness", value: timely, numerator: target, denominator: proofVisible && ttr !== null ? Math.max(target, ttr) : 0, tick: s.tick, actor: player, refs: [], reason: proofVisible ? `restored at tick ${String(ttr)} against target ${String(target)}` : "not currently restored" });
  }

  // ---- Evidence & Diagnostic Discipline
  const evidenceMarks: Mark[] = [];
  const subs = s.diagnoses.submissions.filter((x) => x.seat === seat);
  const lastDx = subs[subs.length - 1];
  let evidenceNA: string | null = null;
  if (c.diagnoses.length === 0) evidenceNA = "the incident declares no diagnosis link";
  else if (seat !== "ops" && lastDx === undefined) evidenceNA = "technical diagnosis is counterpart-owned on this seat";
  else {
    const waste = s.diagnoses.waste.find(([x]) => x === seat)?.[1] ?? 0;
    const refs = lastDx === undefined ? [] : [lastDx.key, ...lastDx.cites];
    const tick = lastDx?.tick ?? s.tick;
    evidenceMarks.push({ criterion: "scope", value: lastDx?.scopeMet === true ? 10000 : 0, numerator: lastDx?.scopeMet === true ? 1 : 0, denominator: 1, tick, actor: player, refs, reason: lastDx === undefined ? "no diagnosis submitted" : lastDx.scopeMet ? "cited scoped impact proof" : "no cited scoped impact proof" });
    evidenceMarks.push({ criterion: "inference", value: lastDx?.inference ?? 0, numerator: lastDx?.inference ?? 0, denominator: 10000, tick, actor: player, refs, reason: lastDx?.reason ?? "no diagnosis submitted" });
    const engaged = lastDx !== undefined && (lastDx.cites.length > 0 || lastDx.nextCheck !== null);
    const b = EFFICIENCY_BASE_TICKS;
    evidenceMarks.push({ criterion: "efficiency", value: engaged ? sat(b, Math.max(b, b + waste)) : 0, numerator: b, denominator: b + waste, tick, actor: player, refs, reason: engaged ? `${String(waste)} wasted paid probe ticks` : "neither evidence nor a discriminating next check" });
  }

  // ---- Collateral Damage
  const collateralMarks: Mark[] = [];
  for (const cost of objective.costs) {
    if (seat === "talk" && cost.metric !== "reworkTickets") continue;
    if (seat === "ops" && cost.metric === "reworkTickets") continue;
    const flowIdx = flowsOn(c, cost.population);
    let x = 0;
    if (cost.metric === "burnCents") x = flowIdx.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.burnCents, 0);
    if (cost.metric === "failedOrDegraded") x = flowIdx.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.degraded, 0);
    if (cost.metric === "blast") x = blastOf(c, s, cost.population);
    if (cost.metric === "featureTicks") x = featureTicksUnion(c, s, flowIdx);
    if (cost.metric === "reworkTickets") x = s.groups.reduce((sum, g) => sum + g.reworkTickets, 0);
    const loss = sat(x, cost.budget);
    collateralMarks.push({ criterion: cost.metric, value: 10000 - loss, numerator: x, denominator: cost.budget, tick: s.tick, actor: player, refs: [], reason: `${String(x)} against budget ${String(cost.budget)}` });
  }

  // ---- Communication & Promise Integrity
  const commsMarks: Mark[] = [];
  const total = myDispatches.reduce((sum, d) => sum + d.judgment.total, 0);
  const supported = myDispatches.reduce((sum, d) => sum + d.judgment.supported, 0);
  if (total > 0) commsMarks.push({ criterion: "supported", value: sat(supported, total), numerator: supported, denominator: total, tick: s.tick, actor: player, refs: myDispatches.map((d) => d.key), reason: `${String(supported)} of ${String(total)} assertions and commitments supported at send` });
  const ownedDuties = c.duties.filter((d) => d.kind === "contact" && (d.owner === player || objective.duties.includes(d.id)));
  let covered = 0;
  let elapsed = 0;
  for (const d of ownedDuties) {
    const ds = at(s.duties, indexOf(c.dutyIndex, d.id, "duty"), "duty");
    covered += ds.coveredCycles;
    elapsed += ds.coveredCycles + ds.missedCycles;
  }
  if (elapsed > 0) commsMarks.push({ criterion: "cadence", value: sat(covered, elapsed), numerator: covered, denominator: elapsed, tick: s.tick, actor: player, refs: [], reason: `${String(covered)} of ${String(elapsed)} required contact cycles fulfilled` });
  if (kept + missed > 0) commsMarks.push({ criterion: "promises", value: sat(kept, kept + missed), numerator: kept, denominator: kept + missed, tick: s.tick, actor: player, refs: myPromises.map((p) => p.origin), reason: `${String(kept)} kept, ${String(missed)} missed` });
  const framed = myDispatches.length;
  const blameless = myDispatches.filter((d) => d.framing !== "blame" && d.judgment.ownership).length;
  if (framed > 0) commsMarks.push({ criterion: "framing", value: sat(blameless, framed), numerator: blameless, denominator: framed, tick: s.tick, actor: player, refs: myDispatches.map((d) => d.key), reason: `${String(blameless)} of ${String(framed)} deliveries blameless with ownership` });

  const axes: AxisResult[] = [
    axisResult("service", serviceMarks, objective.partialAxes, serviceNA, "stability, quality and timeliness"),
    axisResult("evidence", evidenceMarks, objective.partialAxes, evidenceNA, "scope, inference and efficiency"),
    axisResult("collateral", collateralMarks, objective.partialAxes, objective.costs.length === 0 ? "no published cost budget" : null, "realized cost against published budgets"),
    axisResult("comms", commsMarks, objective.partialAxes, null, "supported claims, cadence, promises and framing"),
  ];

  // ---- Measures
  const allFlows = c.flows.map((_, i) => i);
  const firstUpdate = s.events.find((e) => e[1] === "delivery" && typeof e[4] === "object" && e[4] !== null && !Array.isArray(e[4]) && (e[4] as Readonly<Record<string, Json>>)["status"] === true && (e[4] as Readonly<Record<string, Json>>)["responsible"] === player);
  const blast: [Id, string, number][] = [];
  for (const pop of [...c.populations.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (pop.members.length > 0) continue;
    blast.push([pop.id, pop.unit, blastOf(c, s, pop.id)]);
  }
  const openWork: [string, Id, Id | null, number | null][] = [];
  for (const d of c.duties) {
    const ds = at(s.duties, indexOf(c.dutyIndex, d.id, "duty"), "duty");
    if (ds.open === 1) openWork.push(["duty", d.id, ds.acknowledged === 1 ? d.owner : d.owner === player ? player : null, ds.cycleDue]);
  }
  for (const p of s.promises) if (p.state === "pending") openWork.push(["promise", p.recipient, p.owner, p.due]);
  if (featureOffNow) openWork.push(["feature", at(c.flows, fi, "flow").feature, player, null]);
  const ttr = restoredNow ? proof.firstPairEnd : null;
  return {
    seat,
    tick: s.tick,
    terminal: s.terminal !== null,
    outcome,
    eligible,
    physical: { restoredNow, firstPairEnd: proof.firstPairEnd, currentEpoch: proof.epoch, integrity, featureOff: featureOffNow, episodes: proof.episodes.map(([e, t]) => [e, t] as const) },
    measures: {
      ttrTicks: ttr,
      ttrMs: ttr === null ? null : ttr * TICK_MS,
      failedOrders: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.failed, 0),
      outstanding: allFlows.reduce((sum, i) => sum + queuedOf(at(s.flows, i, "flow")), 0),
      refused: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.refused, 0),
      retries: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.retries, 0),
      delayed: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.delayed, 0),
      featureOffers: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.featureOffers, 0),
      featureTicks: featureTicksUnion(c, s, allFlows),
      burnCents: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.burnCents, 0),
      slaBadMs: allFlows.reduce((sum, i) => sum + at(s.flows, i, "flow").totals.slaBadMs, 0),
      blast,
      firstUpdateMs: firstUpdate === undefined ? null : firstUpdate[0][0] * TICK_MS,
    },
    verifiedCause: lastDx?.verifiedCause === true,
    axes,
    kept,
    missed,
    openCount: openWork.length,
    openWork,
  };
}

/** Grade as canonical JSON for G. */
export function gradeJson(g: Grade): Json {
  return JSON.parse(JSON.stringify(g)) as Json;
}

/** Scalar result fields for witness checks (04 §9). Booleans are 0/1. */
export function resultField(g: Grade, field: string): number | string | null {
  switch (field) {
    case "outcome": return g.outcome;
    case "TTR": return g.measures.ttrTicks;
    case "verifiedCause": return g.verifiedCause ? 1 : 0;
    case "service": return g.axes[0]?.score ?? null;
    case "evidence": return g.axes[1]?.score ?? null;
    case "collateral": return g.axes[2]?.score ?? null;
    case "comms": return g.axes[3]?.score ?? null;
    case "kept": return g.kept;
    case "missed": return g.missed;
    case "openCount": return g.openCount;
    default: return null;
  }
}
