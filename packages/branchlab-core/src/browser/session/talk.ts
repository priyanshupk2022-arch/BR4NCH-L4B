/**
 * Seat feed → S3 TalkTrack studio view model and the canonical dispatch it sends
 * (06a §5 S3, 06b §4 TalkTrack, 04 §5 dispatch input).
 *
 * A pure function of the admitted scenario's public catalogue (labels, roles, audiences, claims,
 * duties and actions every player can read), the revisioned seat feed of one branch head and the
 * run header. The frontier lists only observations this seat has actually read; promises,
 * deliveries, acknowledgements and people reactions come from the seat's own projected records.
 * Nothing reads a hidden register or a send-time verdict, and nothing names one scenario: a new
 * admitted file renders through the same mapping.
 */
import type { Json } from "../../contracts/canonical.ts";
import type { ProjectedClause, ProjectedDispatch, ProjectedObservation } from "../../contracts/projection.ts";
import type { Action, Certainty, Claim, Commit, Dimension, Dispatch, Duty, EventKey, Id, Observation } from "../../contracts/scenario.ts";
import type { CompiledScenario } from "../../engine/model.ts";
import { clock, costText, count } from "../../ui/format.ts";
import type {
  AssignableView, CitableView, ClaimTopicView, CommandView, DeliveryView, DraftView, DueView, FrontierRowView, MessageView, OptionView,
  PairedReceiptView, PeopleRowView, PromiseRowView, PromiseState, ReactionView, RunHeaderView, TalkLiveView, TalkView,
} from "../../ui/view.ts";
import type { FeedState } from "./feed.ts";
import { dimensionHeading, humanizeId, liveClock, openDutyViews, outcomeWords, readValueText, seatMessage } from "./ops.ts";

export interface TalkInput {
  readonly compiled: CompiledScenario;
  readonly feed: FeedState;
  readonly header: RunHeaderView;
}

const DIMENSIONS: readonly Dimension[] = ["impact", "status", "cause", "billing", "workaround", "owner", "estimate", "containment"];
const REACTION_WORDS: Readonly<Record<string, string>> = {
  honestUseful: "Useful update received",
  supportBriefing: "Verified support briefing",
  unsupportedClaim: "Unsupported claim received",
  fixedByAssurance: "Fixed-by assurance received",
  personalBlame: "Personal blame received",
  keptPromise: "Promise kept",
  missedPromise: "Promise missed",
  correction: "Acknowledged correction delivered",
};
const AXIS_WORDS = ["trust", "confidence", "pressure", "morale", "tickets"] as const;

export const keyId = (key: readonly number[]): string => key.join("-");
const sameKey = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

function label(c: CompiledScenario, id: Id): string {
  return c.entities.get(id)?.label ?? c.populations.get(id)?.label ?? id;
}

function scopeLabel(c: CompiledScenario, id: Id): string {
  return c.populations.get(id)?.label ?? c.entities.get(id)?.label ?? id;
}

function role(feed: FeedState): Id {
  return feed.clock.role;
}

function isCertificate(def: Observation): boolean {
  return def.channel[0] === "flow" && def.channel[2] === "currentCertified";
}

/** A frontier claim: an observation tied to a fact or a flow measurement, not a free utterance. */
function isClaimRecord(def: Observation): boolean {
  return def.fact !== null || def.channel[0] === "flow";
}

function citedKeys(feed: FeedState): readonly (readonly number[])[] {
  return feed.dispatches.flatMap((d) => d.clauses.flatMap((cl) => cl.cites));
}

/* ---------------------------------------------------------------- options */

export function claimTopics(c: CompiledScenario): ClaimTopicView[] {
  const topics: ClaimTopicView[] = [];
  const seen = new Set<string>();
  for (const claim of c.claimList) {
    topics.push({
      id: claim.id, claim: claim.id, dimension: claim.dimension, scope: claim.scope, scopeLabel: scopeLabel(c, claim.scope),
      label: `${dimensionHeading(claim.dimension)}: ${humanizeId(claim.value)} · ${scopeLabel(c, claim.scope)}`,
    });
  }
  const open = (dimension: Dimension, scope: Id) => {
    const id = `open:${dimension}:${scope}`;
    if (seen.has(id)) return;
    seen.add(id);
    topics.push({ id, claim: null, dimension, scope, scopeLabel: scopeLabel(c, scope), label: `${dimensionHeading(dimension)} · ${scopeLabel(c, scope)} · open question` });
  };
  for (const claim of c.claimList) open(claim.dimension, claim.scope);
  for (const fact of c.facts.values()) open(fact.dimension, fact.scope);
  for (const duty of c.duties) {
    const dim = DIMENSIONS.find((x) => x === duty.kind);
    if (dim !== undefined) open(dim, duty.scope);
  }
  return topics;
}

