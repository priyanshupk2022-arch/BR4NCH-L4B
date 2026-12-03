/**
 * Seat view contract: the typed boundary between a seat-filtered projection and the screens
 * (04 §11 streams → 06b §4 components). M4 visual fixtures conform to these types; the wired
 * worker in M5–M8 emits the same shapes, so screens need no change when fixtures go away.
 *
 * Conventions: times are elapsed incident ticks of 30 s; money is integer cents; scores are
 * basis points; `null` means Unknown or absent and never renders as 0. Every record carries
 * its source, scope and time so a component never infers one. Nothing here is a simulation
 * input. Screens receive only what the seat may know at the selected boundary.
 */

export type Ticks = number;
export type SeatKey = "ops" | "talk";
export type Severity = "nominal" | "degraded" | "critical";

/* ---------- Run identity, branch and clock ---------- */

export type BoundaryKind = "start" | "tick" | "predecision" | "endpoint";

export interface BoundaryView {
  readonly kind: BoundaryKind;
  readonly tick: Ticks;
  /** Decision ordinal for a predecision boundary or the last accepted decision at a tick. */
  readonly decision: number | null;
}

export interface BranchView {
  /** Stable branch identity. */
  readonly id: string;
  /** Allocated display name in creation order: Original, Branch B, Branch C… */
  readonly name: string;
  /** Optional user rename; presentation only. */
  readonly title: string | null;
  readonly parentId: string | null;
  readonly parentName: string | null;
  /** Boundary this branch was forked from, null for a root. */
  readonly from: BoundaryView | null;
}

export type ClockMode = "holding" | "acquiring" | "compulsory-busy" | "explicit-wait" | "ended";

export interface ClockView {
  readonly tick: Ticks;
  readonly horizon: Ticks;
  readonly mode: ClockMode;
  /** End of the current paid or compulsory interval. */
  readonly busyUntil: Ticks | null;
  /** Named operation that owns the interval, e.g. "inspect pressure". */
  readonly busyLabel: string | null;
}

export type SaveState =
  | "accepted-in-memory"
  | "saving"
  | "saved-on-device"
  | "session-only"
  | "space-warning"
  | "last-intact";

export interface SaveView {
  readonly state: SaveState;
  /** Short head identity, e.g. "a41c09". */
  readonly head: string;
  readonly tick: Ticks;
}

export interface RunHeaderView {
  readonly incident: string;
  readonly seatTitle: string;
  readonly seed: number;
  readonly edition: string;
  /** Daily mode and UTC date, or null for a direct seat. */
  readonly mode: string | null;
  readonly playing: BranchView;
  readonly lastAccepted: string | null;
  readonly clock: ClockView;
  readonly save: SaveView;
}

/* ---------- Shared records ---------- */

export type SampleState = "fresh" | "stale" | "historical" | "no-sample";
export type ValueFormat = "count" | "bp" | "money-cents" | "ms";

export interface SamplePoint {
  readonly tick: Ticks;
  /** Observed value; null is a gap with "Unknown · no sample". */
  readonly value: number | null;
}

export interface MeasureView {
  readonly id: string;
  readonly label: string;
  readonly unit: string;
  readonly format: ValueFormat;
  /** Denominator text where the measure is a rate, e.g. "of 100 offered originals". */
  readonly denominator: string | null;
  readonly scope: string;
  readonly source: string;
  /** Window length text such as "30 s", or null for a point reading. */
  readonly window: string | null;
  readonly latest: { readonly tick: Ticks; readonly value: number | null; readonly state: SampleState };
  readonly severity: Severity | null;
  /** Ordered samples. Display thins to at most 240 points; the table keeps every row. */
  readonly points: readonly SamplePoint[];
  /** Explicit upper bound of the value axis; count charts include zero. */
  readonly domainMax: number;
  /** Paid refresh that would produce a current reading. */
  readonly refresh: { readonly command: string; readonly costTicks: Ticks } | null;
  /** Declared limit of the recovery test on this measure, drawn as an annotated rule. */
  readonly threshold?: { readonly value: number; readonly label: string };
}

export type MessageKind = "measured" | "report" | "receipt" | "briefing";

export interface MessageView {
  readonly id: string;
  readonly tick: Ticks;
  readonly speaker: string;
  /** Role or instrument that owns the line, e.g. "Support" or "pager". */
  readonly role: string;
  readonly audience: string | null;
  readonly kind: MessageKind;
  readonly text: string;
}

