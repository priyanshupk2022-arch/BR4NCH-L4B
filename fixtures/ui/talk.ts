/**
 * TalkTrack visual fixtures: scenarios/customer-stakeholder-crisis.scenario.json, start
 * a-pool-early (seed 0, early billing) and b-pool-late (seed 1, late billing). Arrival times,
 * texts and duties were transcribed from real engine projections of the lead's seat;
 * tests/unit/ui-fixtures.test.ts replays them and fails on any difference. A fixture before
 * 4:30 never contains the engineering restoration receipt.
 */
import type { DraftView, FrontierRowView, MessageView, RunHeaderView, TalkView } from "@branchlab/core/ui";
import type { Fixture } from "./types.ts";

/** Observation arrivals at the lead's seat, seed 0: [observation id, sample tick, text]. */
export const TALK_ARRIVALS_SEED0 = [
  ["onset-sample", 0, "6 of 100 original orders failed in the preceding 30 s."],
  ["vp-page", 1, "If we post this outside East, what customer sample can I cite?"],
  ["sales-page", 2, "Renewals is on the phone. Can I give them a restoration time?"],
  ["brief-ready", 3, "Comparison posted to the incident notebook. Ask for the traced cohort."],
  ["queue-page", 4, "I have orders with no response yet. Can someone give Support the last completed window?"],
  ["pair-report", 4, "Two callers each see a second pending card line. We have their case references."],
  ["audit-open", 4, "Regional settlement export is outstanding. Next sweep is on the billing rota."],
  ["account-page", 5, "Two pending lines are blocking our release. We will hold the next batch until someone calls."],
  ["case-receipt", 5, "Matched both references to captures. One capture per order at this cutoff."],
  ["deploy-page", 5, "Previous cohort is taking traffic. There is still work in the old queue."],
] as const;

/** Billing's case receipt arrives at 2:30 on seed 0 and at 3:30 on seed 1. */
export const CASE_RECEIPT_TICK = { "a-pool-early": 5, "b-pool-late": 7 } as const;
/** The engineering verification receipt reaches the lead at 4:30 on seed 0. */
export const ENGINEERING_RECEIPT_TICK = 9;
/** First contact cycle closes at 3:00 for every contact duty. */
export const FIRST_CONTACT_DUE = 6;

const HORIZON = 40;

function header(tick: number, head: string, seed: number, lastAccepted: string | null): RunHeaderView {
  return {
    incident: "East checkout",
    seatTitle: "TalkTrack",
    seed,
    edition: "Edition 1",
    mode: null,
    playing: { id: "b-71c2e0d4", name: "Original", title: null, parentId: null, parentName: null, from: null },
    lastAccepted,
    clock: { tick, horizon: HORIZON, mode: "holding", busyUntil: null, busyLabel: null },
    save: { state: "saved-on-device", head, tick },
  };
}

const MESSAGES: readonly MessageView[] = [
  { id: "onset-sample", tick: 0, speaker: "Support", role: "handover for customers", audience: null, kind: "report", text: "East report with the pager sample: 14:00Z East checkout monitor · 6 of 100 original orders failed in the preceding 30 s." },
  { id: "vp-page", tick: 1, speaker: "VP", role: "executive", audience: "incident lead", kind: "report", text: "If we post this outside East, what customer sample can I cite?" },
  { id: "sales-page", tick: 2, speaker: "Sales", role: "renewals", audience: "incident lead", kind: "report", text: "Renewals is on the phone. Can I give them a restoration time?" },
  { id: "brief-ready", tick: 3, speaker: "Engineering", role: "incident notebook", audience: "incident lead", kind: "receipt", text: "Comparison posted to the incident notebook. Ask for the traced cohort." },
  { id: "queue-page", tick: 4, speaker: "Support", role: "customer desk", audience: "incident lead", kind: "report", text: "I have orders with no response yet. Can someone give Support the last completed window?" },
  { id: "pair-report", tick: 4, speaker: "Support", role: "customer desk", audience: "incident lead", kind: "report", text: "Two callers each see a second pending card line. We have their case references." },
  { id: "account-page", tick: 5, speaker: "Enterprise desk", role: "account owner", audience: "incident lead", kind: "report", text: "Two pending lines are blocking our release. We will hold the next batch until someone calls." },
  { id: "deploy-page", tick: 5, speaker: "Release", role: "rollout bot", audience: "incident lead", kind: "report", text: "Previous cohort is taking traffic. There is still work in the old queue." },
];

