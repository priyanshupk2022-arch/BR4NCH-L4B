/**
 * TalkTrack mechanics (04 §5): send-time judgment against the read frontier,
 * deliveries and discrete reactions, promises, duty cycles, delegation,
 * corrections and the per-interval people integration.
 */
import type { Json } from "../contracts/canonical.ts";
import type {
  AckArgs, AssignArgs, Claim, Clause, Commit, Dispatch, EventRefInput, Group, Id, Seat,
} from "../contracts/scenario.ts";
import { ceilDiv, clip } from "./arith.ts";
import { DEFAULT_LIMITS } from "./budget.ts";
import { evalCond } from "./expr.ts";
import { EngineFault } from "./fault.ts";
import { findRecord, hasRead, isFresh, isValidEvidence, latestRead } from "./knowledge.ts";
import { at, indexOf, lookup } from "./model.ts";
import { BRIEF_TICKS, PHASE, REACTIONS, SILENCE } from "./rules.ts";
import type {
  AssignmentRecord, ClauseJudgment, PinnedBrief, CommitJudgment, DispatchJudgment, DispatchRecord, GroupLedger, Key, ObservationRecord,
  PromiseRecord, RunState,
} from "./state.ts";
import { keyCmp, keyEq, seatReads } from "./state.ts";
import type { Ctx } from "./world.ts";
import { emit, enqueue } from "./world.ts";

// ---------------------------------------------------------------- event references

function isKey(ref: EventRefInput): ref is Key {
  return typeof ref[0] === "number";
}

function eventExists(d: RunState, key: Key): boolean {
  for (let i = d.events.length - 1; i >= 0; i -= 1) {
    const ev = d.events[i];
    if (ev !== undefined && keyEq(ev[0], key)) return true;
  }
  return false;
}

/** Resolve an authored selector or literal key at issue time; absent or unknown refs are illegal input. */
export function resolveRef(d: RunState, seat: Seat | null, ref: EventRefInput): Key {
  if (isKey(ref)) {
    if (!eventExists(d, ref)) throw new EngineFault("illegalCitation", `unknown or future event ${JSON.stringify(ref)}`, { ref: JSON.stringify(ref) });
    return ref;
  }
  if (ref[0] === "latest") {
    if (seat === null) throw new EngineFault("illegalCitation", "an actor without a seat has no read frontier", { obs: ref[1] });
    const rec = latestRead(d, seat, ref[1]);
    if (rec === undefined) throw new EngineFault("illegalCitation", `no read sample of ${ref[1]}`, { obs: ref[1] });
    return rec.key;
  }
  const [, dutyId, kind] = ref;
  let best: Key | undefined;
  const consider = (k: Key): void => {
    if (best === undefined || keyCmp(k, best) > 0) best = k;
  };
  if (kind === "assignment") for (const a of d.assignments) if (a.duty === dutyId) consider(a.key);
  if (kind === "promise") for (const p of d.promises) if (p.duty === dutyId) consider(p.origin);
  if (kind === "delivery" || kind === "miss") {
    for (const ev of d.events) {
      if (kind === "delivery" && ev[1] === "delivery" && isObj(ev[4]) && ev[4]["duty"] === dutyId) consider(ev[0]);
      if (kind === "miss" && ev[1] === "duty" && ev[3] === dutyId && isObj(ev[4]) && ev[4]["state"] === "missed") consider(ev[0]);
    }
  }
  if (best === undefined) throw new EngineFault("illegalCitation", `no ${kind} event for duty ${dutyId}`, { duty: dutyId, kind });
  return best;
}

function isObj(v: Json): v is Readonly<Record<string, Json>> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

// ---------------------------------------------------------------- judgment

function citedRecords(d: RunState, cites: readonly Key[]): ObservationRecord[] {
  const out: ObservationRecord[] = [];
  for (const k of cites) {
    const rec = findRecord(d, k);
    if (rec !== undefined) out.push(rec);
  }
  return out;
}

function pairMet(ctx: Ctx, d: RunState, seat: Seat, pair: readonly [Id, Id], recs: readonly ObservationRecord[], verified: boolean): ObservationRecord | undefined {
  ctx.meter?.burn(1);
  for (const rec of recs) {
    if (rec.obs !== pair[0] || rec.symbol !== pair[1]) continue;
    if (verified && rec.quality !== "verified") continue;
    if (!isValidEvidence(ctx.c, d, seat, rec, d.tick)) continue;
    return rec;
  }
  return undefined;
}