export interface DutyView {
  readonly id: string;
  readonly what: string;
  /** Acknowledged owner, or null for Unassigned. */
  readonly owner: string | null;
  readonly check: string | null;
  /** Next contact time, or null for Unscheduled. */
  readonly contactTick: Ticks | null;
  readonly acknowledged: boolean;
}

export interface OptionView {
  readonly id: string;
  readonly label: string;
}

/* ---------- S2 OpsArena ---------- */

export interface AlertCellView {
  readonly heading: string;
  readonly statement: string;
  readonly scope: string;
  readonly severity: Severity;
  readonly source: "measured" | "briefing";
}

export interface CommandView {
  readonly id: string;
  /** Literal command text, e.g. "status checkout". */
  readonly text: string;
  /** Scenario label for what the command reads or changes. */
  readonly label: string;
  readonly target: string;
  readonly costTicks: Ticks;
  readonly kind: "probe" | "change";
  readonly available: boolean;
  /** Nearby reason when unavailable. */
  readonly reason: string | null;
}

export interface ReceiptRowView {
  readonly label: string;
  readonly value: number | null;
  readonly format: ValueFormat;
  readonly unit: string;
}

export interface ReceiptView {
  readonly id: string;
  readonly requestId: string;
  readonly command: string;
  readonly target: string;
  readonly issuedTick: Ticks;
  readonly sampleFrom: Ticks;
  readonly sampleTo: Ticks;
  readonly source: string;
  readonly rows: readonly ReceiptRowView[];
  /** Dated literal lines for log receipts, kept whole. */
  readonly lines: readonly string[];
}

export interface TopologyNodeView {
  readonly id: string;
  readonly label: string;
  readonly lane: number;
  readonly state: Severity | "unknown";
  readonly reading: string | null;
  readonly sampleTick: Ticks | null;
  /** Whether the reading is a dated sample or a seat-visible setting (no sample time). */
  readonly basis?: "sample" | "setting";
}

export interface TopologyEdgeView {
  readonly from: string;
  readonly to: string;
  readonly relation: string;
  readonly kind: "flow" | "optional";
  readonly pressure: boolean;
}

export interface MitigationView {
  readonly id: string;
  readonly group: string;
  readonly command: string;
  readonly label: string;
  readonly target: string;
  readonly costTicks: Ticks;
  readonly effectiveDelay: Ticks;
  readonly affected: string;
  readonly authority: string;
  readonly existingWork: string | null;
  readonly sideEffect: string | null;
  readonly available: boolean;
  /** `request` relays a reading to the other seat and confirms with Send; otherwise Apply. */
  readonly verb?: "change" | "request";
  /** Missing prerequisite and the check that supplies it. */
  readonly missing: { readonly reason: string; readonly check: string } | null;
}

export interface WindowView {
  readonly endTick: Ticks;
  readonly pass: boolean;
  readonly reason: string;
}

export interface ChangeView {
  readonly command: string;
  readonly label: string;
  readonly target: string;
  readonly acceptedTick: Ticks;
  readonly earliestEffect: Ticks;
  /** Null while pending. */
  readonly effectiveTick: Ticks | null;
  readonly revision: string;
  readonly outstanding: { readonly orders: number; readonly sampleTick: Ticks } | null;
  readonly windows: readonly WindowView[];
  readonly required: number;
}

export interface OpsVerdictView {
  readonly state: "restored" | "unresolved";
  readonly statement: string;
  readonly ttrTicks: Ticks | null;
  readonly open: readonly DutyView[];
}

export interface OpsView {
  readonly header: RunHeaderView;
  readonly hook: string;
  readonly alert: { readonly harm: AlertCellView; readonly endpoint: AlertCellView; readonly sample: string };
  readonly lead: MessageView;
  readonly target: { readonly name: string; readonly id: string };
  /** Toolbar chips: three at entry, at most four contextual choices later. */
  readonly chips: readonly CommandView[];
  /** Full searchable catalogue behind the terminal. */
  readonly commands: readonly CommandView[];
  readonly aliases: readonly { readonly text: string; readonly command: string }[];
  readonly receipts: readonly ReceiptView[];
  readonly measures: readonly MeasureView[];
  readonly nodes: readonly TopologyNodeView[];
  readonly edges: readonly TopologyEdgeView[];
  readonly mitigations: readonly MitigationView[];
  readonly change: ChangeView | null;
  readonly room: readonly MessageView[];
  readonly verdict: OpsVerdictView | null;
  readonly waits: readonly { readonly ticks: Ticks; readonly label: string }[];
  /** Delivered records this seat has not read yet; reading one costs 0s. */
  readonly unread?: readonly { readonly id: string; readonly label: string; readonly ref: readonly [number, number, number, number] }[];
}

