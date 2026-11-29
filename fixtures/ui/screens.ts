/**
 * Visual fixtures for S1 Launcher, S4 Verification, S5 Postmortem, S6 Shared and S7 Maker.
 * Postmortem axes, measures and the A/B comparison were transcribed from engine replays of
 * checkout-meltdown@1 seed 0 (policyA = bypass + cap on Branch D, policyB = rollback on
 * Original); tests/unit/ui-fixtures.test.ts re-derives them. Launcher, Shared and Maker states
 * stand in for M5/M9 wiring and are layout fixtures only.
 */
import type { AxisView, BranchView, LauncherView, MakerView, PostmortemView, RunHeaderView, SharedView, TreeNodeView, VerificationView } from "@branchlab/core/ui";
import type { Fixture } from "./types.ts";

/** Engine grade measures through 4:00 (Grade.measures and axis scores). */
export const POLICY_GRADES = {
  policyA: { ttrTicks: 6, failedOrders: 0, featureOffers: 500, burnCents: 25000, service: 10000, collateral: 5000, blastPersons: 639 },
  policyB: { ttrTicks: 8, failedOrders: 21, featureOffers: 0, burnCents: 21000, service: 10000, collateral: 5800, blastPersons: 419 },
} as const;

const ORIGINAL: BranchView = { id: "b-0a4f71c2", name: "Original", title: null, parentId: null, parentName: null, from: null };
const BRANCH_B: BranchView = { id: "b-3c9e2d10", name: "Branch B", title: null, parentId: ORIGINAL.id, parentName: "Original", from: { kind: "predecision", tick: 3, decision: 4 } };
const BRANCH_C: BranchView = { id: "b-8f1a6b47", name: "Branch C", title: null, parentId: ORIGINAL.id, parentName: "Original", from: { kind: "predecision", tick: 3, decision: 4 } };
const BRANCH_D: BranchView = { id: "b-d27c5e93", name: "Branch D", title: null, parentId: ORIGINAL.id, parentName: "Original", from: { kind: "predecision", tick: 2, decision: 3 } };

function header(seatTitle: string, playing: BranchView, tick: number, head: string, lastAccepted: string | null, ended: boolean): RunHeaderView {
  return {
    incident: "East checkout",
    seatTitle,
    seed: 0,
    edition: "Edition 1",
    mode: null,
    playing,
    lastAccepted,
    clock: { tick, horizon: 40, mode: ended ? "ended" : "holding", busyUntil: null, busyLabel: null },
    save: { state: "saved-on-device", head, tick },
  };
}

const ENGINE = "Engine replay of checkout-meltdown@1, start a-pool-early (seed 0); values transcribed.";
const LAYOUT = "Layout fixture for a later-milestone state; no engine result is shown.";

/* ---------- S1 Launcher ---------- */

const SEATS: LauncherView["seats"] = [
  { seat: "ops", verb: "Restore checkout", title: "OpsArena", sentence: "You’re the on-call responder. Find what limits East checkout and show two clean windows.", href: "#/seat/opsarena" },
  { seat: "talk", verb: "Update customers", title: "TalkTrack", sentence: "You’re responsible for customer updates. Say what the evidence supports and keep each promise.", href: "#/seat/talktrack" },
];

const FILES: LauncherView["files"] = [
  { label: "Import a replay or scenario", detail: "File, paste or drop · checked before it joins this device", href: "#/import" },
  { label: "Scenario Maker", detail: "Your key, your fictional topic, checked on this device", href: "#/maker" },
];

const launcher = (id: string, title: string, view: LauncherView, announce = ""): Fixture => ({ id, title, source: LAYOUT, announce, next: {}, stress: false, screen: "launcher", view });

const LAUNCHER_BASE: LauncherView = {
  symptom: "Shoppers can’t finish checkout.",
  premise: "One incident. You take one seat. A simulated colleague takes the other.",
  seats: SEATS,
  resume: [],
  practice: [
    { label: "Today’s outage · OpsArena", detail: "Daily 2026-11-29 UTC · first attempt", href: "#/seat/opsarena" },
    { label: "New variation · TalkTrack", detail: "Seed 2 · fresh start at 0:00", href: "#/seat/talktrack" },
  ],
  cases: [],
  history: { state: "empty", rows: [] },
  save: null,
  offline: { state: "ready", edition: "Edition 1" },
  files: FILES,
};