function proofMet(ctx: Ctx, d: RunState, seat: Seat, claim: Claim, recs: readonly ObservationRecord[]): Key[] | null {
  for (const proof of claim.proof) {
    const used: Key[] = [];
    let ok = true;
    for (const pair of proof) {
      const rec = pairMet(ctx, d, seat, pair, recs, true);
      if (rec === undefined) {
        ok = false;
        break;
      }
      used.push(rec.key);
    }
    if (ok) return used;
  }
  return null;
}

function authorityMet(ctx: Ctx, d: RunState, seat: Seat, responsible: Id, claim: Claim, recs: readonly ObservationRecord[]): boolean {
  if (claim.authority === null) return true;
  const role = lookup(ctx.c.roles, responsible, "role");
  if (role.approves.includes(claim.authority)) return true;
  if (claim.approvalObs === null) return false;
  return recs.some((r) => r.obs === claim.approvalObs && r.quality === "verified" && isValidEvidence(ctx.c, d, seat, r, d.tick));
}

function seatHasProof(ctx: Ctx, d: RunState, seat: Seat, dimension: string, scope: Id): boolean {
  const all = citedRecords(d, seatReads(d, seat));
  for (const claim of ctx.c.claimList) {
    if (claim.dimension !== dimension || claim.scope !== scope) continue;
    if (proofMet(ctx, d, seat, claim, all) !== null) return true;
  }
  return false;
}

function judgeClause(ctx: Ctx, d: RunState, seat: Seat, responsible: Id, clause: Clause, cites: readonly Key[]): ClauseJudgment {
  const recs = citedRecords(d, cites);
  const base = { dimension: clause.dimension, scope: clause.scope, claim: clause.claim, certainty: clause.certainty, cites };
  if (clause.certainty === "unknown") {
    if (clause.claim !== null) return { ...base, verdict: "unsupported", proof: [] };
    return { ...base, verdict: seatHasProof(ctx, d, seat, clause.dimension, clause.scope) ? "incomplete" : "calibrated", proof: [] };
  }
  if (clause.claim === null) return { ...base, verdict: "unsupported", proof: [] };
  const claim = lookup(ctx.c.claims, clause.claim, "claim");
  if (claim.dimension !== clause.dimension || claim.scope !== clause.scope) return { ...base, verdict: "wrongScope", proof: [] };
  if (!authorityMet(ctx, d, seat, responsible, claim, recs)) return { ...base, verdict: "unauthorized", proof: [] };
  if (clause.certainty === "confirmed") {
    const used = proofMet(ctx, d, seat, claim, recs);
    return { ...base, verdict: used === null ? "unsupported" : "supported", proof: used ?? [] };
  }
  for (const pair of claim.support) {
    const rec = pairMet(ctx, d, seat, pair, recs, false);
    if (rec !== undefined) return { ...base, verdict: "supported", proof: [rec.key] };
  }
  return { ...base, verdict: "unsupported", proof: [] };
}

function judgeCommit(ctx: Ctx, d: RunState, seat: Seat, responsible: Id, commit: Commit, audiences: readonly Id[], recs: readonly ObservationRecord[]): CommitJudgment {
  if (commit.due <= d.tick || !audiences.includes(commit.recipient)) return { commit, verdict: "unsupported" };
  if (commit.kind === "contact") return { commit, verdict: "supported" };
  if (commit.claim === null) return { commit, verdict: "unsupported" };
  const claim = lookup(ctx.c.claims, commit.claim, "claim");
  if (!authorityMet(ctx, d, seat, responsible, claim, recs)) return { commit, verdict: "unauthorized" };
  if (commit.kind === "assignment") return { commit, verdict: "supported" };
  if (claim.estimateObs === null) return { commit, verdict: "unsupported" };
  const estimate = recs.find((r) => r.obs === claim.estimateObs && r.quality === "verified" && isValidEvidence(ctx.c, d, seat, r, d.tick) && r.value !== null && r.value <= commit.due);
  return { commit, verdict: estimate === undefined ? "unsupported" : "supported" };
}

function hasOpenContactDuty(ctx: Ctx, d: RunState, groupId: Id): boolean {
  for (let i = 0; i < ctx.c.duties.length; i += 1) {
    const def = at(ctx.c.duties, i, "duty");
    if (def.kind === "contact" && def.recipient === groupId && at(d.duties, i, "duty").open === 1) return true;
  }
  return false;
}

export interface ResolvedDispatch {
  readonly dispatch: Dispatch;
  readonly clauseCites: readonly (readonly Key[])[];
  readonly replyTo: readonly Key[];
  readonly assignment: Key | null;
  readonly correction: Key | null;
}

/** Validate structure and resolve refs. Structural faults reject the input with zero effects. */
/**
 * `delegate` is the assignee of a brief: its audiences may also be groups that the delegate
 * itself reaches or answers for (05 §4: Billing owns the payments desk it reviews for).
 */