function recipients(c: CompiledScenario, player: Id): OptionView[] {
  return c.groups.filter((g) => c.informs.has(`${player}>${g.id}`)).map((g) => ({ id: g.id, label: label(c, g.entity) }));
}

function citable(c: CompiledScenario, feed: FeedState): CitableView[] {
  return feed.read.flatMap((rec) => {
    const def = c.observations.get(rec.obs);
    if (def === undefined || !isClaimRecord(def)) return [];
    const value = readValueText(c, feed, rec);
    const fact = def.fact === null ? undefined : c.facts.get(def.fact);
    const stated = fact === undefined ? undefined : c.claimList.find((x) => x.fact === fact.id && x.value === rec.symbol);
    return [{
      topic: stated?.id ?? (fact === undefined ? null : `open:${fact.dimension}:${fact.scope}`),
      id: keyId(rec.key), key: [rec.key[0], rec.key[1], rec.key[2], rec.key[3]] as const,
      label: `${label(c, def.source)} · ${value ?? def.label} · received ${clock(rec.key[0])}`,
      source: label(c, def.source), quality: rec.quality, observedTick: rec.sampleTick, receivedTick: rec.key[0], fresh: rec.fresh,
    }];
  });
}

function playerActions(c: CompiledScenario, feed: FeedState): Action[] {
  const r = c.roles.get(role(feed));
  return r === undefined ? [] : r.can.flatMap((id) => {
    const a = c.actions.get(id);
    return a === undefined ? [] : [a];
  });
}

function requestView(c: CompiledScenario, feed: FeedState, a: Action): CommandView {
  const projected = feed.actions.find((x) => x.id === a.id);
  const available = projected?.available === true && feed.clock.busy === null;
  return {
    id: a.id, text: a.label, label: a.label, target: label(c, a.target), costTicks: a.costTicks, kind: "probe", available,
    reason: available ? null : feed.clock.terminal ? "The run has finished." : a.costTicks + feed.clock.tick > feed.clock.horizon ? "Not enough incident time remains." : "Not available at this boundary.",
  };
}

/* ---------------------------------------------------------------- promises, due work, people */

function promiseRows(c: CompiledScenario, feed: FeedState): PromiseRowView[] {
  const tick = feed.clock.tick;
  return feed.promises.flatMap((p) => {
    if (p.kind !== "contact" && p.kind !== "outcome" && p.kind !== "assignment") return [];
    const state: PromiseState = p.state === "kept" || p.state === "missed" || p.state === "renegotiated" ? p.state : "pending";
    const sent = feed.dispatches.find((d) => sameKey(d.key, p.origin));
    return [{
      id: `${keyId(p.origin)}:${p.recipient}:${String(p.ordinal)}`, kind: p.kind, recipient: label(c, p.recipient), recipientId: p.recipient,
      scope: scopeLabel(c, p.scope), owner: label(c, p.owner), dueTick: p.due, state, closedTick: p.closedAt,
      sentTick: sent?.sendTick ?? p.origin[0], linkable: state === "pending" && tick <= p.due,
    }];
  });
}

function dueView(c: CompiledScenario, feed: FeedState, promises: readonly PromiseRowView[]): DueView {
  const tick = feed.clock.tick;
  const pending = promises.filter((p) => p.state === "pending" && p.kind !== "assignment" && p.dueTick >= tick);
  const cycles = feed.duties.filter((d) => d.open && d.dueTick !== null && d.dueTick >= tick && c.duties.find((x) => x.id === d.id)?.kind === "contact");
  const times = [...pending.map((p) => p.dueTick), ...cycles.map((d) => d.dueTick ?? 0)];
  const next = times.length === 0 ? null : Math.min(...times);
  const player = role(feed);
  if (next !== null) {
    const promised = pending.filter((p) => p.dueTick === next);
    const due = cycles.filter((d) => d.dueTick === next).map((d) => c.duties.find((x) => x.id === d.id)).filter((d): d is Duty => d !== undefined);
    const names = promised.length > 0 ? [...new Set(promised.map((p) => p.recipient))] : [...new Set(due.map((d) => label(c, d.recipient)))];
    const first = promised[0];
    const scope = first === undefined ? scopeLabel(c, due[0]?.scope ?? "") : first.scope;
    return {
      kind: promised.length > 0 ? "promise" : "contact-cycle",
      recipient: names.join(", "),
      scope,
      owner: first === undefined ? label(c, due[0]?.owner ?? player) : first.owner,
      dueTick: next,
      state: next === tick ? "due-now" : "due-later",
    };
  }
  const missed = [...promises].reverse().find((p) => p.state === "missed");
  if (missed !== undefined) return { kind: "promise", recipient: missed.recipient, scope: missed.scope, owner: missed.owner, dueTick: missed.dueTick, state: "broken" };
  const kept = [...promises].reverse().find((p) => p.state === "kept");
  if (kept !== undefined) return { kind: "promise", recipient: kept.recipient, scope: kept.scope, owner: kept.owner, dueTick: kept.dueTick, state: "kept" };
  return { kind: "contact-cycle", recipient: "No contact due", scope: "", owner: label(c, player), dueTick: tick, state: "kept" };
}

