/**
 * break-ui stress fixtures (06b §5 "Break-ui fixtures and measurable expected behavior").
 * Synthetic extremes injected through the same view contract as ordinary fixtures. They are
 * geometry tests only and never reference play outcomes or engine results.
 */
import type { MessageView, OpsView, PostmortemView, TalkView, TreeNodeView } from "@branchlab/core/ui";
import { OPS_FIXTURES } from "./ops.ts";
import { SCREEN_FIXTURES } from "./screens.ts";
import { TALK_FIXTURES } from "./talk.ts";
import type { Fixture } from "./types.ts";

/** 96-character ID with repeated hyphens and one long unbroken token. */
export const LONG_ID = "checkout--east--canary--promo--submit--rev-c81f2a-x7Qm9KpR2vLw8NcY4tHb6JdF3sGz5ZeQwErTyUiOpAsDfG";
/** The full 107-character archived log line from the scenario. */
export const LONG_LOG = "13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa";
/** 160-character branch title, identical on two siblings. */
export const LONG_TITLE =
  "Colleague's careful rollback rehearsal for the East promo cohort holding recommendations on while the old queue drains and Billing confirms both reported orders";

function isScreen<S extends Fixture["screen"]>(f: Fixture, screen: S): f is Extract<Fixture, { screen: S }> {
  return f.screen === screen;
}

function pick<S extends Fixture["screen"]>(id: string, screen: S): Extract<Fixture, { screen: S }> {
  const all: readonly Fixture[] = [...OPS_FIXTURES, ...TALK_FIXTURES, ...SCREEN_FIXTURES];
  const found = all.find((f) => f.id === id);
  if (found === undefined || !isScreen(found, screen)) throw new RangeError(`break-ui base fixture ${id} is not a ${screen} fixture.`);
  return found;
}

const opsBase = pick("ops-0330-one-window", "ops").view;
const talkBase = pick("talk-0300-due-now", "talk").view;
const pmBase = pick("postmortem-compare", "postmortem").view;

const longer = (text: string): string => `${text} ${text.slice(0, Math.ceil(text.length * 0.7))}`;

function arrivals(): readonly MessageView[] {
  const out: MessageView[] = [];
  for (let i = 0; i < 50; i += 1) {
    out.push({
      id: `burst-${String(i)}`,
      tick: 7,
      speaker: i % 2 === 0 ? "Checkout on-call" : "Support",
      role: i % 2 === 0 ? "log relay" : "customer desk",
      audience: "on-call",
      kind: i % 2 === 0 ? "measured" : "report",
      text: `${LONG_LOG}\nretry ${String(i + 1)} of 50 · ${i % 3 === 0 ? LONG_ID : "order still pending"}\n${i % 5 === 0 ? "second line kept as written" : "end"}`,
    });
  }
  return out;
}

const STRESS_OPS: OpsView = {
  ...opsBase,
  target: { name: longer("East checkout promo submit route"), id: LONG_ID },
  chips: opsBase.chips.map((c) => ({ ...c, label: longer(c.label) })),
  receipts: [
    ...opsBase.receipts,
    { id: "r-log", requestId: "req-0099", command: "logs checkout errors", target: LONG_ID, issuedTick: 7, sampleFrom: 7, sampleTo: 8, source: "Read archived checkout errors", rows: [], lines: [LONG_LOG, LONG_LOG.replace("503", "504")] },
  ],
  measures: [
    { id: "spike", label: "Repeat lookups at the spike", unit: "attempts per 30 s", format: "count", denominator: null, scope: LONG_ID, source: "lookup.repeat", window: "30 s", severity: "critical", points: [{ tick: 6, value: 120 }, { tick: 7, value: 9999 }], domainMax: 10000, latest: { tick: 7, value: 9999, state: "fresh" }, refresh: null },
    { id: "zero", label: "Failed originals", unit: "orders", format: "count", denominator: "of 100 offered originals", scope: "East checkout", source: "ops-window certificate", window: "30 s", severity: "nominal", points: [{ tick: 7, value: 0 }], domainMax: 100, latest: { tick: 7, value: 0, state: "fresh" }, refresh: null },
    { id: "unknown", label: "Payment timeouts", unit: "requests", format: "count", denominator: null, scope: "Payments", source: "not sampled", window: "30 s", severity: null, points: [{ tick: 6, value: null }], domainMax: 100, latest: { tick: 7, value: null, state: "no-sample" }, refresh: { command: "inspect pressure", costTicks: 1 } },
    { id: "money", label: "Estimated contribution at risk", unit: "", format: "money-cents", denominator: null, scope: "East checkout", source: "scenario prices", window: null, severity: "degraded", points: [{ tick: 2, value: 1234567 }], domainMax: 2000000, latest: { tick: 2, value: 1234567, state: "stale" }, refresh: { command: "status checkout", costTicks: 1 } },
  ],
  room: [...opsBase.room, ...arrivals()],
  mitigations: opsBase.mitigations.map((m) => ({ ...m, target: LONG_ID, label: longer(m.label), affected: longer(m.affected) })),
};

const EIGHT = ["enterprise", "public", "sales", "support", "vp", "payments-desk", "oncall", "regional-partners"] as const;