/* ---------- S3 TalkTrack ---------- */

export type Certainty = "confirmed" | "reported" | "suspected" | "unknown";
export type FrontierState = "available" | "read" | "pinned" | "cited";

export interface FrontierRowView {
  readonly id: string;
  readonly claim: string;
  readonly source: string;
  readonly authority: string;
  readonly scope: string;
  readonly observedTick: Ticks | null;
  readonly receivedTick: Ticks | null;
  readonly freshness: "fresh" | "stale" | "historical";
  readonly state: FrontierState;
  readonly owner: string | null;
  readonly nextCheck: string | null;
  readonly contactTick: Ticks | null;
}

export interface DueView {
  readonly kind: "contact-cycle" | "promise";
  readonly recipient: string;
  readonly scope: string;
  readonly owner: string;
  readonly dueTick: Ticks;
  readonly state: "due-later" | "due-now" | "overdue" | "kept" | "broken";
}

export interface ClauseDraft {
  readonly claim: string;
  readonly certainty: Certainty;
  readonly evidence: string | null;
  /** Every cited read reference (live studio); when present it supersedes `evidence`. */
  readonly cites?: readonly string[];
}

export interface CommitmentDraft {
  readonly kind: "contact" | "outcome";
  readonly recipient: string;
  readonly dueTick: Ticks;
  /** Live studio: population the commitment covers and, for an outcome, the claim it binds. */
  readonly scope?: string;
  readonly claim?: string | null;
}

export type FramingChoice = "neutral" | "blameless" | "blame";

export interface DraftView {
  readonly recipients: readonly string[];
  readonly scope: string;
  readonly clauses: readonly ClauseDraft[];
  readonly workaround: string;
  readonly commitments: readonly CommitmentDraft[];
  readonly owner: string;
  readonly nextAction: string;
  /** Live studio accountability fields (04 §5 dispatch): framing, linked promises, correction, delegation. */
  readonly framing?: FramingChoice;
  readonly replyTo?: readonly string[];
  readonly correction?: string | null;
  /** Assign action whose assignee delivers this draft as an approved brief, or null to send directly. */
  readonly delegate?: string | null;
}

export interface DeliveryView {
  readonly id: string;
  readonly recipients: readonly string[];
  readonly sentTick: Ticks;
  readonly deliveredTick: Ticks;
  readonly summary: string;
  /** Live studio: actual speaker, the final structured lines and recipients still to receive it. */
  readonly speaker?: string;
  readonly lines?: readonly string[];
  readonly pending?: readonly string[];
  readonly correction?: string | null;
}

export interface PairedReceiptView {
  readonly statement: string;
  readonly verifiedTick: Ticks;
  readonly verifiedBy: string;
  readonly receivedTick: Ticks;
  readonly scope: string;
}

export interface TalkView {
  readonly header: RunHeaderView;
  readonly brief: readonly string[];
  readonly due: DueView;
  readonly incoming: readonly MessageView[];
  readonly unread: number;
  readonly pin: { readonly evidenceId: string; readonly label: string } | null;
  readonly awaiting: string | null;
  readonly receipt: PairedReceiptView | null;
  readonly frontier: {
    readonly confirmed: readonly FrontierRowView[];
    readonly leads: readonly FrontierRowView[];
    readonly unknowns: readonly FrontierRowView[];
  };
  readonly options: {
    readonly recipients: readonly OptionView[];
    readonly scopes: readonly OptionView[];
    readonly claims: readonly OptionView[];
    readonly evidence: readonly OptionView[];
    readonly owners: readonly OptionView[];
    readonly nextActions: readonly OptionView[];
    readonly workarounds: readonly OptionView[];
    readonly dueTicks: readonly Ticks[];
  };
  /** Restored structured draft; empty at entry. */
  readonly draft: DraftView;
  readonly delivered: readonly DeliveryView[];
  readonly openWork: readonly DutyView[];
  readonly waits: readonly { readonly ticks: Ticks; readonly label: string }[];
  /** Present only on the wired studio: catalogue metadata and records behind the M4 fields. */
  readonly live?: TalkLiveView;
}

