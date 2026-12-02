/**
 * Debrief data → S5 view, card and report documents, and capsule → S6 view (06a S5/S6, 06b §4
 * verification/postmortem, tree/diff, card/report). Pure: every number arrives from the engine
 * host (`debrief.ts`); this module only words and formats it, locale-independently.
 */
import type { Outcome, Seat } from "../../contracts/scenario.ts";
import type { Capsule, CapsuleOpenItem } from "../../local/capsule.ts";
import type { PracticeSummary } from "../../local/practice.ts";
import { clock, count, money, percent, signed, signedMoney, signedPoints } from "../../ui/format.ts";
import { MINUS } from "../../ui/format.ts";
import type {
  AxisView, BranchView, CardView, CompareView, DiffRowView, DutyView, PostmortemLive, PostmortemView, PracticeView, RunHeaderView, SharedView, TreeNodeView,
} from "../../ui/view.ts";
import type { BoundaryRecord } from "./branch-index.ts";
import type { AxisData, CompareData, DebriefData, MeasureData } from "./debrief.ts";
import { outcomeWords } from "./ops.ts";

const OUTCOMES: readonly Outcome[] = ["in-progress", "restored", "contained", "unresolved", "verified-close", "responsible-handoff"];

/** Words for a stored outcome string; an unknown value is shown as recorded. */
function outcomeText(value: string): string {
  const known = OUTCOMES.find((o) => o === value);
  return known === undefined ? value : outcomeWords(known);
}

export const EDITION = "Edition 1";

const AXIS_NAME: Readonly<Record<AxisData["axis"], string>> = {
  service: "Service Recovery",
  evidence: "Evidence & Diagnostic Discipline",
  collateral: "Collateral Damage",
  comms: "Communication & Promise Integrity",
};

export function seatTitleOf(seat: Seat): string {
  return seat === "ops" ? "OpsArena" : "TalkTrack";
}