/* ---------- S4 Verification ---------- */

const VERIFY_OPTIONS: VerificationView["options"] = {
  paths: [
    { id: "checkout", label: "East edge → checkout → orders pool" },
    { id: "payments", label: "Checkout → payments" },
  ],
  triggers: [
    { id: "release-trigger", label: "Canary rev-c81f2a on the submit route" },
    { id: "demand-trigger", label: "Promo demand on East" },
  ],
  mechanisms: [
    { id: "pool-hold", label: "Orders connections held for the whole request" },
    { id: "worker-run", label: "Checkout workers saturated on CPU" },
  ],
  nextChecks: [
    { id: "ask-engineering", label: "Request matched traces · +30s" },
    { id: "get-window", label: "Request fresh service verification · +30s" },
    { id: "inspect-pressure", label: "Worker and pool sample · +30s" },
  ],
};

const ONSET_EVIDENCE: VerificationView["evidence"][number] = { id: "onset-sample", text: "6 of 100 original orders failed in the preceding 30 s", source: "Pager · East checkout monitor", tick: 0, distinguishes: "customer harm on East, scoped to the 30 s before 14:00Z" };

const OPS_EVIDENCE: VerificationView["evidence"] = [
  ONSET_EVIDENCE,
  { id: "build-0", text: "13:59:49Z rollout canary=rev-c81f2a stable=rev-b79a11 route=submit cohort=promo", source: "Rollout receipt", tick: 3, distinguishes: "which revision took submit traffic at onset" },
  { id: "span-0", text: "13:59:51Z span=orders.conn lease_ms=4000 child=basket.rpc", source: "Matched trace", tick: 3, distinguishes: "a held pool connection rather than CPU work" },
  { id: "resource-mix", text: "Archived trace class · outer pool wait, not on-CPU", source: "inspect pressure", tick: 2, distinguishes: "pool hold from worker saturation" },
  { id: "pool-read", text: "Orders pool reserved 100.00%, compute 25.00%", source: "inspect pressure", tick: 2, distinguishes: "the limiting resource" },
];

const OPEN_OPS: VerificationView["openWork"] = [
  { id: "billing-audit", what: "Billing audit", owner: "Billing owner", check: "Next settlement sweep", contactTick: 18, acknowledged: false },
  { id: "public-contact", what: "Public contact", owner: null, check: null, contactTick: 12, acknowledged: false },
];

const VERIFY_HEADER = header("OpsArena", ORIGINAL, 8, "fx08b8", "wait to 4:00", true);

const verify = (id: string, title: string, view: VerificationView, announce: string, next: Readonly<Record<string, string>>, source = ENGINE): Fixture => ({ id, title, source, announce, next, stress: false, screen: "verify", view });

const OPS_NOTE: VerificationView["note"] = { path: "checkout", trigger: "release-trigger", mechanism: "pool-hold", certainty: "confirmed", cites: ["onset-sample", "build-0", "span-0"], nextCheck: "" };

/* ---------- S5 Postmortem ---------- */

function originalNodes(): TreeNodeView[] {
  const inputs = ["status checkout", "inspect pressure", "compare revision", "rollback checkout"];
  const out: TreeNodeView[] = [{ id: "n-start", branchId: ORIGINAL.id, kind: "start", tick: 0, decision: null, label: "Start", depth: 0, parentNodeId: null, lastInput: null }];
  for (let i = 0; i < 4; i += 1) {
    out.push({ id: `n-pd${String(i + 1)}`, branchId: ORIGINAL.id, kind: "predecision", tick: i, decision: i + 1, label: `Before decision ${String(i + 1)}`, depth: 0, parentNodeId: null, lastInput: i === 0 ? null : (inputs[i - 1] ?? null) });
    out.push({ id: `n-t${String(i + 1)}`, branchId: ORIGINAL.id, kind: "tick", tick: i + 1, decision: i + 1, label: "Tick", depth: 0, parentNodeId: null, lastInput: inputs[i] ?? null });
  }
  for (let t = 5; t <= 8; t += 1) out.push({ id: `n-t${String(t)}`, branchId: ORIGINAL.id, kind: "tick", tick: t, decision: 4, label: "Tick", depth: 0, parentNodeId: null, lastInput: "wait" });
  out.push({ id: "n-end", branchId: ORIGINAL.id, kind: "endpoint", tick: 8, decision: 7, label: "Endpoint", depth: 0, parentNodeId: null, lastInput: "finish" });
  return out;
}