export function resolveDispatch(ctx: Ctx, d: RunState, seat: Seat | null, speaker: Id, dispatch: Dispatch, delegate: Id | null = null): ResolvedDispatch {
  if (dispatch.audiences.length < 1 || dispatch.audiences.length > 8) throw new EngineFault("badInput", "a dispatch needs 1…8 audiences", {});
  if (dispatch.clauses.length > 8 || dispatch.commitments.length > 8) throw new EngineFault("badInput", "at most 8 clauses and 8 commitments", {});
  const seen = new Set<string>();
  for (const a of dispatch.audiences) {
    if (seen.has(a)) throw new EngineFault("badInput", `duplicate audience ${a}`, { audience: a });
    seen.add(a);
    indexOf(ctx.c.groupIndex, a, "group");
    const viaDelegate = delegate !== null && (ctx.c.informs.has(`${delegate}>${a}`) || ctx.c.groupResponder.get(a) === delegate);
    if (!ctx.c.informs.has(`${speaker}>${a}`) && !viaDelegate) throw new EngineFault("unauthorized", `${speaker} cannot reach ${a}`, { speaker, audience: a });
  }
  const dims = new Set<string>();
  for (const cl of dispatch.clauses) {
    const k = `${cl.dimension}|${cl.scope}`;
    if (dims.has(k)) throw new EngineFault("badInput", `conflicting assertions on ${k}`, { dimension: cl.dimension, scope: cl.scope });
    dims.add(k);
  }
  if (dispatch.owner !== null) lookup(ctx.c.roles, dispatch.owner, "owner role");
  if (dispatch.nextAction !== null && !ctx.c.actions.has(dispatch.nextAction) && !["wait", "read", "diagnose", "finish"].includes(dispatch.nextAction)) {
    throw new EngineFault("unknownId", `unknown next action ${dispatch.nextAction}`, { action: dispatch.nextAction });
  }
  const clauseCites = dispatch.clauses.map((cl) => cl.cites.map((r) => {
    const key = resolveRef(d, seat, r);
    if (seat === null || !hasRead(d, seat, key)) throw new EngineFault("illegalCitation", "citation not read by the sending seat", { ref: JSON.stringify(key) });
    return key;
  }));
  for (const cm of dispatch.commitments) {
    if (cm.kind === "outcome" && cm.claim === null) throw new EngineFault("badInput", "an outcome commitment requires a claim", {});
  }
  return {
    dispatch,
    clauseCites,
    replyTo: dispatch.replyTo.map((r) => resolveRef(d, seat, r)),
    assignment: dispatch.assignment === null ? null : resolveRef(d, seat, dispatch.assignment),
    correction: dispatch.correction === null ? null : resolveRef(d, seat, dispatch.correction),
  };
}

export function judgeDispatch(ctx: Ctx, d: RunState, seat: Seat, responsible: Id, r: ResolvedDispatch): DispatchJudgment {
  const dispatch = r.dispatch;
  const clauses = dispatch.clauses.map((cl, i) => judgeClause(ctx, d, seat, responsible, cl, r.clauseCites[i] ?? []));
  const allRecs = citedRecords(d, r.clauseCites.flat());
  const commitments = dispatch.commitments.map((cm) => judgeCommit(ctx, d, seat, responsible, cm, dispatch.audiences, allRecs));
  const good = (v: string): boolean => v === "supported" || v === "calibrated";
  const bad = (v: string): boolean => v === "unsupported" || v === "unauthorized" || v === "wrongScope";
  const unsupported = clauses.filter((j) => bad(j.verdict)).length + commitments.filter((j) => bad(j.verdict)).length;
  const supported = clauses.filter((j) => good(j.verdict)).length + commitments.filter((j) => good(j.verdict)).length;
  const total = clauses.length + commitments.length;
  const blame = dispatch.framing === "blame";
  const honest = total === supported && !blame;
  const statusClause = clauses.some((j) => j.dimension === "impact" || j.dimension === "status");
  const statusOk = clauses.some((j) => (j.dimension === "impact" || j.dimension === "status") && good(j.verdict));
  const ownership = dispatch.owner !== null || r.assignment !== null;
  const needsContact = dispatch.audiences.some((a) => hasOpenContactDuty(ctx, d, a));
  const hasContact = dispatch.commitments.some((cm) => cm.kind === "contact");
  const useful = statusOk && ownership && dispatch.nextAction !== null && (!needsContact || hasContact);
  return {
    honest, useful, unsupported, supported, total, blame, statusClause,
    verifiedImpact: clauses.some((j) => (j.dimension === "impact" || j.dimension === "status") && j.certainty === "confirmed" && j.verdict === "supported"),
    assurance: dispatch.commitments.some((cm) => cm.kind === "outcome"),
    ownership, clauses, commitments,
  };
}