function signed(n: number): string {
  return n > 0 ? `+${count(n)}` : n < 0 ? `\u2212${count(-n)}` : "0";
}

function people(c: CompiledScenario, feed: FeedState): PeopleRowView[] {
  return feed.groups.flatMap((g) => {
    const def = c.groups.find((x) => x.id === g.id);
    if (def === undefined) return [];
    const reactions: ReactionView[] = feed.reactions.filter((r) => r.group === g.id).map((r) => {
      const parts = r.delta.flatMap((v, i) => (v === 0 ? [] : [`${AXIS_WORDS[i] ?? "value"} ${signed(v)}${i < 4 ? " bp" : ""}`]));
      const parent = r.parents[0];
      const sent = parent === undefined ? undefined : feed.dispatches.find((d) => sameKey(d.key, parent));
      const promise = parent === undefined ? undefined : feed.promises.find((p) => sameKey(p.origin, parent));
      const cause = sent !== undefined
        ? `${r.row === "missedPromise" || r.row === "keptPromise" ? "promise in the dispatch sent" : "dispatch sent"} at ${clock(sent.sendTick)} by ${label(c, sent.speaker)}`
        : promise !== undefined ? `promise due ${clock(promise.due)}` : "incident event";
      return { id: keyId(r.key), tick: r.key[0], what: REACTION_WORDS[r.row] ?? humanizeId(r.row), change: parts.length === 0 ? "no change" : parts.join(" · "), cause };
    });
    return [{ id: g.id, label: label(c, def.entity), kind: def.kind, trustBp: g.trustBp, confidenceBp: g.confidenceBp, pressureBp: g.pressureBp, moraleBp: g.moraleBp, tickets: g.tickets, reactions }];
  });
}

function assignable(c: CompiledScenario, feed: FeedState): AssignableView[] {
  const player = role(feed);
  return playerActions(c, feed).filter((a) => a.verb === "assign").flatMap((a) => {
    const duty = c.duties.find((d) => d.id === a.target);
    if (duty === undefined) return [];
    const owner = c.roles.get(duty.owner);
    const to = owner !== undefined && owner.id !== player ? owner : undefined;
    if (to === undefined) return [];
    const liaison = to.can.some((id) => c.actions.get(id)?.verb === "send");
    const audiences = c.groups.filter((g) => c.informs.has(`${to.id}>${g.id}`) || c.groupResponder.get(g.id) === to.id).map((g) => g.id);
    const projected = feed.duties.find((d) => d.id === duty.id);
    const record = feed.assignments.find((x) => x.duty === duty.id);
    const available = feed.actions.find((x) => x.id === a.id)?.available === true && feed.clock.busy === null;
    const state: AssignableView["state"] = record === undefined ? "unassigned" : record.acknowledged ? "acknowledged" : "pending";
    return [{
      id: a.id, duty: duty.id, dutyLabel: humanizeId(label(c, duty.id)), to: to.id, toLabel: label(c, to.id), liaison, audiences, available,
      reason: available ? null : state !== "unassigned" ? `Already requested from ${label(c, to.id)}.` : projected?.open === true ? "Not available at this boundary." : `${humanizeId(label(c, duty.id))} is not open yet.`,
      state,
    }];
  });
}

/* ---------------------------------------------------------------- frontier */