/** Tree order: each child branch's nodes follow its fork node. */
function withChildren(base: readonly TreeNodeView[], children: Readonly<Record<string, readonly TreeNodeView[]>>): readonly TreeNodeView[] {
  return base.flatMap((n) => [n, ...(children[n.id] ?? [])]);
}

const childAt = (branch: BranchView, parent: string, id: string): TreeNodeView => ({ id, branchId: branch.id, kind: "predecision", tick: branch.from?.tick ?? 0, decision: branch.from?.decision ?? null, label: "Ready to play", depth: 1, parentNodeId: parent, lastInput: null });

const BRANCH_D_NODES: readonly TreeNodeView[] = [
  { id: "d-pd3", branchId: BRANCH_D.id, kind: "predecision", tick: 2, decision: 3, label: "Before decision 3", depth: 1, parentNodeId: "n-pd3", lastInput: "inspect pressure" },
  { id: "d-t3", branchId: BRANCH_D.id, kind: "tick", tick: 3, decision: 3, label: "Tick", depth: 1, parentNodeId: "n-pd3", lastInput: "bypass recommendations" },
  { id: "d-t4", branchId: BRANCH_D.id, kind: "tick", tick: 4, decision: 4, label: "Tick", depth: 1, parentNodeId: "n-pd3", lastInput: "compare revision" },
  { id: "d-end", branchId: BRANCH_D.id, kind: "endpoint", tick: 8, decision: 7, label: "Endpoint", depth: 1, parentNodeId: "n-pd3", lastInput: "finish" },
];

function axes(policy: "policyA" | "policyB"): readonly AxisView[] {
  const g = POLICY_GRADES[policy];
  const restored = policy === "policyA" ? 6 : 8;
  return [
    {
      id: "service",
      name: "Service Recovery",
      result: "met",
      scoreBp: g.service,
      basis: "3 of 3 criteria",
      reason: "Stability, quality and timeliness",
      criteria: [
        { criterion: "stability", numerator: 2, denominator: 2, actor: "resolver", tick: 8, reason: "every credited proof interval has visible evidence" },
        { criterion: "quality", numerator: 1, denominator: 1, actor: "resolver", tick: 8, reason: "current customer and resource interval pass with integrity" },
        { criterion: "timeliness", numerator: 8, denominator: 8, actor: "resolver", tick: 8, reason: `restored at tick ${String(restored)} against target 8` },
      ],
    },
    {
      id: "evidence",
      name: "Evidence & Diagnostic Discipline",
      result: "met",
      scoreBp: 10000,
      basis: "3 of 3 criteria",
      reason: "Scope, inference and efficiency",
      criteria: [
        { criterion: "scope", numerator: 1, denominator: 1, actor: "resolver", tick: 8, reason: "cited scoped impact proof" },
        { criterion: "inference", numerator: 10000, denominator: 10000, actor: "resolver", tick: 8, reason: "verified trigger and mechanism pair" },
        { criterion: "efficiency", numerator: 2, denominator: 2, actor: "resolver", tick: 8, reason: "0 wasted paid probe ticks" },
      ],
    },
    {
      id: "collateral",
      name: "Collateral Damage",
      result: "partly-met",
      scoreBp: g.collateral,
      basis: `$${(g.burnCents / 100).toFixed(2)} of $500.00 budget`,
      reason: "Realized cost against published budgets",
      criteria: [{ criterion: "burnCents", numerator: g.burnCents, denominator: 50000, actor: "resolver", tick: 8, reason: `${String(g.burnCents)} against budget 50000` }],
    },
    { id: "comms", name: "Communication & Promise Integrity", result: "not-assessed", scoreBp: null, basis: "No public contact in this seat", reason: "No applicable criterion for the responder seat", criteria: [] },
  ];
}