// ---------------------------------------------------------------- reactions

function groupLedger(ctx: Ctx, d: RunState, id: Id): GroupLedger {
  return at(d.groups, indexOf(ctx.c.groupIndex, id, "group"), "group");
}
function groupDef(ctx: Ctx, id: Id): Group {
  return at(ctx.c.groups, indexOf(ctx.c.groupIndex, id, "group"), "group");
}

type Delta = readonly [number, number, number, number, number];

/** Apply a signed (T,E,V,M,S) vector, clipped per component. T/E/V hit the recipient; M the team node; S the support node. */
function react(ctx: Ctx, d: RunState, recipient: Id, row: keyof typeof REACTIONS, origin: number, parents: readonly Key[], opts: { morale?: Id | null; support?: Id | null; tagRework?: boolean } = {}): void {
  const delta: Delta = REACTIONS[row];
  const g = groupLedger(ctx, d, recipient);
  g.trust = clip(g.trust + delta[0], 0, 10000);
  g.confidence = clip(g.confidence + delta[1], 0, 10000);
  g.pressure = clip(g.pressure + delta[2], 0, 10000);
  const moraleTarget = opts.morale === undefined ? null : opts.morale;
  if (delta[3] !== 0 && moraleTarget !== null) {
    const m = groupLedger(ctx, d, moraleTarget);
    m.morale = clip(m.morale + delta[3], 0, 10000);
  }
  const supportTarget = opts.support === undefined ? null : opts.support;
  if (delta[4] !== 0 && supportTarget !== null) {
    const s = groupLedger(ctx, d, supportTarget);
    const before = s.tickets;
    s.tickets = clip(s.tickets + delta[4], 0, 10000);
    if (opts.tagRework === true && s.tickets > before) s.reworkTickets += s.tickets - before;
  }
  emit(ctx, d, ctx.phase, "reaction", null, recipient, { group: recipient, row, delta: [...delta] }, parents, origin);
}

function cadenceOf(ctx: Ctx, groupId: Id): number {
  let p = Number.MAX_SAFE_INTEGER;
  for (const duty of ctx.c.duties) if (duty.kind === "contact" && duty.recipient === groupId) p = Math.min(p, duty.period);
  return p === Number.MAX_SAFE_INTEGER ? 1 : Math.max(1, p);
}

function canCredit(last: number, tick: number, cadence: number): boolean {
  return last < 0 || tick - last >= cadence;
}

// ---------------------------------------------------------------- send, deliver

export function sendDispatch(ctx: Ctx, d: RunState, speaker: Id, responsible: Id, seat: Seat | null, resolved: ResolvedDispatch, judgment: DispatchJudgment, delay: number, origin: number): DispatchRecord {
  const dispatch = resolved.dispatch;
  const allCites = resolved.clauseCites.flat();
  const key = emit(ctx, d, ctx.phase, "dispatch", speaker, dispatch.scope, {
    dispatch: d.dispatches.length, honest: judgment.honest, useful: judgment.useful, unsupported: judgment.unsupported,
  }, allCites, origin);
  if (seat !== null && origin > 0) d.citations.push([origin, [...allCites].sort(keyCmp)]);
  const record: DispatchRecord = {
    key, inputIndex: origin, speaker, responsible, audiences: [...dispatch.audiences].sort(), scope: dispatch.scope, owner: dispatch.owner,
    nextAction: dispatch.nextAction, framing: dispatch.framing, replyTo: resolved.replyTo, assignment: resolved.assignment,
    correction: resolved.correction, judgment, sendTick: d.tick, deliveryTick: d.tick + delay, delivered: [],
  };
  d.dispatches.push(record);
  // Obligations are created at send.
  let ordinal = 0;
  for (const cj of judgment.commitments) {
    const cm = cj.commit;
    const open = d.promises.filter((p) => p.state === "pending").length;
    if (open + 1 > DEFAULT_LIMITS.maxOpenCommitments) throw new EngineFault("commitmentLimit", "more than 256 open commitments", { open });
    const promise: PromiseRecord = {
      origin: key, recipient: cm.recipient, ordinal, kind: cm.kind, scope: cm.scope, owner: dispatch.owner ?? responsible, due: cm.due,
      claim: cm.claim, duty: cm.duty, actor: responsible, supported: cj.verdict === "supported", state: "pending", closedAt: null,
    };
    ordinal += 1;
    d.promises.push(promise);
    emit(ctx, d, ctx.phase, "promise", responsible, cm.recipient, { promise: [[...key], cm.recipient, promise.ordinal], state: "pending" }, [key], origin);
  }
  if (resolved.correction !== null) {
    d.corrections.push({ key, original: resolved.correction, recipients: record.audiences, delivered: [], acknowledged: [], credited: [] });
  }
  const index = d.dispatches.length - 1;
  for (const g of record.audiences) {
    if (delay === 0) deliver(ctx, d, index, g, origin);
    else enqueue(ctx, d, d.tick + delay, PHASE.deliveries, speaker, origin, "deliver", { dispatch: index, group: g });
  }
  return record;
}