function frontier(c: CompiledScenario, feed: FeedState): TalkView["frontier"] {
  const player = role(feed);
  const cited = citedKeys(feed);
  const tick = feed.clock.tick;
  const confirmed: FrontierRowView[] = [];
  const leads: FrontierRowView[] = [];
  for (const rec of feed.read) {
    const def = c.observations.get(rec.obs);
    if (def === undefined || !isClaimRecord(def)) continue;
    const value = readValueText(c, feed, rec);
    const row: FrontierRowView = {
      id: keyId(rec.key),
      claim: value === null ? def.label : `${def.label} · ${value}`,
      source: label(c, def.source),
      authority: rec.quality === "verified" ? "verified record" : "attributed report",
      scope: scopeLabel(c, def.scope),
      observedTick: rec.sampleTick,
      receivedTick: rec.key[0],
      freshness: rec.fresh ? "fresh" : rec.expiryTick < tick ? "historical" : "stale",
      state: cited.some((k) => sameKey(k, rec.key)) ? "cited" : "read",
      owner: null,
      nextCheck: null,
      contactTick: null,
    };
    (rec.quality === "verified" ? confirmed : leads).push(row);
  }
  const unknowns: FrontierRowView[] = feed.duties.flatMap((d) => {
    const def = c.duties.find((x) => x.id === d.id);
    if (def === undefined || !d.open || def.kind === "contact") return [];
    const next = c.actions.get(def.nextCheck);
    const record = feed.assignments.find((x) => x.duty === d.id);
    const pending = record !== undefined && !record.acknowledged ? ` · owner requested · awaiting ${label(c, record.to)}’s acknowledgement` : "";
    return [{
      id: `duty-${d.id}`,
      claim: `${humanizeId(label(c, d.id))} · ${scopeLabel(c, def.scope)} · still open${pending}`,
      source: label(c, def.owner),
      authority: "duty owner",
      scope: scopeLabel(c, def.scope),
      observedTick: d.openedAt,
      receivedTick: null,
      freshness: "fresh",
      state: "available",
      owner: d.acknowledged || def.owner === player ? label(c, def.owner) : null,
      nextCheck: (d.acknowledged || def.owner === player) && next !== undefined ? next.label : null,
      contactTick: d.acknowledged || def.owner === player ? d.dueTick : null,
    }];
  });
  return { confirmed, leads, unknowns };
}

function latestCertificate(c: CompiledScenario, feed: FeedState): ProjectedObservation | undefined {
  let best: ProjectedObservation | undefined;
  for (const rec of feed.read) {
    const def = c.observations.get(rec.obs);
    if (def === undefined || !isCertificate(def)) continue;
    if (best === undefined || rec.key[0] > best.key[0] || (rec.key[0] === best.key[0] && rec.key[2] > best.key[2])) best = rec;
  }
  return best;
}

function receipt(c: CompiledScenario, feed: FeedState, population: string): PairedReceiptView | null {
  const rec = latestCertificate(c, feed);
  if (rec === undefined || rec.value !== 1 || !rec.fresh) return null;
  const def = c.observations.get(rec.obs);
  // The certified pair's first window is when the scoped service test began to hold (06a S3 4:30 row).
  const verifiedTick = rec.rows === null ? rec.sampleTick : rec.rows[0];
  return {
    statement: `${population} restored at ${clock(verifiedTick)} · confirmation received ${clock(rec.key[0])}`,
    verifiedTick,
    verifiedBy: def === undefined ? "the responder" : label(c, def.source),
    receivedTick: rec.key[0],
    scope: rec.rows === null ? `${population} · sampled ${clock(rec.sampleTick)}` : `${population} · certified windows ${clock(rec.rows[0])} and ${clock(rec.rows[1])} · sampled ${clock(rec.sampleTick)} · ${def?.label ?? ""}`,
  };
}

/* ---------------------------------------------------------------- deliveries */

function certaintyWord(k: Certainty): string {
  return k === "confirmed" ? "Confirmed" : k === "reported" ? "Reported" : k === "suspected" ? "Suspected" : "Unknown";
}

function dispatchLines(c: CompiledScenario, feed: FeedState, d: Pick<ProjectedDispatch, "clauses" | "commitments" | "owner" | "nextAction" | "framing" | "correction">): string[] {
  const lines: string[] = [];
  for (const cl of d.clauses) {
    const topic = cl.claim === null ? `${dimensionHeading(cl.dimension)} · open question` : (() => {
      const claim = c.claims.get(cl.claim);
      return claim === undefined ? cl.claim : `${dimensionHeading(claim.dimension)}: ${humanizeId(claim.value)}`;
    })();
    const cites = cl.cites.length === 0 ? "no citation" : `citing ${cl.cites.map((k) => {
      const rec = feed.read.find((r) => sameKey(r.key, k));
      const def = rec === undefined ? undefined : c.observations.get(rec.obs);
      return def === undefined ? keyId(k) : `${label(c, def.source)} · ${clock(k[0])}`;
    }).join(", ")}`;
    lines.push(`${certaintyWord(cl.certainty)} · ${topic} · ${scopeLabel(c, cl.scope)} · ${cites}`);
  }
  for (const cm of d.commitments) {
    lines.push(commitmentLine(c, cm));
  }
  lines.push(`Owner ${d.owner === null ? "none named" : label(c, d.owner)} · next action ${d.nextAction === null ? "none named" : c.actions.get(d.nextAction)?.label ?? d.nextAction} · framing ${d.framing}`);
  if (d.correction !== null) lines.push(`Corrects the promise sent at ${clock(d.correction[0])}`);
  return lines;
}