const STRESS_TALK: TalkView = {
  ...talkBase,
  options: {
    ...talkBase.options,
    recipients: EIGHT.map((id) => ({ id, label: longer(`${id.replace(/-/g, " ")} audience for East buyers`) })),
    claims: talkBase.options.claims.map((c) => ({ ...c, label: longer(c.label) })),
  },
  draft: {
    recipients: [...EIGHT],
    scope: "east-buyers",
    clauses: EIGHT.map((_, i) => ({ claim: talkBase.options.claims[i % talkBase.options.claims.length]?.id ?? "observed-impact", certainty: i % 2 === 0 ? "confirmed" : "unknown", evidence: i % 2 === 0 ? "onset-sample" : null })),
    workaround: "saved-basket",
    commitments: EIGHT.map((id, i) => ({ kind: i % 3 === 0 ? "outcome" : "contact", recipient: id, dueTick: 9 + i })),
    owner: "incident-lead",
    nextAction: "ledger-sweep",
  },
  incoming: [...talkBase.incoming, ...arrivals().map((m) => ({ ...m, tick: 6 }))],
  unread: 50,
};

function manyNodes(): readonly TreeNodeView[] {
  const nodes: TreeNodeView[] = [{ id: "s-start", branchId: "b-0a4f71c2", kind: "start", tick: 0, decision: null, label: "Start", depth: 0, parentNodeId: null, lastInput: null }];
  for (let i = 1; i <= 4096; i += 1) {
    const tick = Math.floor(i / 4);
    nodes.push({ id: `s-pd${String(i)}`, branchId: "b-0a4f71c2", kind: "predecision", tick, decision: i, label: "Before decision", depth: 0, parentNodeId: null, lastInput: i === 1 ? null : "wait" });
  }
  // Two siblings with identical 160-char titles at before decision 4 · 1:30, plus a 64-deep lineage.
  nodes.push({ id: "s-b", branchId: "b-3c9e2d10", kind: "predecision", tick: 3, decision: 4, label: "Ready", depth: 1, parentNodeId: "s-pd4", lastInput: null });
  nodes.push({ id: "s-c", branchId: "b-8f1a6b47", kind: "predecision", tick: 3, decision: 4, label: "Ready", depth: 1, parentNodeId: "s-pd4", lastInput: null });
  let parent = "s-c";
  for (let d = 2; d <= 64; d += 1) {
    const id = `s-deep${String(d)}`;
    nodes.push({ id, branchId: "b-8f1a6b47", kind: "tick", tick: 3 + d, decision: 4, label: "Tick", depth: d, parentNodeId: parent, lastInput: "wait" });
    parent = id;
  }
  return nodes;
}

const STRESS_PM: PostmortemView = {
  ...pmBase,
  header: { ...pmBase.header, playing: { ...pmBase.header.playing, id: "b-8f1a6b47", name: "Branch C", title: LONG_TITLE, parentName: "Original", from: { kind: "predecision", tick: 3, decision: 4 } } },
  branches: [
    pmBase.branches[0] ?? pmBase.header.playing,
    { id: "b-3c9e2d10", name: "Branch B", title: LONG_TITLE, parentId: "b-0a4f71c2", parentName: "Original", from: { kind: "predecision", tick: 3, decision: 4 } },
    { id: "b-8f1a6b47", name: "Branch C", title: LONG_TITLE, parentId: "b-0a4f71c2", parentName: "Original", from: { kind: "predecision", tick: 3, decision: 4 } },
  ],
  nodes: manyNodes(),
  selectedNodeId: "s-c",
  compareWith: "b-3c9e2d10",
  card: {
    ...pmBase.card,
    incident: `${LONG_TITLE} · East checkout`,
    cost: "Cost unavailable · no priced measure recorded on this branch",
    openDuties: ["Billing audit · Billing owner · next settlement sweep · due 9:00", "Public contact · Unassigned · next contact Unscheduled", "Feature review · Service owner · reopen recommendations · due 20:00", "Sales contact · Incident lead · next contact 6:00", "Support contact · Incident lead · next contact 6:00"],
    link: null,
    replayId: "rp-8f1a6b47",
  },
};

const stress = (id: string, title: string, f: Fixture): Fixture => ({ ...f, id, title, source: "06b §5 break-ui stress input; synthetic geometry, never a reference outcome.", announce: "", next: {}, stress: true });

export const BREAK_UI_FIXTURES: readonly Fixture[] = [
  stress("break-ops", "break-ui · 96-char ID, 9,999, 0, Unknown, $12,345.67, 50 multiline arrivals, 107-char log", { ...pick("ops-0330-one-window", "ops"), view: STRESS_OPS }),
  stress("break-talk", "break-ui · 8 recipients, 8 clauses, 8 commitments, 50 arrivals", { ...pick("talk-0300-due-now", "talk"), view: STRESS_TALK }),
  stress("break-postmortem", "break-ui · 160-char sibling titles at 1:30, 4,096 inputs, 64-deep lineage, long card", { ...pick("postmortem-compare", "postmortem"), view: STRESS_PM }),
];