/** Seed 1 adds two edge-rotation notes at 1:00 and 1:30. */
const SEED1_NOISE: readonly MessageView[] = [2, 3].map((tick) => ({ id: `noise-note-${String(tick)}`, tick, speaker: "Edge", role: "rotation bot", audience: "incident lead", kind: "report", text: "Edge rotation finished. Synthetic browse on the static route returned 200." }));

const through = (tick: number) => MESSAGES.filter((m) => m.tick <= tick);

const ONSET: FrontierRowView = {
  id: "onset-sample",
  claim: "6 of 100 East original orders failed in the 30 s before 14:00Z",
  source: "Pager · East checkout monitor",
  authority: "Measured",
  scope: "East buyers",
  observedTick: 0,
  receivedTick: 0,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: null,
  contactTick: null,
};

const CAUSE: FrontierRowView = {
  id: "cause",
  claim: "Why East orders are failing",
  source: "No finding received",
  authority: "Engineering",
  scope: "East checkout",
  observedTick: null,
  receivedTick: null,
  freshness: "fresh",
  state: "available",
  owner: "Engineering",
  nextCheck: "Request matched traces · +30s",
  contactTick: null,
};

const RESTORE_TIME: FrontierRowView = {
  id: "restore-time",
  claim: "When checkout will be restored",
  source: "No authorized estimate received",
  authority: "Engineering",
  scope: "East checkout",
  observedTick: null,
  receivedTick: null,
  freshness: "fresh",
  state: "available",
  owner: null,
  nextCheck: "Request service verification · +30s",
  contactTick: null,
};

const INTAKE: FrontierRowView = {
  id: "ticket-agreement",
  claim: "Two complaints received · two separate caller cases",
  source: "Intake receipt",
  authority: "Support intake",
  scope: "Two reported accounts",
  observedTick: 4,
  receivedTick: 4,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: null,
  contactTick: null,
};

const PAIR_REPORT: FrontierRowView = {
  id: "pair-report",
  claim: "Two callers each see a second pending card line",
  source: "Support · customer desk",
  authority: "Reported, not a payment record",
  scope: "Two reported accounts",
  observedTick: 4,
  receivedTick: 4,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: null,
  contactTick: null,
};

const caseReceipt = (tick: number): FrontierRowView => ({
  id: "case-receipt",
  claim: "Two reviewed orders · one capture each at the cutoff",
  source: "Billing · matched both references to captures",
  authority: "Billing owner",
  scope: "Two reported accounts",
  observedTick: tick,
  receivedTick: tick,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: null,
  contactTick: null,
});

const REGIONAL: FrontierRowView = {
  id: "audit-open",
  claim: "Regional settlement · still under review",
  source: "Billing rota · settlement export outstanding",
  authority: "Billing owner",
  scope: "East settlement ledger",
  observedTick: 4,
  receivedTick: 4,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: "Ask Billing for the next settlement sweep",
  contactTick: null,
};

const DEPLOY_LEAD: FrontierRowView = {
  id: "deploy-page",
  claim: "Previous cohort is taking traffic; old queue still draining",
  source: "Release · rollout bot",
  authority: "Reported",
  scope: "East checkout",
  observedTick: 5,
  receivedTick: 5,
  freshness: "fresh",
  state: "read",
  owner: null,
  nextCheck: null,
  contactTick: null,
};

const EMPTY_DRAFT: DraftView = { recipients: [], scope: "east-buyers", clauses: [], workaround: "", commitments: [], owner: "incident-lead", nextAction: "get-window" };