function commitmentLine(c: CompiledScenario, cm: Pick<Commit, "kind" | "recipient" | "scope" | "due" | "claim">): string {
  const who = label(c, cm.recipient);
  if (cm.kind === "contact") return `I’ll send an update to ${who} by ${clock(cm.due)} · ${scopeLabel(c, cm.scope)}`;
  if (cm.kind === "outcome") {
    const claim = cm.claim === null ? undefined : c.claims.get(cm.claim);
    return `${claim === undefined ? "Outcome" : humanizeId(claim.value)} by ${clock(cm.due)} · told to ${who} · ${scopeLabel(c, cm.scope)}`;
  }
  return `Owner acknowledgement from ${who} by ${clock(cm.due)}`;
}

function deliveries(c: CompiledScenario, feed: FeedState): DeliveryView[] {
  return feed.dispatches.map((d) => {
    const lines = dispatchLines(c, feed, d);
    return {
      id: keyId(d.key),
      recipients: d.delivered.map((g) => label(c, g)),
      sentTick: d.sendTick,
      deliveredTick: d.deliveryTick,
      summary: lines.join(" · "),
      speaker: label(c, d.speaker),
      lines,
      pending: d.audiences.filter((a) => !d.delivered.includes(a)).map((a) => label(c, a)),
      correction: d.correction === null ? null : `promise sent at ${clock(d.correction[0])}`,
    };
  });
}

/** Who controls the promised outcome and whether this seat holds an authorized estimate for it. */
function outcomeControl(c: CompiledScenario, feed: FeedState, service: Id | null, population: Id | null): string {
  const owner = service === null ? undefined : c.doc.common.edges.find((e) => e.kind === "owns" && e.to === service)?.from;
  const who = owner === undefined ? "Another team" : label(c, owner);
  const claim = c.claimList.find((x) => x.outcome !== null && (population === null || x.scope === population));
  const estimate = claim?.estimateObs ?? null;
  const read = estimate === null ? undefined : [...feed.read].reverse().find((r) => r.obs === estimate && r.fresh);
  const tail = estimate === null
    ? "This case publishes no authorized restoration estimate, so the promise is judged on what you have read when you send it."
    : read === undefined ? "No authorized estimate has been received." : `Authorized estimate received at ${clock(read.key[0])}.`;
  return `${who} controls restoration. ${tail}`;
}

/* ---------------------------------------------------------------- view */

function waits(feed: FeedState): TalkView["waits"] {
  const clk = feed.clock;
  if (clk.terminal || clk.tick >= clk.horizon || clk.busy !== null) return [];
  const left = clk.horizon - clk.tick;
  const out: { ticks: number; label: string }[] = [];
  for (const n of [1, 2]) if (n <= left) out.push({ ticks: n, label: `Wait ${String(n * 30)}s · ${clock(clk.tick)} → ${clock(clk.tick + n)}` });
  const next = feed.duties.filter((d) => d.open && d.dueTick !== null && d.dueTick > clk.tick + 2 && d.dueTick <= clk.horizon).map((d) => d.dueTick ?? 0).sort((a, b) => a - b)[0];
  if (next !== undefined) out.push({ ticks: next - clk.tick, label: `Wait to the next due contact · ${clock(next)} · ${costText(next - clk.tick)}` });
  return out;
}