const pm = (id: string, title: string, view: PostmortemView, announce: string, next: Readonly<Record<string, string>>): Fixture => ({ id, title, source: ENGINE, announce, next, stress: false, screen: "postmortem", view });

const CARD_B: PostmortemView["card"] = {
  incident: "East checkout",
  caseId: "checkout-meltdown@1",
  seatTitle: "OpsArena",
  seed: 0,
  edition: "Edition 1",
  outcome: "Restored",
  time: "Time to restore 4:00",
  blast: "419 East buyers affected",
  cost: "21 distinct failed orders × $10 · $210.00 estimated contribution lost",
  openDuties: ["Billing audit · Billing owner · next settlement sweep · due 9:00", "Public contact · Unassigned · next contact 6:00", "Sales contact · Incident lead · next contact 6:00"],
  replayId: "rp-0a4f71c2",
  link: null,
};

const CARD_A: PostmortemView["card"] = {
  ...CARD_B,
  outcome: "Restored · recommendations still off",
  time: "Time to restore 3:00",
  blast: "639 East buyers affected",
  cost: "500 offers without recommendations × $0.50 · $250.00 estimated contribution lost",
  openDuties: ["Feature review · Service owner · reopen recommendations · due 20:00", "Billing audit · Billing owner · next settlement sweep · due 9:00", "Public contact · Unassigned · next contact 6:00"],
  replayId: "rp-d27c5e93",
};

const PM_BASE = (playing: BranchView, branches: readonly BranchView[], nodes: readonly TreeNodeView[], selected: string, tick: number, head: string, ended: boolean): Omit<PostmortemView, "compare" | "compareWith" | "outcome" | "physical" | "axes" | "card"> => ({
  header: header("OpsArena", playing, tick, head, ended ? "finish at 4:00" : null, ended),
  horizonTick: 8,
  branches,
  nodes,
  selectedNodeId: selected,
  otherSeat: "Take the TalkTrack seat on Seed 0 · fresh practice from 0:00",
});

const ORIGINAL_OUTCOME = {
  outcome: "East checkout restored in 4:00 · 21 orders failed",
  physical: "Service verified by two windows ending 3:30 and 4:00 · recommendations on · billing audit open",
  axes: axes("policyB"),
  card: CARD_B,
} as const;

/* ---------- S6 Shared ---------- */

const shared = (id: string, title: string, view: SharedView): Fixture => ({ id, title, source: LAYOUT, announce: "", next: {}, stress: false, screen: "shared", view });

const SHARED_KNOWN = ["Queue (capped FIFO) 74 orders · sampled 1:30", "Orders pool reserved 100.00% · sampled 1:00", "Revision comparison at 1:30 · canary rev-c81f2a, stable rev-b79a11"] as const;

/* ---------- S7 Maker ---------- */

const DESTINATION: MakerView["destination"] = {
  provider: "Google Gemini",
  origin: "https://generativelanguage.googleapis.com",
  model: "gemini-2.5-flash",
  models: ["gemini-2.5-flash", "gemini-2.5-pro"],
  allowance: "Uses your own Google AI Studio allowance",
};

const STEP_TITLES = ["Read scenario", "Reproduce the incident", "Prove two routes", "Repair and replay"] as const;

function steps(states: readonly ("pending" | "current" | "passed" | "failed")[], conditions: readonly (string | null)[]): MakerView["steps"] {
  return STEP_TITLES.map((title, i) => ({ n: i + 1, title, state: states[i] ?? "pending", condition: conditions[i] ?? null }));
}

const TOPIC = "A fictional ferry operator’s booking desk drops confirmations after a schema change.";

const maker = (id: string, title: string, view: MakerView, announce: string, next: Readonly<Record<string, string>>): Fixture => ({ id, title, source: LAYOUT, announce, next, stress: false, screen: "maker", view });