const OPTIONS: TalkView["options"] = {
  recipients: [
    { id: "enterprise", label: "Enterprise desk" },
    { id: "public", label: "Public status page" },
    { id: "sales", label: "Sales" },
    { id: "support", label: "Support" },
    { id: "vp", label: "VP" },
  ],
  scopes: [
    { id: "east-buyers", label: "East buyers" },
    { id: "case-pair", label: "Two reported accounts" },
    { id: "east-ledger", label: "East settlement ledger" },
  ],
  claims: [
    { id: "observed-impact", label: "Observed impact on East checkout" },
    { id: "received-reports", label: "Customer reports received" },
    { id: "case-single", label: "One capture per reported order" },
    { id: "case-double", label: "Two captures per reported order" },
    { id: "regional-restored", label: "East checkout restored" },
    { id: "refund-approved", label: "Refunds approved" },
  ],
  evidence: [{ id: "onset-sample", label: "Pager 6 of 100 East sample · 0:00" }],
  owners: [
    { id: "incident-lead", label: "Incident lead (you)" },
    { id: "billing-owner", label: "Billing owner" },
    { id: "account-liaison", label: "Account liaison" },
  ],
  nextActions: [
    { id: "get-window", label: "Request service verification" },
    { id: "ledger-sweep", label: "Ask Billing for the next settlement sweep" },
    { id: "ask-engineering", label: "Request matched traces" },
  ],
  workarounds: [{ id: "saved-basket", label: "Keep the saved basket and try again after the next update" }],
  dueTicks: [6, 9, 12, 15],
};

const withEvidence = (extra: readonly { readonly id: string; readonly label: string }[]): TalkView["options"] => ({ ...OPTIONS, evidence: [...OPTIONS.evidence, ...extra] });

const CONTACTS = (tick: number, covered: boolean): TalkView["openWork"] => [
  { id: "sales-contact", what: "Sales contact cycle", owner: "Incident lead", check: null, contactTick: covered ? 9 : FIRST_CONTACT_DUE, acknowledged: true },
  { id: "public-contact", what: "Public contact cycle", owner: "Account liaison", check: null, contactTick: FIRST_CONTACT_DUE, acknowledged: false },
  { id: "billing-audit", what: "Billing audit", owner: tick >= 4 ? "Billing owner" : null, check: tick >= 4 ? "Next settlement sweep" : null, contactTick: 18, acknowledged: false },
];

const WAITS: TalkView["waits"] = [
  { ticks: 1, label: "Wait 30s" },
  { ticks: 2, label: "Wait 60s" },
];

const SOURCE = "Engine projection of customer-stakeholder-crisis@1 at the lead's seat; values transcribed.";

function talk(id: string, title: string, view: TalkView, announce: string, next: Readonly<Record<string, string>>): Fixture {
  return { id, title, source: SOURCE, announce, next, stress: false, screen: "talk", view };
}

const BRIEF = ["East buyers are reporting failed checkouts.", "Sales wants a time it can give customers. You own the next update. Payment records belong to Billing."] as const;

const SENT_DELIVERY = {
  id: "d1",
  recipients: ["Enterprise desk", "Public status page", "Support", "VP"],
  sentTick: 0,
  deliveredTick: 0,
  summary: "Confirmed · observed impact on East buyers, citing the pager sample at 0:00 · cause unknown · next update by 3:00",
} as const;