export function talkView(input: TalkInput): TalkView {
  const { compiled: c, feed, header } = input;
  const player = role(feed);
  const objective = c.objectives.get(feed.clock.seat);
  const flow = c.flows.find((f) => f.id === objective?.flow);
  const service = flow === undefined ? "Service" : label(c, flow.service);
  const population = flow === undefined ? "Affected customers" : scopeLabel(c, flow.population);

  const handover = feed.read.filter((r) => c.observations.get(r.obs)?.acquire === "initial");
  const impact = handover.find((r) => {
    const def = c.observations.get(r.obs);
    return def?.fact !== null && def?.fact !== undefined && c.facts.get(def.fact)?.dimension === "impact";
  }) ?? handover[0];
  const impactDef = impact === undefined ? undefined : c.observations.get(impact.obs);
  const impactLine = impactDef === undefined ? c.doc.objective : impactDef.label.replace(" | ", ": ");
  const others = (objective?.duties ?? []).map((id) => c.duties.find((d) => d.id === id)).filter((d): d is Duty => d !== undefined && d.kind !== "contact" && d.owner !== player);
  const ownership = [`You own the next update as ${label(c, player)}.`, ...others.map((d) => `${humanizeId(label(c, d.id))} belongs to ${label(c, d.owner)}.`)].join(" ");

  const incoming: MessageView[] = feed.read.flatMap((rec) => {
    const def = c.observations.get(rec.obs);
    if (def === undefined || (def.acquire !== "report" && def.acquire !== "initial")) return [];
    const m = seatMessage(c, feed, rec);
    return m === null ? [] : [{ ...m, tick: rec.key[0] }];
  });

  const cites = citable(c, feed);
  const topics = claimTopics(c);
  const promises = promiseRows(c, feed);
  const actions = playerActions(c, feed);
  const requests = actions.filter((a) => a.verb === "inspect" || a.verb === "request").map((a) => requestView(c, feed, a));
  const certAction = actions.find((a) => (a.verb === "inspect" || a.verb === "request") && a.obs.some((o) => {
    const def = c.observations.get(o);
    return def !== undefined && isCertificate(def);
  }));
  const paired = receipt(c, feed, population);
  const nextChecks = [...new Set([...actions.map((a) => a.id), ...c.duties.map((d) => d.nextCheck)])];
  const live: TalkLiveView = {
    topics,
    citable: cites,
    promises,
    people: people(c, feed),
    assignable: assignable(c, feed),
    requests,
    awaitingRequest: certAction === undefined ? null : requestView(c, feed, certAction),
    unread: feed.unread.map((u) => ({ id: keyId(u.key), label: u.label, ref: [u.key[0], u.key[1], u.key[2], u.key[3]] as const })),
    verdict: feed.clock.terminal ? `${population} communications ${outcomeWords(feed.clock.outcome)} at ${clock(feed.clock.tick)}` : null,
    ended: feed.clock.terminal || feed.clock.tick >= feed.clock.horizon,
    outcomeText: `${service} will be restored by …`,
    outcomeControl: outcomeControl(c, feed, flow?.service ?? null, flow?.population ?? null),
    contactControl: `You control this contact as ${label(c, player)}.`,
  };
  const firstContact = c.duties.find((d) => d.kind === "contact" && d.owner === player);
  const scopes = [...new Set([flow?.population ?? "", ...c.claimList.map((x) => x.scope), ...c.duties.map((d) => d.scope)].filter((x) => x !== ""))];
  const tick = feed.clock.tick;
  const dueTicks: number[] = [];
  for (let t = tick + 1; t <= Math.min(c.horizon, tick + 20); t += 1) dueTicks.push(t);
  return {
    header: { ...header, clock: liveClock(c, feed) },
    brief: [`${service} incident · customer updates`, impactLine, ownership, c.doc.objective],
    due: dueView(c, feed, promises),
    incoming,
    unread: feed.unread.length,
    pin: impact === undefined ? null : { evidenceId: keyId(impact.key), label: `Pin ${impactDef === undefined ? "handover" : label(c, impactDef.source)} sample to draft` },
    awaiting: paired === null ? `${population} · awaiting engineering confirmation` : null,
    receipt: paired,
    frontier: frontier(c, feed),
    options: {
      recipients: recipients(c, player),
      scopes: scopes.map((id) => ({ id, label: scopeLabel(c, id) })),
      claims: topics.map((t) => ({ id: t.id, label: t.label })),
      evidence: cites.map((x) => ({ id: x.id, label: x.label })),
      owners: c.roleIds.map((id) => ({ id, label: label(c, id) })),
      nextActions: nextChecks.flatMap((id) => {
        const a = c.actions.get(id);
        return a === undefined ? [] : [{ id, label: a.label }];
      }),
      workarounds: topics.filter((t) => t.dimension === "workaround" && t.claim !== null).map((t) => ({ id: t.id, label: t.label })),
      dueTicks,
    },
    draft: {
      recipients: [], scope: flow?.population ?? scopes[0] ?? "", clauses: [], workaround: "", commitments: [], owner: player,
      nextAction: firstContact?.nextCheck ?? actions[0]?.id ?? "", framing: "neutral", replyTo: [], correction: null, delegate: null,
    },
    delivered: deliveries(c, feed),
    openWork: openDutyViews(c, feed),
    waits: waits(feed),
    live,
  };
}

/* ---------------------------------------------------------------- canonical dispatch */