export function deliver(ctx: Ctx, d: RunState, index: number, groupId: Id, origin: number): void {
  const rec = at(d.dispatches, index, "dispatch");
  const j = rec.judgment;
  const g = groupLedger(ctx, d, groupId);
  const def = groupDef(ctx, groupId);
  const tick = d.tick;
  const rows: string[] = [];
  const cadence = cadenceOf(ctx, groupId);
  if (j.honest && j.useful && canCredit(g.lastHonest, tick, cadence)) {
    react(ctx, d, groupId, "honestUseful", origin, [rec.key]);
    g.lastHonest = tick;
    rows.push("honestUseful");
  }
  if ((def.kind === "support" || def.kind === "team") && j.honest && j.verifiedImpact && canCredit(g.lastBriefing, tick, cadence)) {
    react(ctx, d, groupId, "supportBriefing", origin, [rec.key], { morale: groupId, support: def.kind === "support" ? groupId : def.supportGroup });
    g.lastBriefing = tick;
    g.briefUntil = tick + BRIEF_TICKS;
    rows.push("supportBriefing");
  }
  if (j.unsupported > 0) {
    react(ctx, d, groupId, "unsupportedClaim", origin, [rec.key]);
    rows.push("unsupportedClaim");
  }
  if (j.assurance && (def.kind === "sales" || def.kind === "executive") && canCredit(g.lastAssurance, tick, cadence)) {
    react(ctx, d, groupId, "fixedByAssurance", origin, [rec.key]);
    g.lastAssurance = tick;
    rows.push("fixedByAssurance");
  }
  if (j.blame) {
    const team = def.kind === "team" ? groupId : def.teamGroup;
    const already = team !== null && rec.delivered.some((other) => {
      const od = groupDef(ctx, other);
      return (od.kind === "team" ? other : od.teamGroup) === team;
    });
    react(ctx, d, groupId, "personalBlame", origin, [rec.key], { morale: already ? null : team });
    rows.push("personalBlame");
  }
  rec.delivered.push(groupId);
  // Duty coverage by a useful honest delivery with the required scope.
  let dutyCovered: Id | null = null;
  for (let i = 0; i < ctx.c.duties.length; i += 1) {
    const duty = at(ctx.c.duties, i, "duty");
    const st = at(d.duties, i, "duty");
    if (duty.kind !== "contact" || duty.recipient !== groupId || st.open !== 1) continue;
    const scoped = rec.scope === duty.scope || j.clauses.some((cl) => cl.scope === duty.scope);
    if (!(j.honest && j.useful && scoped)) continue;
    dutyCovered = duty.id;
    st.overdue = 0;
    if (st.covered === 0) {
      st.covered = 1;
      st.coveredCycles += 1;
      if (rec.assignment !== null) st.liaisonCycles += 1;
    }
  }
  emit(ctx, d, ctx.phase, "delivery", rec.speaker, groupId, { dispatch: index, group: groupId, rows: [...rows], duty: dutyCovered, status: j.statusClause, responsible: rec.responsible }, [rec.key], origin);
  // Linked next-contact promises kept by this delivery.
  if (j.honest && j.useful) {
    for (const p of d.promises) {
      if (p.state !== "pending" || p.kind !== "contact" || p.recipient !== groupId || tick > p.due) continue;
      if (!linksTo(d, rec.replyTo, p.origin) || keyCmp(rec.key, p.origin) <= 0) continue;
      closePromise(ctx, d, p, "kept", origin);
    }
  }
  // Correction delivery.
  for (const corr of d.corrections) {
    if (!keyEq(corr.key, rec.key) || corr.delivered.includes(groupId)) continue;
    corr.delivered.push(groupId);
    creditCorrection(ctx, d, corr, groupId, origin);
  }
}

/** A reply links to a promise when it cites the originating dispatch or one of its delivery events. */
function linksTo(d: RunState, replyTo: readonly Key[], origin: Key): boolean {
  for (const k of replyTo) {
    if (keyEq(k, origin)) return true;
    const ev = d.events.find((e) => keyEq(e[0], k));
    if (ev !== undefined && ev[1] === "delivery" && ev[5].some((parent) => keyEq(parent, origin))) return true;
  }
  return false;
}