function lowerFirst(text: string): string {
  return text.length === 0 ? text : text.charAt(0).toLowerCase() + text.slice(1);
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${count(n)} ${n === 1 ? one : many}`;
}

/** Shortest unique ID suffix for colliding display names (06b tree identity). */
export function displayName(branches: readonly { readonly branchId: string; readonly name: string }[], id: string): string {
  const b = branches.find((x) => x.branchId === id);
  if (b === undefined) return id.slice(0, 8);
  const others = branches.filter((o) => o.branchId !== id && o.name === b.name);
  if (others.length === 0) return b.name;
  let n = 6;
  while (n < id.length && others.some((o) => o.branchId.startsWith(id.slice(0, n)))) n += 1;
  return `${b.name} · ${id.slice(0, n)}`;
}

export function recordKindText(r: BoundaryRecord): string {
  switch (r.kind) {
    case "start":
      return "Start";
    case "tick":
      return r.inside === null ? "Tick · after arrivals" : `Tick · inside ${r.inside.label} ${String(r.inside.elapsed)} of ${String(r.inside.cost)}`;
    case "predecision":
      return `Before decision ${String(r.decision)}`;
    case "endpoint":
      return `Endpoint${r.lastInput === null ? "" : ` · includes ${r.lastInput}`}${r.terminal ? " · finished" : ""}`;
  }
}

function seatOutcome(d: DebriefData): string {
  const g = d.grade;
  const m = g.measures;
  const service = m.serviceLabel;
  const at = g.terminal ? "" : `In progress at ${clock(g.tick)} · `;
  if (g.seat === "ops") {
    if (g.restoredNow && m.ttrTicks !== null) return `${at}${service} restored in ${clock(m.ttrTicks)}${g.featureOff ? ` · ${lowerFirst(m.featureLabel)} still off` : ""}`;
    if (g.eligible === "contained") return `${at}${service} contained · owned handoff with ${plural(d.openWork.length, "open item")}`;
    return `${at}${service} not restored · ${plural(d.openWork.length, "open item")}`;
  }
  const update = m.firstUpdateTicks === null ? "no delivered update" : `first update delivered at ${clock(m.firstUpdateTicks)}`;
  const outcome = g.terminal ? g.outcome : g.eligible;
  const words = outcome === "unresolved" ? (g.terminal ? "ended unresolved" : "has no qualifying close or handoff yet") : outcomeWords(outcome);
  return `${at}This seat ${words} · ${update}`;
}

function physicalLine(d: DebriefData): string {
  const g = d.grade;
  const m = g.measures;
  const status = g.restoredNow ? `${m.serviceLabel} verified restored now` : `${m.serviceLabel} not verified restored`;
  const pair = g.firstPairEnd === null ? "no qualifying window pair yet" : `first qualifying pair ended ${clock(g.firstPairEnd)}`;
  const feature = g.featureOff ? `${m.featureLabel} off` : `${m.featureLabel} on`;
  return `Physical service · ${status} · ${pair} · ${feature}${g.seat === "talk" ? " · engineering context, not this seat’s grade" : ""}`;
}

function basisOf(a: AxisData): string {
  if (a.criteria.length === 0) return "No applicable criterion";
  const full = a.criteria.filter((c) => c.value === 10000).length;
  return `${String(full)} of ${String(a.criteria.length)} criteria at full credit`;
}

function axisView(a: AxisData): AxisView {
  return {
    id: a.axis,
    name: AXIS_NAME[a.axis],
    result: a.label,
    scoreBp: a.score,
    basis: basisOf(a),
    reason: a.label === "not-assessed" ? `Not assessed · ${a.reason}` : a.reason,
    criteria: a.criteria.map((c) => ({ criterion: c.criterion, numerator: c.numerator, denominator: c.denominator, actor: c.actor, tick: c.tick, reason: c.reason })),
  };
}

function nodeView(r: BoundaryRecord): TreeNodeView {
  return {
    id: r.nodeId, branchId: r.branchId, kind: r.kind, tick: r.tick, decision: r.kind === "start" ? null : r.decision, label: recordKindText(r), depth: r.depth,
    parentNodeId: r.parentNodeId, lastInput: r.lastInput, lane: r.lane, inside: r.inside === null ? null : `${r.inside.label} ${String(r.inside.elapsed)} of ${String(r.inside.cost)}`,
  };
}

function branchViews(d: DebriefData): BranchView[] {
  return d.branches.map((b) => ({
    id: b.branchId, name: b.name, title: null, parentId: b.parentId, parentName: b.parentName,
    from: b.from === null ? null : { kind: b.from.kind === "tick" ? "tick" : b.from.kind === "start" ? "start" : "predecision", tick: b.from.tick, decision: b.from.decision },
  }));
}

function ttrText(m: MeasureData): string {
  return m.ttrTicks === null ? "Not restored" : clock(m.ttrTicks);
}

function blastText(m: MeasureData): string {
  const hit = m.blast.find((b) => b.count > 0) ?? m.blast[0];
  if (hit === undefined) return "Blast radius unavailable · no population declared";
  return `${count(hit.count)} ${hit.unit} affected · ${hit.label}`;
}

/** First nonzero observed cost: feature loss, failed orders, missed promises, outstanding (04 §6). */
export function costLine(m: MeasureData, horizon: number): string {
  const feature = lowerFirst(m.featureLabel);
  if (m.featureOffers > 0) {
    return m.featureCents === null
      ? `${count(m.featureOffers)} offers without ${feature}`
      : `${count(m.featureOffers)} offers without ${feature} × ${money(m.featureCents)} · ${money(m.featureOffers * m.featureCents)} estimated contribution lost`;
  }
  if (m.failedOrders > 0) {
    return m.orderCents === null
      ? `${plural(m.failedOrders, "distinct failed order")}`
      : `${plural(m.failedOrders, "distinct failed order")} × ${money(m.orderCents)} · ${money(m.failedOrders * m.orderCents)} estimated contribution lost`;
  }
  if (m.missed > 0) return `${plural(m.missed, "missed promise")}`;
  if (m.outstanding > 0) return `${plural(m.outstanding, "order")} still outstanding`;
  return `No measured cost through ${clock(horizon)} · 0 failed orders, 0 offers without ${feature}, 0 missed promises`;
}

function dutyLine(d: DutyView): string {
  return `${d.what} · ${d.owner ?? "Unassigned"} · ${d.check ?? "no next check"} · next contact ${d.contactTick === null ? "Unscheduled" : clock(d.contactTick)}`;
}

function signedTtr(delta: number): string {
  if (delta === 0) return "0:00";
  return delta > 0 ? `+${clock(delta)} later` : `${MINUS}${clock(-delta)} earlier`;
}

function diffRows(cmp: CompareData): DiffRowView[] {
  const { diff, measuresA: a, measuresB: b } = cmp;
  // One population in its own unit: the first that either side touched (units never add up).
  const at = Math.max(0, a.blast.findIndex((x, i) => x.count > 0 || (b.blast[i]?.count ?? 0) > 0));
  const blastA = a.blast[at]?.count ?? 0;
  const blastB = b.blast[at]?.count ?? 0;
  const unit = `${a.blast[at]?.unit ?? "persons"} · ${a.blast[at]?.label ?? "population"}`;
  const feature = lowerFirst(a.featureLabel);
  const ttrDelta = diff.deltas.ttrTicks === null ? "Not comparable · not both restored" : signedTtr(diff.deltas.ttrTicks);
  const rows: DiffRowView[] = [
    { measure: `Time to restore ${lowerFirst(a.serviceLabel)}`, unit: "m:ss after onset", a: ttrText(a), b: ttrText(b), delta: ttrDelta },
    { measure: "Distinct failed orders after onset", unit: "original orders", a: count(a.failedOrders), b: count(b.failedOrders), delta: `${signed(diff.deltas.failedOrders)}${diff.deltas.failedOrders === 0 ? "" : " orders"}` },
    { measure: `Offers without ${feature}`, unit: "offers", a: count(a.featureOffers), b: count(b.featureOffers), delta: `${signed(diff.deltas.featureOffers)}${diff.deltas.featureOffers === 0 ? "" : " offers"}` },
    { measure: "Estimated lost contribution", unit: "dollars, scenario prices", a: money(a.burnCents), b: money(b.burnCents), delta: signedMoney(diff.deltas.burnCents) },
    { measure: `${a.featureLabel} off`, unit: "m:ss of feature-off time", a: clock(a.featureTicks), b: clock(b.featureTicks), delta: diff.deltas.featureTicks === 0 ? "0:00" : diff.deltas.featureTicks > 0 ? `+${clock(diff.deltas.featureTicks)}` : `${MINUS}${clock(-diff.deltas.featureTicks)}` },
    { measure: "Orders still outstanding", unit: "orders at the horizon", a: count(a.outstanding), b: count(b.outstanding), delta: signed(diff.deltas.outstanding) },
    { measure: "Unique blast radius", unit, a: count(blastA), b: count(blastB), delta: signed(blastB - blastA) },
    { measure: "Promises kept / missed", unit: "matured explicit promises", a: `${count(a.kept)} / ${count(a.missed)}`, b: `${count(b.kept)} / ${count(b.missed)}`, delta: `${signed(diff.deltas.kept)} / ${signed(diff.deltas.missed)}` },
  ];
  for (const [axis, delta] of diff.deltas.axes) {
    const ax = diff.a.axes.find((x) => x.axis === axis);
    const bx = diff.b.axes.find((x) => x.axis === axis);
    rows.push({
      measure: AXIS_NAME[axis], unit: "axis score, independent", a: ax?.score === null || ax === undefined ? "Not assessed" : percent(ax.score), b: bx?.score === null || bx === undefined ? "Not assessed" : percent(bx.score),
      delta: delta === null ? "Not comparable" : signedPoints(delta),
    });
  }
  return rows;
}

export function compareView(cmp: CompareData, names: readonly { readonly branchId: string; readonly name: string }[]): CompareView {
  const a = displayName(names, cmp.a);
  const b = displayName(names, cmp.b);
  const T = cmp.horizon;
  const ends = `Full ends · ${a} ${clock(cmp.endA)} · ${b} ${clock(cmp.endB)}`;
  if (cmp.detached) {
    return {
      a, b, horizonTick: T, commonThrough: "Detached histories · no common ancestor", firstChange: "No attributed decision · different roots or editions",
      firstSignal: "Not compared", rows: diffRows(cmp).map((r) => ({ ...r, delta: "Not attributed" })), uncovered: null, detached: true, ends,
    };
  }
  const anc = cmp.ancestor;
  const commonThrough = cmp.sameThrough ? `Same decisions through ${clock(T)}` : anc === null ? "Common start" : `Common ancestor · after decision ${String(anc.decision)} at ${clock(anc.tick)}`;
  const fc = cmp.firstChange;
  const firstChange = fc === null || cmp.sameThrough
    ? `No changed decision through ${clock(T)}`
    : `Decision ${String(fc.index)} at ${clock(fc.tick)} · ${a}: ${fc.a ?? "no decision"} · ${b}: ${fc.b ?? "no decision"}`;
  const sig = cmp.firstSignal;
  const firstSignal = sig === null ? "No different signal yet" : `${sig.label} at ${clock(sig.tick)} · ${a}: ${sig.a} · ${b}: ${sig.b}`;
  const unc = cmp.diff.uncovered;
  return {
    a, b, horizonTick: T, commonThrough, firstChange, firstSignal, rows: diffRows(cmp),
    uncovered: unc === null ? null : `${clock(unc.from)}–${clock(unc.to)} on ${unc.longer === "a" ? a : b} only · not compared`,
    detached: false, ends,
  };
}

function practiceView(p: PracticeSummary, d: DebriefData, otherSeat: { readonly href: string; readonly label: string } | null): PracticeView {
  const m = d.grade.measures;
  const metricName = p.metric === "ttr" ? "time to restore" : "time to first delivered update";
  const single = p.metric === "ttr"
    ? (m.ttrTicks === null ? "Not restored" : `Time to restore ${clock(m.ttrTicks)}`)
    : (m.firstUpdateTicks === null ? "No delivered update" : `First delivered update ${clock(m.firstUpdateTicks)}`);
  const withWord = p.metric === "ttr" ? "restored" : "with a delivered update";
  const withoutWord = p.metric === "ttr" ? "unresolved" : "without a delivered update";
  const mean = p.runs === 0
    ? `No finished run of this incident in ${seatTitleOf(p.seat)} on this device yet`
    : p.meanMs === null
      ? `Mean ${metricName} unavailable · 0 ${withWord} · ${String(p.without)} ${withoutWord}`
      : `Mean ${metricName} ${clock(Math.round(p.meanMs / 30_000))}${p.meanMs % 30_000 === 0 ? "" : ` (${String(p.meanMs)} ms)`} · ${String(p.withValue)} ${withWord} · ${String(p.without)} ${withoutWord}`;
  const runs = p.values.map((v, i) => ({ label: `Run ${String(i + 1)} · Seed ${v.seed} · ${outcomeText(v.outcome)}`, value: v.ms === null ? (p.metric === "ttr" ? "Not restored" : "No delivered update") : clock(v.ms / 30_000) }));
  const responder = p.responder.earned && p.responder.by !== null
    ? `Responder · earned on Seed ${p.responder.by.seed} (${outcomeText(p.responder.by.outcome)})`
    : `Responder · needs one qualifying ${p.seat === "ops" ? "restoration" : "verified close or owned handoff"} on a reviewed case`;
  const investigator = p.investigator.earned
    ? `Systems Investigator · verified causes on Seeds ${p.investigator.seeds.join(" and ")}`
    : `Systems Investigator · ${String(p.investigator.seeds.length)} of 2 distinct reviewed seeds with a verified cause${p.investigator.seeds.length === 0 ? "" : ` (Seed ${p.investigator.seeds.join(", ")})`}${p.responder.earned ? "" : " · Responder first"}`;
  return {
    single, mean, population: `Population · ${d.incidentTitle} · ${seatTitleOf(p.seat)} · finished branches on this device · ${plural(p.runs, "run")}`,
    runs, responder, investigator, otherSeat,
  };
}

export function cardView(d: DebriefData, link: string | null): CardView {
  const m = d.grade.measures;
  const time = d.seat === "ops"
    ? (m.ttrTicks === null ? "Not restored" : `Time to restore ${clock(m.ttrTicks)}`)
    : (m.firstUpdateTicks === null ? "No delivered update" : `First delivered update ${clock(m.firstUpdateTicks)}`);
  return {
    incident: d.incidentTitle,
    caseId: `${d.scenarioId}@${d.scenarioVersion}`,
    seatTitle: seatTitleOf(d.seat),
    seed: Number(d.seed),
    edition: EDITION,
    outcome: outcomeWords(d.grade.terminal ? d.grade.outcome : d.grade.eligible),
    time,
    blast: blastText(m),
    cost: costLine(m, d.grade.tick),
    openDuties: d.openWork.length === 0 ? ["No open work at this boundary"] : d.openWork.map(dutyLine),
    replayId: replayIdOf(d),
    link,
  };
}

export function replayIdOf(d: DebriefData): string {
  return `${d.runId.slice(0, 8)}-${d.selectedDigest.slice(0, 12)}`;
}

export interface PostmortemExtras {
  readonly header: RunHeaderView;
  readonly otherSeat: { readonly href: string; readonly label: string } | null;
  readonly link: PostmortemLive["link"];
}

export function postmortemView(d: DebriefData, extras: PostmortemExtras): PostmortemView {
  const names = d.branches.map((b) => ({ branchId: b.branchId, name: b.name }));
  const nodes = d.index.records.map(nodeView);
  const selectedName = displayName(names, d.selected.branchId);
  const criteria: Record<string, { criterion: string; facts: { label: string; tick: number; received: number | null; detail: string | null }[]; decisions: { label: string; tick: number; nodeId: string | null }[] }[]> = {};
  for (const ax of d.grade.axes) {
    criteria[ax.axis] = ax.criteria.map((c) => ({
      criterion: c.criterion,
      facts: c.facts.map((f) => ({ label: f.label, tick: f.tick, received: f.received, detail: f.detail })),
      decisions: c.decisions.map((x) => ({
        label: `Decision ${String(x.index)} · ${x.label} at ${clock(x.tick)}`,
        tick: x.tick,
        nodeId: d.index.records.find((r) => r.kind === "predecision" && r.decision === x.index && (r.branchId === d.selected.branchId || r.depth === 0))?.nodeId ?? null,
      })),
    }));
  }
  const verdict = d.verify.verdict;
  const compare = d.compare === null ? null : compareView(d.compare, names);
  return {
    header: extras.header,
    outcome: seatOutcome(d),
    physical: physicalLine(d),
    horizonTick: d.grade.tick,
    axes: d.grade.axes.map(axisView),
    branches: branchViews(d),
    nodes,
    selectedNodeId: d.selected.nodeId,
    compareWith: d.compare?.a ?? null,
    compare,
    card: cardView(d, extras.link.state === "ready" ? extras.link.href : null),
    otherSeat: extras.otherSeat?.label ?? "Take the other seat on this seed · fresh practice from 0:00",
    live: {
      runId: d.runId,
      playingHead: d.branches.find((b) => b.branchId === d.branchId)?.headDigest ?? "",
      chronological: d.index.chronological.map((r) => r.nodeId),
      lanes: d.index.order.length,
      criteria,
      openWork: d.openWork,
      diagnosis: verdict === null ? null : { statement: verdict.statement, missing: verdict.missing },
      chronology: d.chronology.map((c) => ({ tick: c.tick, label: `Decision ${String(c.index)} · ${c.label}` })),
      practice: practiceView(d.practice, d, extras.otherSeat),
      inspecting: `${selectedName} · ${recordKindText(d.selected)} · ${clock(d.selected.tick)}`,
      assessed: `Assessed at ${clock(d.grade.tick)} on ${selectedName} · four independent axes, no combined score`,
      link: extras.link,
    },
  };
}

// ---------------------------------------------------------------- export documents

export interface CardDoc {
  readonly card: CardView;
  readonly companion: string;
}

export interface ReportDoc {
  readonly title: string;
  readonly identity: string;
  readonly outcomes: { readonly seat: string; readonly physical: string };
  readonly horizon: string;
  readonly axes: readonly { readonly name: string; readonly result: string; readonly score: string; readonly basis: string; readonly reason: string }[];
  readonly reasons: readonly { readonly axis: string; readonly criterion: string; readonly earned: string; readonly actor: string; readonly time: string; readonly reason: string; readonly facts: readonly string[] }[];
  readonly chronology: readonly { readonly time: string; readonly label: string }[];
  readonly diagnosis: string;
  readonly costs: readonly { readonly label: string; readonly value: string }[];
  readonly billing: readonly string[];
  readonly open: readonly string[];
  readonly diff: { readonly heading: string; readonly facts: readonly string[]; readonly rows: readonly DiffRowView[]; readonly uncovered: string | null } | null;
  readonly replayId: string;
  readonly link: string | null;
}

const RESULT_WORD: Readonly<Record<AxisData["label"], string>> = { met: "Met", "partly-met": "Partly met", unmet: "Unmet", "not-assessed": "Not assessed" };

export function reportDoc(d: DebriefData, link: string | null): ReportDoc {
  const m = d.grade.measures;
  const names = d.branches.map((b) => ({ branchId: b.branchId, name: b.name }));
  const cmp = d.compare === null ? null : compareView(d.compare, names);
  const verdict = d.verify.verdict;
  return {
    title: `${d.incidentTitle} · ${seatTitleOf(d.seat)} postmortem`,
    identity: `${d.scenarioId} revision ${d.scenarioVersion} · Seed ${d.seed} · ${EDITION} · ${displayName(names, d.selected.branchId)} · ${recordKindText(d.selected)} · ${clock(d.selected.tick)}`,
    outcomes: { seat: seatOutcome(d), physical: physicalLine(d) },
    horizon: `Assessed at ${clock(d.grade.tick)}${d.grade.terminal ? " · run finished" : " · run still open at this boundary"}`,
    axes: d.grade.axes.map((a) => ({ name: AXIS_NAME[a.axis], result: RESULT_WORD[a.label], score: a.score === null ? "—" : percent(a.score), basis: basisOf(a), reason: a.reason })),
    reasons: d.grade.axes.flatMap((a) => a.criteria.map((c) => ({
      axis: AXIS_NAME[a.axis], criterion: c.criterion, earned: `${count(c.numerator)} / ${count(c.denominator)}`, actor: c.actor, time: clock(c.tick), reason: c.reason,
      facts: c.facts.map((f) => `${f.label} · ${clock(f.tick)}${f.received === null ? "" : ` · received ${clock(f.received)}`}${f.detail === null ? "" : ` · ${f.detail}`}`),
    }))),
    chronology: d.chronology.map((c) => ({ time: clock(c.tick), label: `Decision ${String(c.index)} · ${c.label}` })),
    diagnosis: verdict === null ? "No diagnosis submitted on this branch · unavailable" : `${verdict.statement}${verdict.missing === null ? "" : ` · still missing: ${verdict.missing}`}`,
    costs: [
      { label: "Distinct failed orders after onset", value: count(m.failedOrders) },
      { label: "Orders refused at admission", value: count(m.refused) },
      { label: "Repeat attempts", value: count(m.retries) },
      { label: "Orders still outstanding", value: count(m.outstanding) },
      { label: `Offers without ${lowerFirst(m.featureLabel)}`, value: count(m.featureOffers) },
      { label: `${m.featureLabel} off`, value: clock(m.featureTicks) },
      { label: "Estimated lost contribution", value: money(m.burnCents) },
      { label: "Unique blast radius", value: blastText(m) },
      { label: "Promises kept / missed / pending", value: `${count(m.kept)} / ${count(m.missed)} / ${count(m.pendingPromises)}` },
      { label: "Observed cost", value: costLine(m, d.grade.tick) },
    ],
    billing: d.billing.length === 0
      ? ["Billing scope unavailable · this seat holds no billing duty"]
      : d.billing.map((b) => `${b.what} · ${b.open ? "open" : `closed${b.closedAt === null ? "" : ` at ${clock(b.closedAt)}`}`} · ${b.acknowledged ? "acknowledged owner" : "Unassigned"}${b.open ? ` · next due ${b.due === null ? "Unscheduled" : clock(b.due)}` : ""}`),
    open: d.openWork.length === 0 ? ["No open work at this boundary"] : d.openWork.map(dutyLine),
    diff: cmp === null ? null : { heading: `Compare ${cmp.a} (A) with ${cmp.b} (B) through ${clock(cmp.horizonTick)}`, facts: [cmp.commonThrough, cmp.firstChange, cmp.firstSignal, cmp.ends ?? ""].filter((x) => x !== ""), rows: cmp.rows, uncovered: cmp.uncovered },
    replayId: replayIdOf(d),
    link,
  };
}

// ---------------------------------------------------------------- S6 from a capsule

function openItemDuty(o: CapsuleOpenItem, i: number): DutyView {
  return { id: `open-${String(i)}`, what: o.what, owner: o.owner, check: null, contactTick: o.due, acknowledged: o.owner !== null };
}

export interface SharedInput {
  readonly capsule: Capsule;
  readonly state: SharedView["state"];
  readonly kind: "original" | "return" | null;
  readonly reason: string | null;
  readonly chronology: readonly { readonly tick: number; readonly label: string }[];
  readonly provenance: string;
}

export function sharedView(input: SharedInput): SharedView {
  const c = input.capsule;
  const moment = c.kind === "start" ? "Start" : c.kind === "predecision" ? `before decision ${String(c.decision + 1)}` : c.kind === "tick" ? "tick" : `endpoint after decision ${String(c.decision)}`;
  const known = [
    `${c.incident} · ${c.scenarioId} revision ${c.scenarioVersion} · edition ${c.edition}`,
    `Outcome at this boundary · ${c.outcome === "in-progress" ? "in progress" : outcomeText(c.outcome)}`,
    c.time === null ? (c.seat === "ops" ? "Time to restore · Not restored" : "First delivered update · none") : `${c.seat === "ops" ? "Time to restore" : "First delivered update"} · ${clock(c.time)}`,
    c.blast === null ? "Blast radius unavailable" : `${count(c.blast.count)} ${c.blast.unit} affected · ${c.blast.label}`,
    c.cost ?? "No measured cost recorded",
    ...(c.more > 0 ? [`and ${plural(c.more, "more open item")}`] : []),
  ];
  return {
    state: input.state,
    heading: `${input.kind === "return" ? "Returned fork" : "Original"} · ${moment} at ${clock(c.tick)} · ${seatTitleOf(c.seat)}`,
    seatTitle: seatTitleOf(c.seat),
    seed: Number(c.seed),
    edition: EDITION,
    provenance: input.provenance,
    known,
    pending: c.open.map(openItemDuty),
    reason: input.reason,
    chronology: input.chronology,
    sealed: false,
    expiresOn: null,
    kind: input.kind ?? "original",
  };
}