export type DraftProblem = { readonly field: "recipients" | "clauses" | "commitments" | "accountability"; readonly message: string };

/** Structural problems that keep Send disabled (04 §5 invalid structure). Unsupported claims are not problems. */
export function draftProblems(view: TalkView, draft: DraftView): DraftProblem[] {
  const out: DraftProblem[] = [];
  const topics = view.live?.topics ?? [];
  if (draft.recipients.length === 0) out.push({ field: "recipients", message: "Choose at least one recipient." });
  if (draft.recipients.length > 8) out.push({ field: "recipients", message: "At most eight recipients." });
  const seen = new Set<string>();
  for (const [i, cl] of draft.clauses.entries()) {
    const t = topics.find((x) => x.id === cl.claim);
    const k = t === undefined ? cl.claim : `${t.dimension}|${t.scope}`;
    if (seen.has(k)) out.push({ field: "clauses", message: `Clause ${String(i + 1)} repeats an assertion at the same dimension and scope; remove one or change its scope.` });
    seen.add(k);
    if (t !== undefined && t.claim === null && cl.certainty !== "unknown") out.push({ field: "clauses", message: `Clause ${String(i + 1)} is an open question; set its certainty to Unknown or choose a claim.` });
  }
  if (draft.workaround !== "") {
    const w = topics.find((x) => x.id === draft.workaround);
    const k = w === undefined ? draft.workaround : `${w.dimension}|${w.scope}`;
    if (seen.has(k)) out.push({ field: "clauses", message: "The workaround repeats a clause at the same dimension and scope." });
  }
  if (draft.clauses.length > 8 || draft.commitments.length > 8) out.push({ field: "clauses", message: "At most eight clauses and eight commitments." });
  for (const [i, cm] of draft.commitments.entries()) {
    if (!draft.recipients.includes(cm.recipient)) out.push({ field: "commitments", message: `Commitment ${String(i + 1)} is to an audience that is not a recipient of this dispatch.` });
    if (cm.dueTick <= view.header.clock.tick) out.push({ field: "commitments", message: `Commitment ${String(i + 1)} needs a future due time.` });
  }
  if (draft.delegate !== undefined && draft.delegate !== null) {
    const a = view.live?.assignable.find((x) => x.id === draft.delegate);
    if (a === undefined || !a.available) out.push({ field: "accountability", message: a?.reason ?? "That brief cannot be delegated now." });
    else if (draft.recipients.some((r) => !a.audiences.includes(r))) out.push({ field: "accountability", message: `${a.toLabel} cannot reach every recipient of this brief.` });
  }
  return out;
}

function citesFor(view: TalkView, ids: readonly string[]): EventKey[] {
  const live = view.live;
  if (live === undefined) return [];
  return ids.flatMap((id) => {
    const k = live.citable.find((x) => x.id === id)?.key;
    return k === undefined ? [] : [k];
  });
}

function promiseOrigin(feed: FeedState, id: string): EventKey | null {
  const p = feed.promises.find((x) => `${keyId(x.origin)}:${x.recipient}:${String(x.ordinal)}` === id);
  return p === undefined ? null : p.origin;
}

function dutyFor(c: CompiledScenario, kind: Commit["kind"], recipient: Id): Id | null {
  const want = kind === "contact" ? (d: Duty) => d.kind === "contact" : (d: Duty) => d.kind !== "contact" && d.kind !== "billing";
  return c.duties.find((d) => d.recipient === recipient && want(d))?.id ?? null;
}

/** A dispatch whose references are literal event keys (what the studio sends). */
export interface SentDraft extends Dispatch {
  readonly clauses: readonly ProjectedClause[];
  readonly replyTo: readonly EventKey[];
  readonly correction: EventKey | null;
}