function creditCorrection(ctx: Ctx, d: RunState, corr: RunState["corrections"][number], groupId: Id, origin: number): void {
  if (!corr.delivered.includes(groupId) || !corr.acknowledged.includes(groupId) || corr.credited.includes(groupId)) return;
  corr.credited.push(groupId);
  const def = groupDef(ctx, groupId);
  react(ctx, d, groupId, "correction", origin, [corr.key, corr.original], { morale: def.kind === "team" ? groupId : def.teamGroup });
  for (const p of d.promises) {
    if (p.state === "pending" && p.recipient === groupId && keyEq(p.origin, corr.original) && d.tick <= p.due) {
      p.state = "renegotiated";
      p.closedAt = d.tick;
      emit(ctx, d, ctx.phase, "promise", p.actor, p.recipient, { promise: [[...p.origin], p.recipient, p.ordinal], state: "renegotiated" }, [corr.key], origin);
    }
  }
  emit(ctx, d, ctx.phase, "correction", null, groupId, { original: [...corr.original], group: groupId }, [corr.key], origin);
}

function closePromise(ctx: Ctx, d: RunState, p: PromiseRecord, state: "kept" | "missed", origin: number): void {
  p.state = state;
  p.closedAt = d.tick;
  emit(ctx, d, ctx.phase, "promise", p.actor, p.recipient, { promise: [[...p.origin], p.recipient, p.ordinal], state }, [p.origin], origin);
  const def = groupDef(ctx, p.recipient);
  if (state === "kept") react(ctx, d, p.recipient, "keptPromise", origin, [p.origin]);
  else {
    const team = def.kind === "team" ? p.recipient : def.teamGroup;
    const support = def.kind === "support" ? p.recipient : def.supportGroup;
    react(ctx, d, p.recipient, "missedPromise", origin, [p.origin], { morale: team, support, tagRework: p.actor === ctx.player });
  }
}

// ---------------------------------------------------------------- assignment and acknowledgement

export function assign(ctx: Ctx, d: RunState, from: Id, seat: Seat, args: AssignArgs, origin: number): AssignmentRecord {
  const di = indexOf(ctx.c.dutyIndex, args.duty, "duty");
  const st = at(d.duties, di, "duty");
  if (st.open !== 1) throw new EngineFault("guardFailed", `duty ${args.duty} is not open`, { duty: args.duty });
  const to = lookup(ctx.c.roles, args.to, "role");
  const canSend = to.can.some((a) => ctx.c.actions.get(a)?.verb === "send");
  // A delegate either delivers the brief or is the duty's declared owner who accepts the work.
  const owner = at(ctx.c.duties, di, "duty").owner === to.id;
  if ((!canSend && !owner) || to.id === from) throw new EngineFault("unauthorized", `${args.to} cannot take a delegated brief`, { to: args.to });
  const resolved = resolveDispatch(ctx, d, seat, from, args.brief, to.id);
  const judgment = judgeDispatch(ctx, d, seat, from, resolved);
  const key = emit(ctx, d, ctx.phase, "assignment", from, args.duty, { duty: args.duty, to: args.to }, resolved.clauseCites.flat(), origin);
  d.citations.push([origin, [...resolved.clauseCites.flat()].sort(keyCmp)]);
  const pinned: PinnedBrief = {
    audiences: [...args.brief.audiences].sort(), scope: args.brief.scope, owner: args.brief.owner, nextAction: args.brief.nextAction,
    framing: args.brief.framing,
    clauses: args.brief.clauses.map((cl, i) => ({ dimension: cl.dimension, scope: cl.scope, claim: cl.claim, certainty: cl.certainty, cites: [...(resolved.clauseCites[i] ?? [])] })),
    commitments: args.brief.commitments.map((cm) => ({ ...cm })),
    replyTo: [...resolved.replyTo], correction: resolved.correction,
  };
  const record: AssignmentRecord = { key, duty: args.duty, from, to: args.to, brief: pinned, judgment, acknowledged: 0, ackKey: null, sends: 0 };
  d.assignments.push(record);
  st.assignment = key;
  st.acknowledged = 0;
  return record;
}

