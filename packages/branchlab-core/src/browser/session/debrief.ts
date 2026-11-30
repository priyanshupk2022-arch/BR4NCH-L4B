/**
 * Debrief host (04 §6 Postmortem, §8 Diff, §11 "Grade and debrief"; 06a S5). Runs on the engine
 * host side of the session store: it reads the immutable boundary handles the gateway indexed,
 * evaluates the selected boundary with `evaluateRun`, compares two branches with `diffBranches`
 * and returns typed, labelled data limited to what this seat could see. No `RunState` leaves here.
 *
 * Every reference of a mark resolves to a seat-visible record with its own time: a read or
 * delivered observation, the seat's own dispatch or diagnosis, or a proof interval. The decision
 * behind a mark is the input that produced the referenced record (its event key's input index).
 */
import type { JournalRow } from "../../contracts/replay.ts";
import type { EventKey, Id, Outcome, Seat } from "../../contracts/scenario.ts";
import type { Branch, Session } from "../../engine/applyAction.ts";
import { diffBranches } from "../../engine/diff.ts";
import type { BranchDiff, Signal } from "../../engine/diff.ts";
import type { Grade, Label } from "../../engine/evaluateRun.ts";
import { evaluateRun } from "../../engine/evaluateRun.ts";
import { indexOf, lookup } from "../../engine/model.ts";
import type { CompiledScenario } from "../../engine/model.ts";
import { projectSeat } from "../../engine/projectSeat.ts";
import type { Boundary } from "../../engine/replay.ts";
import type { RunState } from "../../engine/state.ts";
import { keyEq } from "../../engine/state.ts";
import type { PracticeSummary } from "../../local/practice.ts";
import type { DutyView, RunHeaderView, VerificationView } from "../../ui/view.ts";
import type { BoundaryRecord, BranchIndex } from "./branch-index.ts";
import { branchIndex } from "./branch-index.ts";
import type { FeedInput } from "./feed.ts";
import { feedState } from "./feed.ts";
import { humanizeId } from "./ops.ts";
import { rowLabel } from "./labels.ts";
import type { SessionStore } from "./store.ts";

export { rowLabel };
import { verificationView } from "./verify.ts";

export interface FactData {
  readonly id: string;
  readonly label: string;
  /** Sample, send or interval time of the record. */
  readonly tick: number;
  /** Time the seat received it, when different from `tick`. */
  readonly received: number | null;
  readonly detail: string | null;
}

export interface DecisionRef {
  readonly index: number;
  readonly tick: number;
  readonly label: string;
}

export interface CriterionData {
  readonly criterion: string;
  readonly value: number;
  readonly numerator: number;
  readonly denominator: number;
  readonly tick: number;
  readonly actor: string;
  readonly reason: string;
  readonly facts: readonly FactData[];
  readonly decisions: readonly DecisionRef[];
}

export interface AxisData {
  readonly axis: "service" | "evidence" | "collateral" | "comms";
  readonly score: number | null;
  readonly label: Label;
  readonly reason: string;
  readonly criteria: readonly CriterionData[];
}

export interface MeasureData {
  readonly ttrTicks: number | null;
  readonly firstUpdateTicks: number | null;
  readonly failedOrders: number;
  readonly outstanding: number;
  readonly refused: number;
  readonly retries: number;
  readonly featureOffers: number;
  readonly featureTicks: number;
  readonly burnCents: number;
  readonly blast: readonly { readonly id: Id; readonly label: string; readonly unit: string; readonly count: number; readonly size: number }[];
  readonly kept: number;
  readonly missed: number;
  readonly pendingPromises: number;
  /** Published unit prices of the objective flow (scenario content), in cents. */
  readonly orderCents: number | null;
  readonly featureCents: number | null;
  readonly featureLabel: string;
  readonly serviceLabel: string;
}