/** Final structured fields of a draft as the engine's canonical Dispatch (sorted, deduplicated sets). */
export function draftToDispatch(c: CompiledScenario, feed: FeedState, view: TalkView, draft: DraftView): SentDraft {
  const topics = view.live?.topics ?? [];
  const clause = (topicId: string, certainty: Certainty, cites: readonly string[]): ProjectedClause => {
    const t = topics.find((x) => x.id === topicId);
    const claim: Claim | undefined = t?.claim === null || t === undefined ? undefined : c.claims.get(t.claim);
    return {
      dimension: DIMENSIONS.find((x) => x === t?.dimension) ?? "impact",
      scope: t?.scope ?? draft.scope,
      claim: certainty === "unknown" ? null : claim?.id ?? null,
      certainty,
      cites: citesFor(view, cites),
    };
  };
  const clauses = draft.clauses.map((cl) => clause(cl.claim, cl.certainty, cl.cites ?? (cl.evidence === null ? [] : [cl.evidence])));
  if (draft.workaround !== "") clauses.push(clause(draft.workaround, "confirmed", []));
  const commitments: Commit[] = draft.commitments.map((cm) => {
    const outcomeClaim = cm.claim ?? c.claimList.find((x) => x.outcome !== null && x.scope === (cm.scope ?? draft.scope))?.id ?? null;
    return {
      kind: cm.kind,
      recipient: cm.recipient,
      scope: cm.scope ?? draft.scope,
      due: cm.dueTick,
      claim: cm.kind === "outcome" ? outcomeClaim : null,
      duty: dutyFor(c, cm.kind, cm.recipient),
    };
  });
  const replyTo = (draft.replyTo ?? []).map((id) => promiseOrigin(feed, id)).filter((k): k is EventKey => k !== null);
  const unique = replyTo.filter((k, i) => replyTo.findIndex((x) => sameKey(x, k)) === i).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
  const correction = draft.correction === undefined || draft.correction === null ? null : promiseOrigin(feed, draft.correction);
  return {
    audiences: [...new Set(draft.recipients)].sort(),
    scope: draft.scope,
    clauses,
    owner: draft.owner === "" ? null : draft.owner,
    nextAction: draft.nextAction === "" ? null : draft.nextAction,
    framing: draft.framing ?? "neutral",
    commitments,
    replyTo: unique,
    assignment: null,
    correction,
  };
}

/**
 * The seat input a reviewed draft issues: a delegated brief through its assign action, a linked
 * correction through the send action that declares a repair, otherwise a send action that reaches
 * the recipients (the first one that targets one of them, else the first plain send).
 */
export function sendInput(c: CompiledScenario, feed: FeedState, view: TalkView, draft: DraftView): { readonly verb: Id; readonly args: Json } | null {
  const dispatch = draftToDispatch(c, feed, view, draft);
  const actions = playerActions(c, feed);
  if (draft.delegate !== undefined && draft.delegate !== null) {
    const a = view.live?.assignable.find((x) => x.id === draft.delegate);
    if (a === undefined) return null;
    return { verb: a.id, args: { duty: a.duty, to: a.to, brief: dispatchJson(dispatch) } };
  }
  const sends = actions.filter((a) => a.verb === "send");
  const repair = sends.find((a) => a.effects.length > 0);
  const plain = sends.filter((a) => a.effects.length === 0);
  const action = dispatch.correction !== null && repair !== undefined
    ? repair
    : dispatch.audiences.map((g) => plain.find((a) => a.target === g)).find((a) => a !== undefined) ?? plain[0] ?? sends[0];
  return action === undefined ? null : { verb: action.id, args: dispatchJson(dispatch) };
}

/** An owner request for an open duty: the assignee receives a neutral brief naming its next check. */
export function ownerRequest(c: CompiledScenario, view: TalkView, assignId: Id): { readonly verb: Id; readonly args: Json } | null {
  const a = view.live?.assignable.find((x) => x.id === assignId);
  const duty = a === undefined ? undefined : c.duties.find((d) => d.id === a.duty);
  if (a === undefined || duty === undefined) return null;
  const brief: SentDraft = {
    audiences: [duty.recipient], scope: duty.scope, clauses: [], owner: a.to, nextAction: duty.nextCheck, framing: "neutral",
    commitments: [], replyTo: [], assignment: null, correction: null,
  };
  return { verb: a.id, args: { duty: a.duty, to: a.to, brief: dispatchJson(brief) } };
}

/** Readable lines of a draft exactly as it would be sent (preview). */
export function draftLines(c: CompiledScenario, feed: FeedState, view: TalkView, draft: DraftView): string[] {
  return dispatchLines(c, feed, draftToDispatch(c, feed, view, draft));
}

/** Wire form of a dispatch (plain JSON with literal event keys). */
export function dispatchJson(d: SentDraft): Json {
  return {
    audiences: [...d.audiences],
    scope: d.scope,
    clauses: d.clauses.map((cl) => ({ dimension: cl.dimension, scope: cl.scope, claim: cl.claim, certainty: cl.certainty, cites: cl.cites.map((k) => [...k]) })),
    owner: d.owner,
    nextAction: d.nextAction,
    framing: d.framing,
    commitments: d.commitments.map((cm) => ({ kind: cm.kind, recipient: cm.recipient, scope: cm.scope, due: cm.due, claim: cm.claim, duty: cm.duty })),
    replyTo: d.replyTo.map((k) => [...k]),
    assignment: null,
    correction: d.correction === null ? null : [...d.correction],
  };
}