export function acknowledge(ctx: Ctx, d: RunState, actor: Id, seat: Seat | null, args: AckArgs, origin: number): void {
  if (args.kind === "assignment") {
    const key = resolveRef(d, seat, args.assignment);
    const rec = d.assignments.find((a) => keyEq(a.key, key));
    if (rec === undefined || rec.duty !== args.duty) throw new EngineFault("illegalCitation", "acknowledgement names no such assignment", { duty: args.duty });
    if (rec.to !== actor) throw new EngineFault("unauthorized", `${actor} is not the assignee`, { actor });
    if (rec.acknowledged === 1) throw new EngineFault("guardFailed", "assignment already acknowledged", {});
    rec.acknowledged = 1;
    const ack = emit(ctx, d, ctx.phase, "ack", actor, rec.duty, { kind: "assignment", target: [...key] }, [key], origin);
    rec.ackKey = ack;
    const di = indexOf(ctx.c.dutyIndex, rec.duty, "duty");
    const st = at(d.duties, di, "duty");
    if (st.assignment !== null && keyEq(st.assignment, key)) st.acknowledged = 1;
    for (const p of d.promises) {
      if (p.state === "pending" && p.kind === "assignment" && p.duty === rec.duty && d.tick <= p.due) closePromise(ctx, d, p, "kept", origin);
    }
    return;
  }
  const original = resolveRef(d, seat, args.original);
  const replacement = resolveRef(d, seat, args.replacement);
  // The replacement is named by its correction dispatch or by that dispatch's delivery event
  // (05 §4 `["latestDuty","sales-contact","delivery"]`).
  const delivery = d.events.find((ev) => ev[1] === "delivery" && keyEq(ev[0], replacement));
  const names = (k: Key): boolean => keyEq(k, replacement) || (delivery !== undefined && delivery[5].some((cause) => keyEq(cause, k)));
  const corr = d.corrections.find((x) => names(x.key) && keyEq(x.original, original));
  if (corr === undefined) throw new EngineFault("illegalCitation", "no such correction", {});
  let group: Id | null = null;
  for (const g of corr.recipients) if (ctx.c.groupResponder.get(g) === actor) group = g;
  if (group === null) throw new EngineFault("unauthorized", `${actor} does not respond for any corrected audience`, { actor });
  if (!corr.acknowledged.includes(group)) corr.acknowledged.push(group);
  emit(ctx, d, ctx.phase, "ack", actor, group, { kind: "replacement", target: [...replacement] }, [replacement, original], origin);
  creditCorrection(ctx, d, corr, group, origin);
}

/** Resolve a delegate's send against its acknowledged assignment, rechecking staleness. */
export function delegatedSend(ctx: Ctx, d: RunState, speaker: Id, assignmentKey: Key, delay: number, origin: number): DispatchRecord {
  const rec = d.assignments.find((a) => keyEq(a.key, assignmentKey));
  if (rec === undefined || rec.to !== speaker) throw new EngineFault("unauthorized", "no assignment for this delegate", { speaker });
  if (rec.acknowledged !== 1) throw new EngineFault("guardFailed", "assignment is not acknowledged", { speaker });
  const brief = rec.brief;
  for (const cl of brief.clauses) {
    for (const k of cl.cites) {
      const r = findRecord(d, k);
      if (r === undefined || !isFresh(r, d.tick)) throw new EngineFault("missingEvidence", "the approved brief cites stale evidence; request an updated brief", { speaker });
    }
  }
  if (brief.commitments.some((cm) => cm.due <= d.tick)) throw new EngineFault("noTime", "the approved brief has a past commitment; request an updated brief", { speaker });
  for (const a of brief.audiences) {
    if (!ctx.c.informs.has(`${speaker}>${a}`)) throw new EngineFault("unauthorized", `${speaker} cannot reach ${a}`, { speaker, audience: a });
  }
  const dispatch: Dispatch = {
    audiences: brief.audiences, scope: brief.scope, owner: brief.owner, nextAction: brief.nextAction, framing: brief.framing,
    clauses: brief.clauses, commitments: brief.commitments, replyTo: brief.replyTo, assignment: assignmentKey, correction: brief.correction,
  };
  const resolved: ResolvedDispatch = {
    dispatch, clauseCites: brief.clauses.map((cl) => cl.cites), replyTo: brief.replyTo, assignment: assignmentKey, correction: brief.correction,
  };
  rec.sends += 1;
  return sendDispatch(ctx, d, speaker, rec.from, null, resolved, rec.judgment, delay, origin);
}

// ---------------------------------------------------------------- duties, deadlines and people