export interface GradeData {
  readonly seat: Seat;
  readonly tick: number;
  readonly terminal: boolean;
  readonly outcome: Outcome;
  readonly eligible: Outcome;
  readonly restoredNow: boolean;
  readonly firstPairEnd: number | null;
  readonly featureOff: boolean;
  readonly verifiedCause: boolean;
  readonly axes: readonly AxisData[];
  readonly measures: MeasureData;
}

export interface BranchInfo {
  readonly branchId: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly parentName: string | null;
  readonly from: { readonly tick: number; readonly decision: number; readonly kind: "predecision" | "tick" | "start" } | null;
  readonly headTick: number;
  readonly headIndex: number;
  readonly headDigest: string;
  readonly terminal: boolean;
  readonly lastInput: string | null;
}

export interface SignalData {
  readonly tick: number;
  readonly label: string;
  readonly a: string;
  readonly b: string;
}

export interface CompareData {
  readonly a: string;
  readonly b: string;
  readonly aName: string;
  readonly bName: string;
  readonly detached: boolean;
  readonly horizon: number;
  readonly endA: number;
  readonly endB: number;
  readonly ancestor: { readonly tick: number; readonly decision: number } | null;
  readonly sameThrough: boolean;
  readonly firstChange: { readonly index: number; readonly tick: number; readonly a: string | null; readonly b: string | null } | null;
  readonly firstSignal: SignalData | null;
  readonly diff: BranchDiff;
  readonly measuresA: MeasureData;
  readonly measuresB: MeasureData;
}

export interface DebriefData {
  readonly runId: string;
  readonly branchId: string;
  readonly seat: Seat;
  readonly seed: string;
  readonly startId: string;
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly contentHash: string;
  readonly incidentId: string;
  readonly reviewed: boolean;
  readonly dailyDate: string | null;
  readonly index: BranchIndex;
  readonly branches: readonly BranchInfo[];
  readonly selected: BoundaryRecord;
  readonly selectedDigest: string;
  readonly grade: GradeData;
  /** S4 view of the selected boundary: outcome, physical certificate, open work and recorded verdict. */
  readonly verify: VerificationView;
  readonly openWork: readonly DutyView[];
  readonly chronology: readonly DecisionRef[];
  readonly compare: CompareData | null;
  readonly practice: PracticeSummary;
  /** Billing-scope duties of this seat at the boundary (04 §6 "current feature and billing status"). */
  readonly billing: readonly { readonly what: string; readonly open: boolean; readonly acknowledged: boolean; readonly due: number | null; readonly closedAt: number | null }[];
  readonly incidentTitle: string;
}

export interface DebriefInput {
  readonly runId: string;
  readonly session: Session;
  readonly names: ReadonlyMap<string, string>;
  readonly playing: string;
  readonly nodeId: string | null;
  readonly compareWith: string | null;
  readonly startId: string;
  readonly reviewed: boolean;
  readonly header: RunHeaderView;
  readonly practice: PracticeSummary;
  readonly inputsOf: (branch: Branch) => readonly FeedInput[];
}

function entityLabel(c: CompiledScenario, id: Id): string {
  return c.entities.get(id)?.label ?? c.populations.get(id)?.label ?? humanizeId(id);
}