/** A composer topic: one authored claim, or an open question at a dimension and scope. */
export interface ClaimTopicView {
  readonly id: string;
  readonly label: string;
  readonly dimension: string;
  readonly scope: string;
  readonly scopeLabel: string;
  /** Authored claim ID, or null for an open question (sent as Unknown). */
  readonly claim: string | null;
}

/** A read reference the lead may cite: the event key it was delivered under and its dates. */
export interface CitableView {
  readonly id: string;
  readonly key: readonly [number, number, number, number];
  readonly label: string;
  readonly source: string;
  readonly quality: "verified" | "report";
  readonly observedTick: Ticks;
  readonly receivedTick: Ticks;
  readonly fresh: boolean;
  /** The composer topic this record itself states (its fact and observed value), for a pin. */
  readonly topic: string | null;
}

export type PromiseState = "pending" | "kept" | "missed" | "renegotiated";

export interface PromiseRowView {
  readonly id: string;
  readonly kind: "contact" | "outcome" | "assignment";
  readonly recipient: string;
  readonly recipientId: string;
  readonly scope: string;
  readonly owner: string;
  readonly dueTick: Ticks;
  readonly state: PromiseState;
  readonly closedTick: Ticks | null;
  readonly sentTick: Ticks;
  /** Whether a later dispatch can still link to it (pending, recipient reachable, due not passed). */
  readonly linkable: boolean;
}

export interface ReactionView {
  readonly id: string;
  readonly tick: Ticks;
  readonly what: string;
  readonly change: string;
  readonly cause: string;
}

export interface PeopleRowView {
  readonly id: string;
  readonly label: string;
  readonly kind: string;
  readonly trustBp: number;
  readonly confidenceBp: number;
  readonly pressureBp: number;
  readonly moraleBp: number;
  readonly tickets: number;
  readonly reactions: readonly ReactionView[];
}

/** An owner request the lead may issue for an open duty (assign action), with its availability. */
export interface AssignableView {
  readonly id: string;
  readonly duty: string;
  readonly dutyLabel: string;
  readonly to: string;
  readonly toLabel: string;
  /** Liaison: the assignee can deliver a brief to these audiences; otherwise an owner request. */
  readonly liaison: boolean;
  readonly audiences: readonly string[];
  readonly available: boolean;
  readonly reason: string | null;
  /** Current assignment state for the duty. */
  readonly state: "unassigned" | "pending" | "acknowledged";
}

export interface TalkLiveView {
  readonly topics: readonly ClaimTopicView[];
  readonly citable: readonly CitableView[];
  readonly promises: readonly PromiseRowView[];
  readonly people: readonly PeopleRowView[];
  readonly assignable: readonly AssignableView[];
  /** Paid requests the lead can make (inspect or request), with cost and availability. */
  readonly requests: readonly CommandView[];
  /** The request that returns a current service certificate, offered beside "awaiting". */
  readonly awaitingRequest: CommandView | null;
  readonly unread: readonly { readonly id: string; readonly label: string; readonly ref: readonly [number, number, number, number] }[];
  /** Finished seat statement, or null while playing. */
  readonly verdict: string | null;
  readonly ended: boolean;
  /** Commitment wording: the outcome alternative and who controls it, from the catalogue. */
  readonly outcomeText: string;
  readonly outcomeControl: string;
  readonly contactControl: string;
}

/* ---------- S4 Verification ---------- */

export interface EvidenceRefView {
  readonly id: string;
  readonly text: string;
  readonly source: string;
  readonly tick: Ticks;
  readonly distinguishes: string;
}

export interface NoteDraft {
  readonly path: string;
  readonly trigger: string;
  readonly mechanism: string;
  readonly certainty: "confirmed" | "suspected" | "unknown";
  readonly cites: readonly string[];
  readonly nextCheck: string;
}