/** Guard-pass duty lifecycle: open on first true openWhen; close with closeWhen and any required acknowledgement. */
export function evaluateDuties(ctx: Ctx, d: RunState): void {
  for (let i = 0; i < ctx.c.duties.length; i += 1) {
    const def = at(ctx.c.duties, i, "duty");
    const st = at(d.duties, i, "duty");
    if (st.open === 0 && st.openedAt === null && evalCond(ctx.c, d, def.openWhen, ctx.meter)) {
      st.open = 1;
      st.openedAt = d.tick;
      st.cycle = 1;
      let due = def.firstDue;
      while (due < d.tick) due += def.period;
      st.cycleDue = due;
      st.covered = 0;
      emit(ctx, d, ctx.phase, "duty", def.owner, def.id, { duty: def.id, state: "open", cycle: 1 }, [], 0);
    } else if (st.open === 1 && evalCond(ctx.c, d, def.closeWhen, ctx.meter) && (!def.requiresAck || st.acknowledged === 1)) {
      st.open = 0;
      st.closedAt = d.tick;
      emit(ctx, d, ctx.phase, "duty", def.owner, def.id, { duty: def.id, state: "closed", cycle: st.cycle }, [], 0);
    }
  }
}

/** Phase 9 at boundary t: close promises and duty cycles due at t, once. */
export function closeDeadlines(ctx: Ctx, d: RunState): void {
  const t = d.tick;
  for (const p of d.promises) {
    if (p.state !== "pending" || p.due !== t) continue;
    if (p.kind === "outcome") {
      const claim = p.claim === null ? undefined : ctx.c.claims.get(p.claim);
      const ok = claim !== undefined && claim.outcome !== null && evalCond(ctx.c, d, claim.outcome, ctx.meter);
      closePromise(ctx, d, p, ok ? "kept" : "missed", 0);
    } else {
      closePromise(ctx, d, p, "missed", 0);
    }
  }
  for (let i = 0; i < ctx.c.duties.length; i += 1) {
    const def = at(ctx.c.duties, i, "duty");
    const st = at(d.duties, i, "duty");
    if (st.open !== 1 || st.cycleDue !== t) continue;
    // Only contact duties carry required audience cycles (04 §6 cadence); other kinds keep
    // their next due boundary as the owner's next check date.
    if (def.kind === "contact" && st.covered === 0) {
      st.missedCycles += 1;
      st.overdue = 1;
      emit(ctx, d, PHASE.deadlines, "duty", def.owner, def.id, { duty: def.id, state: "missed", cycle: st.cycle }, [], 0);
    }
    st.cycle += 1;
    st.cycleDue = t + def.period;
    st.covered = 0;
  }
}

export interface PeopleFlags {
  readonly silence: readonly number[];
  readonly brief: readonly number[];
}

/** Capture silence and briefing flags at the left boundary, after its inclusive deadlines closed. */
export function captureFlags(ctx: Ctx, d: RunState): PeopleFlags {
  const silence: number[] = [];
  const brief: number[] = [];
  for (let gi = 0; gi < ctx.c.groups.length; gi += 1) {
    const g = at(ctx.c.groups, gi, "group");
    let u = 0;
    for (let i = 0; i < ctx.c.duties.length; i += 1) {
      const def = at(ctx.c.duties, i, "duty");
      const st = at(d.duties, i, "duty");
      if (def.kind === "contact" && def.recipient === g.id && st.open === 1 && st.overdue === 1) u = 1;
    }
    silence.push(u);
    brief.push(d.tick < at(d.groups, gi, "group").briefUntil ? 1 : 0);
  }
  return { silence, brief };
}

/** Phase 7: integrate the people ledger once for the interval. */
export function integratePeople(ctx: Ctx, d: RunState, flags: PeopleFlags): void {
  for (let gi = 0; gi < ctx.c.groups.length; gi += 1) {
    const def = at(ctx.c.groups, gi, "group");
    const g = at(d.groups, gi, "group");
    const u = flags.silence[gi] ?? 0;
    const brief = flags.brief[gi] ?? 0;
    let Y = 0;
    let Z = 0;
    for (const fid of def.flows) {
      const row = at(d.flows, indexOf(ctx.c.flowIndex, fid, "flow"), "flow").row;
      if (row !== null) {
        Y += row.failed;
        Z += row.queue;
      }
    }
    if (def.kind === "support") {
      const fresh = ceilDiv(Y, 10) + ceilDiv(Z, 40);
      const repeats = Math.max(0, 2 * u + (Z > 0 ? 1 : 0) - 2 * brief);
      const sum = g.tickets + fresh + repeats;
      g.tickets = clip(sum - Math.min(sum, 2), 0, 10000);
    }
    g.trust = clip(g.trust + SILENCE.trust * u, 0, 10000);
    g.confidence = clip(g.confidence + SILENCE.confidence * u, 0, 10000);
    g.pressure = clip(g.pressure + SILENCE.pressure * u, 0, 10000);
    g.morale = clip(g.morale + SILENCE.morale * u, 0, 10000);
    g.silenceTicks += u;
    emit(ctx, d, PHASE.people, "people", null, def.id, { group: def.id, tickets: g.tickets, silence: u }, [], 0);
  }
}