/** Seat-visible facts behind a mark's references. Records this seat never received are skipped. */
function factsOf(c: CompiledScenario, s: RunState, seat: Seat, refs: readonly EventKey[]): FactData[] {
  const out: FactData[] = [];
  for (const k of refs) {
    const id = k.join("-");
    const obs = s.observations.find((r) => keyEq(r.key, k));
    if (obs !== undefined) {
      if (!obs.seats.includes(seat)) continue;
      const def = c.observations.get(obs.obs);
      const value = obs.symbol !== null ? humanizeId(obs.symbol) : obs.value === null ? "— Unknown" : String(obs.value);
      out.push({ id, label: def?.label ?? humanizeId(obs.obs), tick: obs.sampleTick, received: obs.deliveryTick === obs.sampleTick ? null : obs.deliveryTick, detail: `${value} · ${obs.quality === "verified" ? "verified" : "attributed report"}` });
      continue;
    }
    const d = s.dispatches.find((x) => keyEq(x.key, k));
    if (d !== undefined) {
      out.push({ id, label: `Update to ${d.audiences.map((a) => entityLabel(c, a)).join(", ")}`, tick: d.sendTick, received: d.deliveryTick === d.sendTick ? null : d.deliveryTick, detail: `${String(d.judgment.clauses.length)} clause${d.judgment.clauses.length === 1 ? "" : "s"} · ${String(d.judgment.commitments.length)} commitment${d.judgment.commitments.length === 1 ? "" : "s"}` });
      continue;
    }
    const dx = s.diagnoses.submissions.find((x) => keyEq(x.key, k) && x.seat === seat);
    if (dx !== undefined) {
      out.push({ id, label: `Diagnosis · ${entityLabel(c, dx.path)}`, tick: dx.tick, received: null, detail: `${dx.certainty} · ${String(dx.cites.length)} cited` });
      continue;
    }
    const ev = s.events.find((e) => keyEq(e[0], k));
    if (ev !== undefined && ev[1] === "proofWindow") {
      const p = ev[4];
      const pass = typeof p === "object" && p !== null && !Array.isArray(p) ? (p as Readonly<Record<string, unknown>>)["pass"] : null;
      out.push({ id, label: "Proof interval", tick: k[0], received: null, detail: pass === 1 ? "passing" : "not passing" });
    }
  }
  return out;
}

function decisionsOf(c: CompiledScenario, rows: readonly JournalRow[], refs: readonly EventKey[]): DecisionRef[] {
  const seen = new Set<number>();
  const out: DecisionRef[] = [];
  for (const k of refs) {
    const i = k[3];
    if (i <= 0 || seen.has(i)) continue;
    const row = rows[i - 1];
    if (row === undefined) continue;
    seen.add(i);
    out.push({ index: i, tick: row.issueTick, label: rowLabel(c, row) });
  }
  return out.sort((a, b) => a.index - b.index);
}

function measuresOf(c: CompiledScenario, s: RunState, g: Grade): MeasureData {
  const objective = lookup(c.objectives, g.seat, "objective");
  const flow = c.flows[indexOf(c.flowIndex, objective.flow, "flow")];
  const register = (id: Id | undefined): number | null => {
    if (id === undefined) return null;
    const i = c.regIndex.get(id);
    return i === undefined ? null : s.registers[i] ?? null;
  };
  const blast = g.measures.blast.map(([id, unit, n]) => ({ id, label: c.populations.get(id)?.label ?? humanizeId(id), unit, count: n, size: c.populations.get(id)?.size ?? 0 }));
  return {
    ttrTicks: g.measures.ttrTicks,
    firstUpdateTicks: g.measures.firstUpdateMs === null ? null : Math.floor(g.measures.firstUpdateMs / 30_000),
    failedOrders: g.measures.failedOrders,
    outstanding: g.measures.outstanding,
    refused: g.measures.refused,
    retries: g.measures.retries,
    featureOffers: g.measures.featureOffers,
    featureTicks: g.measures.featureTicks,
    burnCents: g.measures.burnCents,
    blast,
    kept: g.kept,
    missed: g.missed,
    pendingPromises: s.promises.filter((p) => p.state === "pending").length,
    orderCents: register(flow?.orderCents),
    featureCents: register(flow?.featureCents),
    featureLabel: flow === undefined ? "feature" : entityLabel(c, flow.feature),
    serviceLabel: flow === undefined ? "service" : entityLabel(c, flow.service),
  };
}