export interface VerificationView {
  readonly header: RunHeaderView;
  readonly outcome: string;
  readonly physical: string;
  readonly openWork: readonly DutyView[];
  readonly options: {
    readonly paths: readonly OptionView[];
    readonly triggers: readonly OptionView[];
    readonly mechanisms: readonly OptionView[];
    readonly nextChecks: readonly OptionView[];
  };
  readonly evidence: readonly EvidenceRefView[];
  readonly note: NoteDraft;
  readonly verdict: {
    readonly state: "supported" | "partial" | "calibrated-unknown" | "insufficient";
    readonly statement: string;
    readonly missing: string | null;
  } | null;
  readonly getObservation: CommandView | null;
  /** Wired seats: event keys behind evidence IDs, finish choices and whether time has ended. */
  readonly live?: {
    readonly refs: readonly { readonly id: string; readonly key: readonly [number, number, number, number] }[];
    readonly finishes: readonly OptionView[];
    readonly ended: boolean;
    readonly submitted: number;
  };
}

/* ---------- S5 Postmortem ---------- */

export type AxisResult = "met" | "partly-met" | "unmet" | "not-assessed";

export interface CriterionView {
  readonly criterion: string;
  readonly numerator: number;
  readonly denominator: number;
  /** Scored actor and the boundary the mark was assessed at. */
  readonly actor: string;
  readonly tick: Ticks;
  readonly reason: string;
}

export interface AxisView {
  readonly id: "service" | "evidence" | "collateral" | "comms";
  readonly name: string;
  readonly result: AxisResult;
  readonly scoreBp: number | null;
  /** Earned against possible in the axis's own unit, e.g. "3 of 3 criteria" or "$210.00 of $500.00 budget". */
  readonly basis: string;
  readonly reason: string;
  readonly criteria: readonly CriterionView[];
}

export interface TreeNodeView {
  readonly id: string;
  readonly branchId: string;
  readonly kind: BoundaryKind;
  readonly tick: Ticks;
  readonly decision: number | null;
  readonly label: string;
  /** Lineage depth; drawing caps indentation at four steps and states the true depth in text. */
  readonly depth: number;
  readonly parentNodeId: string | null;
  readonly lastInput: string | null;
  /** Wired runs: drawing lane, and the input in progress at a mid-wait or paid-busy tick. */
  readonly lane?: number;
  readonly inside?: string | null;
}

export interface DiffRowView {
  readonly measure: string;
  readonly unit: string;
  readonly a: string;
  readonly b: string;
  readonly delta: string;
}

export interface CompareView {
  readonly a: string;
  readonly b: string;
  readonly horizonTick: Ticks;
  readonly commonThrough: string;
  readonly firstChange: string;
  readonly firstSignal: string;
  readonly rows: readonly DiffRowView[];
  readonly uncovered: string | null;
  /** Wired runs: unrelated roots or starts give independent summaries and no attributed delta. */
  readonly detached?: boolean;
  readonly ends?: string;
}

export interface CardView {
  readonly incident: string;
  readonly caseId: string;
  readonly seatTitle: string;
  readonly seed: number;
  readonly edition: string;
  readonly outcome: string;
  readonly time: string;
  readonly blast: string;
  readonly cost: string;
  readonly openDuties: readonly string[];
  readonly replayId: string;
  readonly link: string | null;
}

/** A seat-visible record a criterion rests on, with its own time (M8 wired debrief). */
export interface FactView {
  readonly label: string;
  readonly tick: Ticks;
  readonly received: Ticks | null;
  readonly detail: string | null;
}

/** The decision behind a mark and the tree node just before it, when on the inspected path. */
export interface DecisionLinkView {
  readonly label: string;
  readonly tick: Ticks;
  readonly nodeId: string | null;
}

export interface PracticeView {
  /** Single-run measure, e.g. "Time to restore 3:00" or "Not restored". */
  readonly single: string;
  /** Population mean, e.g. "Mean time to restore 3:00 · 2 restored · 1 unresolved". */
  readonly mean: string;
  readonly population: string;
  readonly runs: readonly { readonly label: string; readonly value: string }[];
  readonly responder: string;
  readonly investigator: string;
  readonly otherSeat: { readonly href: string; readonly label: string } | null;
}