export const SCREEN_FIXTURES: readonly Fixture[] = [
  launcher("launcher-first-visit", "S1 first visit · symptom and two seat verbs", LAUNCHER_BASE),
  launcher("launcher-returning", "S1 returning · resume, new variation and Daily are separate", {
    ...LAUNCHER_BASE,
    resume: [
      { label: "Resume Original · 1:30", detail: "OpsArena · Seed 0 · Edition 1 · before decision 4", href: "#/seat/opsarena?fixture=ops-0130-compare" },
      { label: "New variation · OpsArena", detail: "Seed 2 · fresh start at 0:00", href: "#/seat/opsarena" },
    ],
    history: { state: "ready", rows: [] },
    save: { state: "saved-on-device", head: "fx03a3", tick: 3 },
  }),
  launcher(
    "launcher-session-only",
    "S1 after a first failed write · session only with full-tree export",
    {
      ...LAUNCHER_BASE,
      resume: [{ label: "Resume Original · 4:30", detail: "TalkTrack · Seed 0 · Edition 1 · in memory only", href: "#/seat/talktrack?fixture=talk-0430-receipt" }],
      history: { state: "ready", rows: [] },
      save: { state: "session-only", head: "fx09c6", tick: 9 },
    },
    "Saving stopped. Session only · export before closing.",
  ),

  verify("verify-draft", "S4 · incident note before submission", { header: VERIFY_HEADER, outcome: "East checkout restored at 4:00 · billing audit still open", physical: "Service verified by two windows ending 3:30 and 4:00", openWork: OPEN_OPS, options: VERIFY_OPTIONS, evidence: OPS_EVIDENCE, note: OPS_NOTE, verdict: null, getObservation: { id: "ask-engineering", text: "ask engineering", label: "Request matched traces", target: "East", costTicks: 1, kind: "probe", available: true, reason: null } }, "", { submit: "verify-supported", finish: "postmortem-original" }),
  verify("verify-supported", "S4 · supported mechanism, cause confirmed", { header: VERIFY_HEADER, outcome: "East checkout restored at 4:00 · billing audit still open", physical: "Service verified by two windows ending 3:30 and 4:00", openWork: OPEN_OPS, options: VERIFY_OPTIONS, evidence: OPS_EVIDENCE, note: OPS_NOTE, verdict: { state: "supported", statement: "matched release, held pool connection and scoped impact confirm the cause", missing: null }, getObservation: null }, "Diagnosis submitted at 4:00 · cause confirmed.", { finish: "postmortem-original" }),
  verify(
    "verify-calibrated-unknown",
    "S4 · TalkTrack calibrated unknown with a next check",
    {
      header: header("TalkTrack", { ...ORIGINAL, id: "b-71c2e0d4" }, 10, "fx10c7", "send-update at 4:30", true),
      outcome: "Customers updated at 0:00, 3:00 and 4:30 · regional settlement still open",
      physical: "Engineering verified East checkout at 4:00 (counterpart context, not graded here)",
      openWork: [{ id: "billing-audit", what: "Regional settlement review", owner: "Billing owner", check: "Next settlement sweep", contactTick: 18, acknowledged: true }],
      options: VERIFY_OPTIONS,
      evidence: [ONSET_EVIDENCE],
      note: { path: "checkout", trigger: "", mechanism: "", certainty: "unknown", cites: ["onset-sample"], nextCheck: "ask-engineering" },
      verdict: { state: "calibrated-unknown", statement: "an honest unknown with a useful next check earns full inference credit", missing: "matched traces from Engineering" },
      getObservation: { id: "ask-engineering", text: "ask engineering", label: "Request matched traces", target: "East", costTicks: 1, kind: "probe", available: true, reason: null },
    },
    "Diagnosis submitted · cause still unknown · next check named.",
    { finish: "postmortem-original" },
  ),
  verify(
    "verify-insufficient",
    "S4 · a deployment timestamp alone, mechanism unsupported",
    { header: VERIFY_HEADER, outcome: "East checkout restored at 4:00 · billing audit still open", physical: "Service verified by two windows ending 3:30 and 4:00", openWork: OPEN_OPS, options: VERIFY_OPTIONS, evidence: OPS_EVIDENCE, note: { path: "checkout", trigger: "release-trigger", mechanism: "", certainty: "confirmed", cites: ["build-0"], nextCheck: "" }, verdict: { state: "insufficient", statement: "a release timestamp by itself cannot confirm the cause", missing: "an observation of the mechanism, such as the matched span" }, getObservation: null },
    "Diagnosis submitted · mechanism not supported.",
    { finish: "postmortem-original" },
    LAYOUT,
  ),

  pm("postmortem-original", "S5 · Original only, selected before decision 4 at 1:30", { ...PM_BASE(ORIGINAL, [ORIGINAL], originalNodes(), "n-pd4", 8, "fx08b9", true), ...ORIGINAL_OUTCOME, compareWith: null, compare: null }, "", { "fork:n-pd4": "postmortem-one-fork" }),
  pm(
    "postmortem-one-fork",
    "S5 · Branch B from Original before decision 4 at 1:30",
    { ...PM_BASE(BRANCH_B, [ORIGINAL, BRANCH_B], withChildren(originalNodes(), { "n-pd4": [childAt(BRANCH_B, "n-pd4", "b-pd4")] }), "n-pd4", 3, "fx03e1", false), ...ORIGINAL_OUTCOME, compareWith: ORIGINAL.id, compare: null },
    "Branch B ready at 1:30 · before decision 4.",
    { "fork:n-pd4": "postmortem-two-forks" },
  ),
  pm(
    "postmortem-two-forks",
    "S5 · two siblings from the same 1:30 boundary",
    { ...PM_BASE(BRANCH_C, [ORIGINAL, BRANCH_B, BRANCH_C], withChildren(originalNodes(), { "n-pd4": [childAt(BRANCH_B, "n-pd4", "b-pd4"), childAt(BRANCH_C, "n-pd4", "c-pd4")] }), "c-pd4", 3, "fx03e2", false), ...ORIGINAL_OUTCOME, compareWith: ORIGINAL.id, compare: null },
    "Branch C ready at 1:30 · before decision 4.",
    {},
  ),
  pm(
    "postmortem-compare",
    "S5 · Branch D (bypass + cap) against Original (rollback) at 4:00",
    {
      ...PM_BASE(BRANCH_D, [ORIGINAL, BRANCH_B, BRANCH_C, BRANCH_D], withChildren(originalNodes(), { "n-pd3": BRANCH_D_NODES, "n-pd4": [childAt(BRANCH_B, "n-pd4", "b-pd4"), childAt(BRANCH_C, "n-pd4", "c-pd4")] }), "d-end", 8, "fx08d9", true),
      outcome: "East checkout restored in 3:00 · recommendations still off",
      physical: "Service verified by windows ending 2:30 through 4:00 · recommendations off with the service owner · billing audit open",
      axes: axes("policyA"),
      card: CARD_A,
      compareWith: ORIGINAL.id,
      compare: {
        a: "Branch D",
        b: "Original",
        horizonTick: 8,
        commonThrough: "Same decisions through 1:00",
        firstChange: "decision 3 at 1:00 · bypass recommendations on Branch D, compare revision on Original",
        firstSignal: "queue 2 orders on Branch D against 121 on Original at 2:00",
        rows: [
          { measure: "Checkout restored", unit: "elapsed incident time", a: "3:00", b: "4:00", delta: "+1:00 later" },
          { measure: "Distinct original orders buyers could not complete", unit: "orders", a: "0", b: "21", delta: "+21" },
          { measure: "Offers served without merchant recommendations", unit: "offers", a: "500", b: "0", delta: "\u2212500" },
          { measure: "Estimated contribution lost", unit: "USD, scenario prices", a: "$250.00", b: "$210.00", delta: "\u2212$40.00" },
          { measure: "Service Recovery", unit: "axis score", a: "100.00%", b: "100.00%", delta: "0.00 pp" },
          { measure: "Collateral Damage", unit: "axis score", a: "50.00%", b: "58.00%", delta: "+8.00 pp" },
        ],
        uncovered: null,
      },
    },
    "Comparison ready · Branch D against Original through 4:00.",
    {},
  ),

  shared("shared-verified", "S6 · verified copy at 390 px with Play a copy", {
    state: "verified",
    heading: "Original · before decision 4 at 1:30 · OpsArena",
    seatTitle: "OpsArena",
    seed: 0,
    edition: "Edition 1",
    provenance: "replay file from a colleague",
    known: SHARED_KNOWN,
    pending: [{ id: "public-contact", what: "Public contact", owner: null, check: null, contactTick: 6, acknowledged: false }],
    reason: null,
    chronology: [
      { tick: 0, label: "Decision 1 · status checkout" },
      { tick: 1, label: "Decision 2 · inspect pressure" },
      { tick: 2, label: "Decision 3 · compare revision" },
    ],
    sealed: true,
    expiresOn: null,
  }),
  shared("shared-expired", "S6 · hosted record expired, safe summary only", {
    state: "expired-summary",
    heading: "Original · before decision 4 at 1:30 · OpsArena",
    seatTitle: "OpsArena",
    seed: 0,
    edition: "Edition 1",
    provenance: "hosted link · summary capsule only",
    known: SHARED_KNOWN,
    pending: [{ id: "public-contact", what: "Public contact", owner: null, check: null, contactTick: 6, acknowledged: false }],
    reason: "the hosted replay expired 30 days after publication",
    chronology: [],
    sealed: false,
    expiresOn: null,
  }),
  shared("shared-retired", "S6 · retired runner, read-only postmortem and fresh start", {
    state: "retired",
    heading: "Original · endpoint at 4:00 · OpsArena",
    seatTitle: "OpsArena",
    seed: 0,
    edition: "Edition 1",
    provenance: "replay file · needs a retired edition",
    known: ["Restored at 4:00", "21 distinct failed orders", "Billing audit open with the Billing owner"],
    pending: [],
    reason: "this build no longer runs the edition the replay was recorded on",
    chronology: [],
    sealed: false,
    expiresOn: null,
  }),

  maker("maker-no-key", "S7 · destination shown before any key", { stage: "no-key", destination: DESTINATION, topic: "", keyHeld: false, steps: steps([], []), result: null, providerError: null }, "", {}),
  maker("maker-reviewed", "S7 · key held in memory, request reviewed", { stage: "reviewed", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps([], []), result: null, providerError: null }, "", { generate: "maker-generating" }),
  maker("maker-generating", "S7 · generating with the provider, Cancel available", { stage: "generating", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps([], []), result: null, providerError: null }, "Generating with Google Gemini.", { next: "maker-checking", cancel: "maker-reviewed" }),
  maker("maker-checking", "S7 · local check, step 2 running", { stage: "checking", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps(["passed", "current"], ["schema, references and authority pass", "running the no-action baseline to the horizon"]), result: null, providerError: null }, "Checking playability on this device · step 2.", { next: "maker-admitted" }),
  maker("maker-admitted", "S7 · four local rows passed, playable locally", { stage: "admitted", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps(["passed", "passed", "passed", "passed"], ["schema, references and authority pass", "incident reproduced with no action", "two different routes pass with timely evidence", "wrong turn repaired; replays match"]), result: { statement: "Playable locally · Seed 3 · revision 1", seed: 3, revision: "1" }, providerError: null }, "Playable locally · Seed 3 · revision 1.", {}),
  maker("maker-failed", "S7 · a specific failed condition", { stage: "failed", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps(["passed", "passed", "failed"], ["schema, references and authority pass", "incident reproduced with no action", "route B reads the billing receipt after its last reachable update"]), result: { statement: "Not playable · Seed 3 · route B fails", seed: 3, revision: "1" }, providerError: null }, "Check failed at step 3.", {}),
  maker("maker-inconclusive", "S7 · watchdog stop, playability could not be verified", { stage: "inconclusive", destination: DESTINATION, topic: TOPIC, keyHeld: true, steps: steps(["passed", "current"], ["schema, references and authority pass", "stopped by the five-second local watchdog"]), result: { statement: "Playability could not be verified", seed: null, revision: null }, providerError: null }, "Playability could not be verified.", {}),
];