export function gradeData(c: CompiledScenario, s: RunState, rows: readonly JournalRow[]): GradeData {
  const g = evaluateRun(c, s);
  const axes: AxisData[] = g.axes.map((ax) => ({
    axis: ax.axis,
    score: ax.score,
    label: ax.label,
    reason: ax.reason,
    criteria: ax.marks.map((m) => ({
      criterion: m.criterion, value: m.value, numerator: m.numerator, denominator: m.denominator, tick: m.tick, actor: entityLabel(c, m.actor), reason: m.reason,
      facts: factsOf(c, s, g.seat, m.refs), decisions: decisionsOf(c, rows, m.refs),
    })),
  }));
  return {
    seat: g.seat, tick: g.tick, terminal: g.terminal, outcome: g.outcome, eligible: g.eligible, restoredNow: g.physical.restoredNow,
    firstPairEnd: g.physical.firstPairEnd, featureOff: g.physical.featureOff, verifiedCause: g.verifiedCause, axes, measures: measuresOf(c, s, g),
  };
}

function boundaryOfRecord(session: Session, r: BoundaryRecord): Boundary | undefined {
  const b = session.branches.get(r.branchId);
  if (b === undefined) return undefined;
  for (let p = b.boundaries.length - 1; p >= 0; p -= 1) {
    const x = b.boundaries[p];
    if (x !== undefined && x.cursor[0] === r.cursor[0] && x.cursor[1] === r.cursor[1]) return x;
  }
  return undefined;
}

function fromOf(session: Session, b: Branch): BranchInfo["from"] {
  if (b.parent === null) return null;
  const parent = session.branches.get(b.parent.branchId);
  const [i, e] = b.parent.cursor;
  if (i === 0 && e === 0) return { tick: 0, decision: 1, kind: "start" };
  let lastForIndex: Boundary | undefined;
  let tick = 0;
  for (const x of parent?.boundaries ?? b.boundaries) {
    if (x.cursor[0] === i) lastForIndex = x;
    if (x.cursor[0] === i && x.cursor[1] === e) tick = x.tick;
  }
  const atEnd = lastForIndex !== undefined && lastForIndex.cursor[1] === e;
  return { tick, decision: atEnd ? i + 1 : i, kind: atEnd ? "predecision" : "tick" };
}

function signalText(sig: Signal | null): string {
  if (sig === null) return "not present";
  if (sig.id.startsWith("reaction:")) return `${humanizeId(sig.symbol ?? "reaction")} (${sig.value === null ? "no change" : `${sig.value > 0 ? "+" : ""}${String(sig.value)} bp trust`})`;
  const value = sig.symbol !== null ? humanizeId(sig.symbol) : sig.value === null ? "— Unknown" : String(sig.value);
  return `${value} · sampled at tick ${String(sig.sampleTick)}`;
}

function signalLabel(c: CompiledScenario, id: string): string {
  if (id.startsWith("reaction:")) return `People reaction · ${entityLabel(c, id.slice("reaction:".length))}`;
  return c.observations.get(id)?.label ?? humanizeId(id);
}

export function compareData(c: CompiledScenario, session: Session, names: ReadonlyMap<string, string>, aId: string, bId: string): CompareData | null {
  const a = session.branches.get(aId);
  const b = session.branches.get(bId);
  if (a === undefined || b === undefined) return null;
  const diff = diffBranches(c, a, b);
  const atA = lastAtTick(a.boundaries, diff.horizon);
  const atB = lastAtTick(b.boundaries, diff.horizon);
  const dv = diff.divergence;
  const sig = diff.firstSignal;
  const ancestorDecision = diff.ancestor === null ? 0 : diff.ancestor.cursor[0];
  return {
    a: aId, b: bId, aName: names.get(aId) ?? aId, bName: names.get(bId) ?? bId, detached: diff.detached, horizon: diff.horizon, endA: diff.endA, endB: diff.endB,
    ancestor: diff.ancestor === null ? null : { tick: diff.ancestor.tick, decision: ancestorDecision },
    sameThrough: !diff.detached && !diff.divergedByHorizon,
    firstChange: dv === null ? null : { index: dv.index, tick: dv.tick, a: dv.a === null ? null : rowLabel(c, dv.a), b: dv.b === null ? null : rowLabel(c, dv.b) },
    firstSignal: sig === null ? null : { tick: sig.tick, label: signalLabel(c, sig.id), a: signalText(sig.a), b: signalText(sig.b) },
    diff,
    measuresA: atA === undefined ? measuresOf(c, a.head.state, diff.a) : measuresOf(c, atA.state, diff.a),
    measuresB: atB === undefined ? measuresOf(c, b.head.state, diff.b) : measuresOf(c, atB.state, diff.b),
  };
}