export interface PostmortemLive {
  readonly runId: string;
  /** Head digest of the playing branch, for fork and export requests. */
  readonly playingHead: string;
  /** Tree records in chronological order (node IDs), the order of the list view. */
  readonly chronological: readonly string[];
  readonly lanes: number;
  readonly criteria: Readonly<Record<string, readonly { readonly criterion: string; readonly facts: readonly FactView[]; readonly decisions: readonly DecisionLinkView[] }[]>>;
  readonly openWork: readonly DutyView[];
  readonly diagnosis: { readonly statement: string; readonly missing: string | null } | null;
  readonly chronology: readonly { readonly tick: Ticks; readonly label: string }[];
  readonly practice: PracticeView;
  /** Selected record's identity text, e.g. "Branch B · Tick · inside wait 1 of 4 · 1:30". */
  readonly inspecting: string;
  readonly assessed: string;
  readonly link: { readonly state: "none" | "ready" | "too-large"; readonly href: string | null; readonly detail: string | null };
}

export interface PostmortemView {
  readonly header: RunHeaderView;
  readonly outcome: string;
  readonly physical: string;
  readonly horizonTick: Ticks;
  readonly axes: readonly AxisView[];
  readonly branches: readonly BranchView[];
  readonly nodes: readonly TreeNodeView[];
  readonly selectedNodeId: string;
  readonly compareWith: string | null;
  readonly compare: CompareView | null;
  readonly card: CardView;
  readonly otherSeat: string;
  /** Wired runs only: engine-backed details, practice, exports and the live list order. */
  readonly live?: PostmortemLive;
}

/* ---------- S6 Shared and retired ---------- */

export interface SharedView {
  /** loading: hosted record being read; service-unavailable: the summary only, with import and a manual retry. */
  readonly state: "verified" | "expired-summary" | "retired" | "loading" | "service-unavailable";
  readonly heading: string;
  readonly seatTitle: string;
  readonly seed: number;
  readonly edition: string;
  readonly provenance: string;
  readonly known: readonly string[];
  readonly pending: readonly DutyView[];
  readonly reason: string | null;
  readonly chronology: readonly { readonly tick: Ticks; readonly label: string }[];
  readonly sealed: boolean;
  readonly expiresOn: string | null;
  /** Wired moments: a return offers "Attach the returned fork" instead of "Play a copy". */
  readonly kind?: "original" | "return";
}

/* ---------- S7 Maker ---------- */

export type MakerStage =
  | "no-key"
  | "reviewed"
  | "generating"
  | "checking"
  | "admitted"
  | "failed"
  | "inconclusive"
  | "provider-error";

export interface MakerStepView {
  readonly n: number;
  readonly title: string;
  readonly state: "pending" | "current" | "passed" | "failed";
  readonly condition: string | null;
}

export interface MakerView {
  readonly stage: MakerStage;
  readonly destination: {
    readonly provider: string;
    readonly origin: string;
    readonly model: string;
    readonly models: readonly string[];
    readonly allowance: string;
  };
  readonly topic: string;
  readonly keyHeld: boolean;
  readonly steps: readonly MakerStepView[];
  readonly result: { readonly statement: string; readonly seed: number | null; readonly revision: string | null } | null;
  readonly providerError: string | null;
}

/* ---------- S1 Launcher ---------- */

export interface EntryLinkView {
  readonly label: string;
  readonly detail: string;
  readonly href: string;
}

export interface LauncherView {
  readonly symptom: string;
  readonly premise: string;
  readonly seats: readonly {
    readonly seat: SeatKey;
    readonly verb: string;
    readonly title: string;
    readonly sentence: string;
    readonly href: string;
  }[];
  readonly resume: readonly EntryLinkView[];
  readonly practice: readonly EntryLinkView[];
  readonly cases: readonly EntryLinkView[];
  readonly history: { readonly state: "loading" | "empty" | "ready"; readonly rows: readonly EntryLinkView[] };
  readonly save: SaveView | null;
  /**
   * Offline edition status. `available`: the site can prepare a cached copy; `portable`: this is
   * the downloaded single file; `unsupported`: no service worker here; `failed`: the last
   * preparation did not verify, the previous ready edition (if any) stays active.
   */
  readonly offline: {
    readonly state: "ready" | "preparing" | "available" | "failed" | "portable" | "unsupported";
    readonly edition: string;
    readonly detail?: string;
  };
  readonly files: readonly EntryLinkView[];
}