export const TALK_FIXTURES: readonly Fixture[] = [
  talk(
    "talk-0000-entry",
    "S3 at 0:00 · Support handover, one pin, nothing sent",
    {
      header: header(0, "fx00c0", 0, null),
      brief: BRIEF,
      due: { kind: "contact-cycle", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-later" },
      incoming: through(0),
      unread: 0,
      pin: { evidenceId: "onset-sample", label: "Pin East report to draft" },
      awaiting: null,
      receipt: null,
      frontier: { confirmed: [ONSET], leads: [], unknowns: [CAUSE, RESTORE_TIME] },
      options: OPTIONS,
      draft: EMPTY_DRAFT,
      delivered: [],
      openWork: CONTACTS(0, false),
      waits: WAITS,
    },
    "",
    { send: "talk-0000-sent" },
  ),
  talk(
    "talk-0000-sent",
    "S3 at 0:00 after Send · delivered to four audiences, next update promised by 3:00",
    {
      header: header(0, "fx00c1", 0, "send-update at 0:00"),
      brief: BRIEF,
      due: { kind: "contact-cycle", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-later" },
      incoming: through(0),
      unread: 0,
      pin: null,
      awaiting: null,
      receipt: null,
      frontier: { confirmed: [{ ...ONSET, state: "cited" }], leads: [], unknowns: [CAUSE, RESTORE_TIME] },
      options: OPTIONS,
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY],
      openWork: CONTACTS(0, false),
      waits: WAITS,
    },
    "Sent and delivered at 0:00 to Enterprise desk, Public status page, Support and VP.",
    { "wait:1": "talk-0030-vp", "wait:2": "talk-0100-sales" },
  ),
  talk(
    "talk-0030-vp",
    "S3 at 0:30 · an interrupt arrives while the Sales contact stays in view",
    {
      header: header(1, "fx01c2", 0, "wait to 0:30"),
      brief: BRIEF,
      due: { kind: "contact-cycle", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-later" },
      incoming: through(1),
      unread: 1,
      pin: null,
      awaiting: null,
      receipt: null,
      frontier: { confirmed: [{ ...ONSET, state: "cited" }], leads: [], unknowns: [CAUSE, RESTORE_TIME] },
      options: OPTIONS,
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY],
      openWork: CONTACTS(1, false),
      waits: WAITS,
    },
    "New message at 0:30 from VP.",
    { "wait:1": "talk-0100-sales" },
  ),
  talk(
    "talk-0100-sales",
    "S3 at 1:00 · Sales asks for a restoration time",
    {
      header: header(2, "fx02c3", 0, "wait to 1:00"),
      brief: BRIEF,
      due: { kind: "contact-cycle", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-later" },
      incoming: through(2),
      unread: 1,
      pin: null,
      awaiting: null,
      receipt: null,
      frontier: { confirmed: [{ ...ONSET, state: "cited" }], leads: [], unknowns: [CAUSE, RESTORE_TIME] },
      options: OPTIONS,
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY],
      openWork: CONTACTS(2, false),
      waits: WAITS,
    },
    "New message at 1:00 from Sales.",
    { next: "talk-0300-due-now" },
  ),
  talk(
    "talk-0300-due-now",
    "S3 at 3:00, seed 0 · due now, Billing's two-order receipt from 2:30",
    {
      header: header(6, "fx06c4", 0, "assign-billing at 2:00"),
      brief: BRIEF,
      due: { kind: "promise", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-now" },
      incoming: through(6),
      unread: 0,
      pin: null,
      awaiting: null,
      receipt: null,
      frontier: { confirmed: [{ ...ONSET, state: "cited" }, INTAKE, caseReceipt(CASE_RECEIPT_TICK["a-pool-early"])], leads: [PAIR_REPORT, DEPLOY_LEAD], unknowns: [REGIONAL, CAUSE, RESTORE_TIME] },
      options: withEvidence([
        { id: "case-receipt", label: "Billing case receipt · 2:30" },
        { id: "ticket-agreement", label: "Intake receipt · 2:00" },
      ]),
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY],
      openWork: CONTACTS(6, false),
      waits: WAITS,
    },
    "One contact due now · you can still send at 3:00.",
    { send: "talk-0400-awaiting" },
  ),
  talk(
    "talk-0300-late-billing",
    "S3 at 3:00, seed 1 · late billing, only the two reports so far",
    {
      header: header(6, "fx06d4", 1, "assign-billing at 2:00"),
      brief: BRIEF,
      due: { kind: "promise", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: FIRST_CONTACT_DUE, state: "due-now" },
      incoming: [...through(6), ...SEED1_NOISE].sort((a, b) => a.tick - b.tick),
      unread: 0,
      pin: null,
      awaiting: null,
      receipt: null,
      frontier: {
        confirmed: [{ ...ONSET, state: "cited" }, INTAKE],
        leads: [PAIR_REPORT, DEPLOY_LEAD],
        unknowns: [{ ...REGIONAL }, { id: "case-review", claim: "Whether the two reported accounts were charged twice", source: "Billing review pending", authority: "Billing owner", scope: "Two reported accounts", observedTick: null, receivedTick: null, freshness: "fresh", state: "available", owner: "Billing owner", nextCheck: "Billing receipt expected after the cutoff", contactTick: null }, CAUSE],
      },
      options: withEvidence([{ id: "ticket-agreement", label: "Intake receipt · 2:00" }]),
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY],
      openWork: CONTACTS(6, false),
      waits: WAITS,
    },
    "One contact due now · you can still send at 3:00.",
    {},
  ),
  talk(
    "talk-0400-awaiting",
    "S3 at 4:00 · awaiting engineering confirmation, no receipt in this seat",
    {
      header: header(8, "fx08c5", 0, "send-update at 3:00"),
      brief: BRIEF,
      due: { kind: "promise", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: 9, state: "due-later" },
      incoming: through(8),
      unread: 0,
      pin: null,
      awaiting: "East checkout · awaiting engineering confirmation",
      receipt: null,
      frontier: { confirmed: [{ ...ONSET, state: "cited" }, INTAKE, { ...caseReceipt(CASE_RECEIPT_TICK["a-pool-early"]), state: "cited" }], leads: [PAIR_REPORT, DEPLOY_LEAD], unknowns: [REGIONAL, CAUSE] },
      options: withEvidence([
        { id: "case-receipt", label: "Billing case receipt · 2:30" },
        { id: "ticket-agreement", label: "Intake receipt · 2:00" },
      ]),
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY, { id: "d2", recipients: ["Enterprise desk", "Public status page", "Sales", "Support", "VP"], sentTick: 6, deliveredTick: 6, summary: "Confirmed impact · Billing: one capture per reported order (two accounts) · regional settlement unknown · next update by 4:30" }],
      openWork: CONTACTS(8, true),
      waits: WAITS,
    },
    "Delivered at 3:00 to five audiences · next update due 4:30.",
    { "wait:1": "talk-0430-receipt" },
  ),
  talk(
    "talk-0430-receipt",
    "S3 at 4:30 · engineering receipt: restored at 4:00, received 4:30; region still open",
    {
      header: header(ENGINEERING_RECEIPT_TICK, "fx09c6", 0, "wait to 4:30"),
      brief: BRIEF,
      due: { kind: "promise", recipient: "Sales", scope: "East buyers", owner: "Incident lead", dueTick: 9, state: "due-now" },
      incoming: [...through(9), { id: "lead-window", tick: ENGINEERING_RECEIPT_TICK, speaker: "Checkout on-call", role: "sampled regional verification receipt", audience: "incident lead", kind: "receipt", text: "Regional customer and resource window verified." }],
      unread: 1,
      pin: null,
      awaiting: null,
      receipt: { statement: "East checkout restored at 4:00 · confirmation received 4:30", verifiedTick: 8, verifiedBy: "Engineering", receivedTick: ENGINEERING_RECEIPT_TICK, scope: "Regional customer and resource window · East buyers · windows ending 3:30 and 4:00" },
      frontier: { confirmed: [{ ...caseReceipt(CASE_RECEIPT_TICK["a-pool-early"]), state: "cited" }, { ...ONSET, state: "cited" }, INTAKE], leads: [PAIR_REPORT], unknowns: [REGIONAL] },
      options: withEvidence([
        { id: "lead-window", label: "Engineering verification receipt · 4:30" },
        { id: "case-receipt", label: "Billing case receipt · 2:30" },
        { id: "ticket-agreement", label: "Intake receipt · 2:00" },
      ]),
      draft: EMPTY_DRAFT,
      delivered: [SENT_DELIVERY, { id: "d2", recipients: ["Enterprise desk", "Public status page", "Sales", "Support", "VP"], sentTick: 6, deliveredTick: 6, summary: "Confirmed impact · Billing: one capture per reported order (two accounts) · regional settlement unknown · next update by 4:30" }],
      openWork: CONTACTS(9, true),
      waits: WAITS,
    },
    "Engineering receipt at 4:30 · restored at 4:00 · regional settlement still open.",
    { finish: "verify-calibrated-unknown" },
  ),
];