function lastAtTick(boundaries: readonly Boundary[], T: number): Boundary | undefined {
  let best: Boundary | undefined;
  for (const x of boundaries) if (x.tick <= T) best = x;
  return best;
}

export function debriefData(input: DebriefInput): DebriefData | null {
  const { session, names } = input;
  const c = session.compiled;
  const playing = session.branches.get(input.playing);
  if (playing === undefined) return null;
  const index = branchIndex(session, { labelOf: (row) => rowLabel(c, row), verbLabel: (verb) => c.actions.get(verb)?.label ?? humanizeId(verb) });
  const fallback = index.records.find((r) => r.branchId === playing.branchId && r.kind === "endpoint");
  const selected = (input.nodeId === null ? undefined : index.byNode.get(input.nodeId)) ?? fallback;
  if (selected === undefined) return null;
  const handle = boundaryOfRecord(session, selected);
  const owner = session.branches.get(selected.branchId);
  if (handle === undefined || owner === undefined) return null;
  const rows = owner.rows.slice(0, handle.cursor[0]);
  const grade = gradeData(c, handle.state, rows);
  const projection = projectSeat(c, handle.state);
  const inputs = input.inputsOf(owner).filter((x) => x.index <= handle.cursor[0]);
  const feed = feedState(projection, inputs);
  const verify = verificationView({ compiled: c, feed, header: input.header });
  const branches: BranchInfo[] = index.order.flatMap((id) => {
    const b = session.branches.get(id);
    if (b === undefined) return [];
    const last = b.rows[b.rows.length - 1];
    return [{
      branchId: id, name: names.get(id) ?? id, parentId: b.parent?.branchId ?? null, parentName: b.parent === null ? null : names.get(b.parent.branchId) ?? null,
      from: fromOf(session, b), headTick: b.head.tick, headIndex: b.head.cursor[0], headDigest: b.head.digest, terminal: b.head.state.terminal !== null,
      lastInput: last === undefined ? null : rowLabel(c, last),
    }];
  });
  const compareWith = input.compareWith !== null && input.compareWith !== playing.branchId && session.branches.has(input.compareWith) ? input.compareWith : null;
  const compare = compareWith === null ? null : compareData(c, session, names, compareWith, playing.branchId);
  const start = session.start;
  const billing = projection.duties.flatMap((d) => {
    const def = c.duties.find((x) => x.id === d.id);
    return def?.kind === "billing" ? [{ what: entityLabel(c, d.id), open: d.open, acknowledged: d.acknowledged, due: d.dueTick, closedAt: d.closedAt }] : [];
  });
  return {
    billing,
    incidentTitle: humanizeId(c.doc.incidentId),
    runId: input.runId, branchId: playing.branchId, seat: start[9], seed: start[8], startId: input.startId, scenarioId: start[0], scenarioVersion: start[1],
    contentHash: start[2], incidentId: start[3], reviewed: input.reviewed, dailyDate: start[12], index, branches, selected, selectedDigest: handle.digest,
    grade, verify, openWork: verify.openWork, chronology: rows.map((r) => ({ index: r.index, tick: r.issueTick, label: rowLabel(c, r) })),
    compare, practice: input.practice,
  };
}

/** The debrief of a branch open in the store (engine host data from `debriefSource`). */
export function debriefOf(store: SessionStore, branchId: string, nodeId: string | null, compareWith: string | null, header: RunHeaderView): DebriefData | null {
  const source = store.debriefSource(branchId);
  if (source === null) return null;
  return debriefData({ ...source, playing: branchId, nodeId, compareWith, header });
}
