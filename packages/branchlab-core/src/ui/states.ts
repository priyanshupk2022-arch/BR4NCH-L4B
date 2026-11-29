/**
 * Projection-to-presentation registry (06b §2). Sixteen state roles carry colour, one mark
 * shape per role and a short word, so no state relies on colour alone. Each of the 172
 * aliases is a CSS custom property `--<family>-<key>` bound to `var(--state-<role>)`, or to
 * `var(--ink)` for role `ink`. `tokens.css` declares the same list; `tests/unit/tokens.test.ts`
 * fails when the two disagree. Aliases are view keys only and never become simulation inputs.
 */

export const STATE_ROLES = [
  "nominal",
  "degraded",
  "critical",
  "confirmed-evidence",
  "unverified-lead",
  "open-unknown",
  "paused-reading",
  "time-committed",
  "armed-step-2",
  "in-memory-unsaved",
  "saved-local",
  "lag-pending",
  "promise-active",
  "promise-missed",
  "fork-active",
  "retired-readonly",
] as const;

export type StateRole = (typeof STATE_ROLES)[number];
export type AliasRole = StateRole | "ink";

export type Family = "shell" | "time" | "evidence" | "people" | "grade" | "branch" | "save" | "practice" | "maker";

/** Mark shapes drawn by `Mark` in primitives.tsx. One base shape per role plus a few nouns. */
export type MarkKind =
  | StateRole
  | "ink-dot"
  | "chevron-down"
  | "chevron-right"
  | "cross"
  | "dash"
  | "tick"
  | "half"
  | "speech"
  | "instrument"
  | "plug"
  | "key";

/** Base mark per role (06b §2 contrast ledger, "Mark, line or pattern at 16–20px"). */
export const ROLE_MARK: Readonly<Record<AliasRole, MarkKind>> = {
  nominal: "nominal",
  degraded: "degraded",
  critical: "critical",
  "confirmed-evidence": "confirmed-evidence",
  "unverified-lead": "unverified-lead",
  "open-unknown": "open-unknown",
  "paused-reading": "paused-reading",
  "time-committed": "time-committed",
  "armed-step-2": "armed-step-2",
  "in-memory-unsaved": "in-memory-unsaved",
  "saved-local": "saved-local",
  "lag-pending": "lag-pending",
  "promise-active": "promise-active",
  "promise-missed": "promise-missed",
  "fork-active": "fork-active",
  "retired-readonly": "retired-readonly",
  ink: "ink-dot",
};

/** Visible word for a bare role, used when a record has no more specific label. */
export const ROLE_WORD: Readonly<Record<StateRole, string>> = {
  nominal: "Nominal",
  degraded: "Degraded",
  critical: "Critical",
  "confirmed-evidence": "Confirmed",
  "unverified-lead": "Reported",
  "open-unknown": "Unknown",
  "paused-reading": "Holding",
  "time-committed": "Committed",
  "armed-step-2": "Review",
  "in-memory-unsaved": "In memory",
  "saved-local": "Saved on device",
  "lag-pending": "Pending",
  "promise-active": "Due",
  "promise-missed": "Missed",
  "fork-active": "Playing",
  "retired-readonly": "Read-only",
};

export interface RegistryEntry {
  readonly family: Family;
  readonly key: string;
  readonly role: AliasRole;
  readonly mark: MarkKind;
  /** Mark and label from the 06b §2 table. */
  readonly label: string;
}

type Row = readonly [string, AliasRole, string] | readonly [string, AliasRole, string, MarkKind];

const TABLE: Readonly<Record<Family, readonly Row[]>> = {
  shell: [
    ["first-visit", "ink", "Opening symptom and two seat verbs"],
    ["returning", "ink", "Resume [seat, branch, time] on its own row"],
    ["active", "ink", "Current task heading and available input"],
    ["loading", "lag-pending", "Empty stage square and “Reading [named source]”"],
    ["empty", "open-unknown", "Open slot and “No [items] here” with legal entry action"],
    ["degraded", "degraded", "Triangle and a named impaired capability"],
    ["offline", "degraded", "Disconnected plug and “Offline · [local option]”", "plug"],
    ["error", "critical", "Exclamation and field or operation with correction"],
    ["focused", "ink", "Outer 3px focus ring and programmatic focus"],
    ["selected", "fork-active", "Leading tick and selected state on option", "tick"],
    ["expanded", "ink", "Down chevron and expanded disclosure", "chevron-down"],
    ["collapsed", "ink", "Right chevron and collapsed disclosure", "chevron-right"],
    ["available", "ink", "Action verb and normal control edge"],
    ["disabled-with-reason", "open-unknown", "Bar across mark and adjacent reason or prerequisite", "dash"],
    ["editing", "ink", "Caret and “Draft” on the field group"],
    ["preview", "armed-step-2", "Bracket and “Review [action]”"],
    ["committing", "time-committed", "Arrow and “Issuing [action]” with request identity"],
    ["accepted", "confirmed-evidence", "Receipt tick and “Accepted at [time]”"],
    ["rejected", "critical", "Stop bar, reason and last accepted time"],
    ["duplicate-receipt", "confirmed-evidence", "Return arrow and existing receipt reference"],
    ["stale-head", "degraded", "Split arrow and current head with Reload or Fork"],
    ["cancelled", "ink", "Closed bracket and “Cancelled” on the named operation"],
  ],
  time: [
    ["holding-for-input", "paused-reading", "Double bar and “Holds while you read”"],
    ["explicit-wait", "time-committed", "Open-ended arrow, elapsed cost and Stop at completed tick"],
    ["acquiring", "time-committed", "Arrow between two ticks, named probe and acquisition window"],
    ["compulsory-busy", "lag-pending", "Closed interval, remaining paid time and Resume acquisition"],
    ["measured-alert", "ink", "Instrument mark, instrument source and actual sample", "instrument"],
    ["reported-alert", "unverified-lead", "Open speech mark, attributed speaker and receipt time", "speech"],
    ["possible-side-effect", "unverified-lead", "Hollow diamond and “May affect [population or feature]”"],
    ["active-lag", "lag-pending", "Dashed segment and dated accepted/effective bounds"],
    ["pending", "lag-pending", "Hourglass and “Pending [named target or receipt]”"],
    ["effective", "confirmed-evidence", "Solid endpoint and “Effective at [time]”"],
    ["draining", "degraded", "Tapered row marker and outstanding orders plus sample time"],
    ["cooldown-until", "lag-pending", "End cap and “Available at [engine-supplied time]”"],
    ["qualifying-window", "confirmed-evidence", "Bracketed sample and “1 of 2 qualifying windows”"],
    ["verified-recovery", "nominal", "Double check, service scope and verified time"],
    ["lost-current-proof", "degraded", "Broken bracket and “Fresh windows needed”"],
    ["feature-off", "degraded", "Open switch and “[Feature] off” with owner/check"],
    ["contained", "degraded", "Bounded interval and current impairment"],
    ["handoff", "promise-active", "Handoff arrow, owner, check and contact"],
    ["unresolved", "open-unknown", "Open end and actual remaining condition"],
    ["ended", "ink", "Stop tick and final assessed time"],
  ],
  evidence: [
    ["no-sample", "open-unknown", "Gap in path and “Unknown · no sample”"],
    ["unknown", "open-unknown", "“Unknown” with missing scope or reading and eligible next check"],
    ["observed-zero", "confirmed-evidence", "Plotted zero and dated literal 0 with unit"],
    ["fresh", "confirmed-evidence", "Solid point, “Sampled [time]” and current scope"],
    ["stale", "degraded", "Hollow older point and “Stale · sampled [time]”"],
    ["historical", "ink", "Past tick and “Historical · [source time]”"],
    ["confirmed-evidence", "confirmed-evidence", "Checked square, “Confirmed”, authority and scope"],
    ["unverified-lead", "unverified-lead", "Dashed diamond, “Reported” or “Suspected” and source"],
    ["open-unknown", "open-unknown", "Open ring and unresolved question"],
    ["offered", "unverified-lead", "Unopened envelope and “Available to request · [cost]”"],
    ["delivered", "confirmed-evidence", "Inbound arrow and recipient/time received"],
    ["available", "ink", "Readable record link and delivery time"],
    ["read", "ink", "Open page and “Read” at the lawful boundary"],
    ["pinned-in-draft", "ink", "Pin and “Pinned to draft”"],
    ["cited-at-decision", "confirmed-evidence", "Reference bracket and cited decision/observation IDs"],
    ["unsupported-at-issue", "degraded", "Broken citation and “Unsupported when sent”"],
    ["actor-authorized", "confirmed-evidence", "Signed line and named authority"],
    ["missing-authority", "open-unknown", "Unsigned line, missing authority and request action"],
    ["scope-limited", "ink", "Bounded bracket and exact covered population"],
    ["peer-report", "unverified-lead", "Speech mark, speaker, audience and date", "speech"],
    ["measured-source", "confirmed-evidence", "Gauge tick, instrument, unit and sample date", "instrument"],
    ["counterpart-context", "ink", "Byline and “Simulated [role]” on the observation"],
  ],
  people: [
    ["private-draft", "paused-reading", "Unsent sheet and “Private draft”"],
    ["sent", "time-committed", "Outbound arrow and send time"],
    ["delivered-to-recipient", "confirmed-evidence", "Inbound arrow and actual audience/time"],
    ["delegated", "promise-active", "Bent handoff arrow, named liaison and origin"],
    ["pending-acknowledgement", "lag-pending", "Open signature line and “Awaiting [person]”"],
    ["acknowledged-owner", "confirmed-evidence", "Signed line with owner and acknowledgement time"],
    ["due-later", "promise-active", "Pennant, due time and incident time remaining"],
    ["due-now-inclusive", "promise-active", "Double due tick and “Due now · can still send”"],
    ["overdue", "promise-missed", "Past-due tick and first recorded miss"],
    ["kept-promise", "nominal", "Checked pennant and linked timely delivery"],
    ["broken-promise", "promise-missed", "Broken pennant with recipient, promise and time"],
    ["correction-linked", "confirmed-evidence", "Backlink to original assertion and correction time"],
    ["renegotiated", "promise-active", "Paired old/new due ticks with respective scope and owner"],
    ["repaired", "confirmed-evidence", "Linked replacement delivery with earlier miss still visible"],
    ["unassigned", "open-unknown", "Empty owner field and “Unassigned”"],
    ["unscheduled", "open-unknown", "Empty due field and “Unscheduled”"],
    ["verified-close", "nominal", "Checked end and scoped closure proof"],
    ["responsible-handoff", "promise-active", "Handoff arrow and acknowledged owner/check/contact"],
  ],
  grade: [
    ["cause-confirmed", "confirmed-evidence", "Linked proof and “Cause confirmed”"],
    ["cause-suspected", "unverified-lead", "Open diamond and “Suspected” with next check"],
    ["cause-unknown", "open-unknown", "Open ring and “Cause still unknown” with next check"],
    ["partial-link", "unverified-lead", "One joined link and “Only this link is supported”"],
    ["missing-proof", "open-unknown", "Open bracket and missing observation or authority"],
    ["met", "nominal", "Tick and “Met” with earned/possible", "tick"],
    ["partly-met", "degraded", "Half mark and “Partly met” only where authored", "half"],
    ["unmet", "critical", "Cross and “Unmet” with criterion reason", "cross"],
    ["not-assessed", "retired-readonly", "Em dash and “Not assessed” with absent opportunity", "dash"],
    ["restored-with-ttr", "nominal", "Service proof mark, “Restored” and elapsed TTR"],
    ["not-restored", "open-unknown", "Open end and “Not restored” with outstanding work"],
    ["no-ttr", "open-unknown", "Em dash beside the explicit no-restoration reason", "dash"],
    ["no-delivered-update", "open-unknown", "Open envelope and “No delivered update”"],
    ["open-work", "open-unknown", "Open line, owner/check/contact or explicit missing values"],
  ],
  branch: [
    ["original", "ink", "Root square and “Original”"],
    ["active-branch", "fork-active", "Filled junction, double rail and “Playing [branch]”"],
    ["inspected-boundary", "ink", "Hollow ring with “Inspecting [kind, sequence, time]”"],
    ["predecision", "fork-active", "Open left bracket and “Before decision n”"],
    ["tick-cursor", "ink", "Short cross tick, sequence/phase and elapsed time"],
    ["endpoint", "ink", "End cap and “Endpoint · includes [last input]”"],
    ["forked-branch", "fork-active", "Offset child lane with child name, parent and boundary"],
    ["returned-copy", "fork-active", "Returning elbow and “Returned by [supplied label]”"],
    ["detached-history", "retired-readonly", "Separate rail and “Detached history”"],
    ["common-prefix", "ink", "Shared solid stem to last common boundary"],
    ["divergence", "fork-active", "Split junction and first unequal input or consumed wait"],
    ["no-changed-signal", "open-unknown", "Level pair and “No different signal yet”"],
    ["uncovered-interval", "retired-readonly", "Hatched tail with uncovered endpoints"],
    ["preparing-history", "lag-pending", "Unfilled index mark and “Preparing history”"],
    ["ready-to-play", "fork-active", "Solid input handle and available lawful action"],
    ["sealed", "retired-readonly", "Closed fold and “Comparison sealed”"],
    ["revealed", "confirmed-evidence", "Open fold and “Comparison revealed” after recorded exposure"],
    ["read-only-summary", "retired-readonly", "Page mark and “Sender’s summary” with provenance"],
    ["retired-edition", "retired-readonly", "Lock and “Read-only postmortem · edition retired”"],
    ["fresh-start", "fork-active", "New root square, “Fresh start” and 0:00"],
  ],
  save: [
    ["accepted-in-memory", "in-memory-unsaved", "Open tray and “In memory” at accepted head"],
    ["saving", "in-memory-unsaved", "Tray plus ellipsis and “Saving [head]”"],
    ["saved-on-device", "saved-local", "Closed tray check and “Saved on device”"],
    ["session-only", "in-memory-unsaved", "Open tray, “Session only · export before closing” and Export replay"],
    ["space-warning", "degraded", "Low-storage mark and Export before deletion"],
    ["quota", "degraded", "Full tray and failed write with Export replay"],
    ["interrupted", "degraded", "Broken write line and “Save interrupted”"],
    ["last-intact", "saved-local", "Closed tray and last complete branch/time"],
    ["offline-preparing", "lag-pending", "Open box and “Preparing offline edition”"],
    ["offline-ready", "saved-local", "Checked box and “Ready offline · [edition]”"],
    ["incompatible", "retired-readonly", "Mismatch bracket, exact revision required"],
    ["corrupt", "critical", "Broken record and reason plus intact exits"],
    ["matching-file-needed", "open-unknown", "Open file and “Import matching file/edition”"],
    ["missing-or-expired", "open-unknown", "Open record and “Link missing or expired”"],
    ["access-denied", "retired-readonly", "Closed lock, named capability and local exit"],
    ["service-unconfigured", "retired-readonly", "Plug outline and “[Capability] unconfigured”", "plug"],
    ["service-offline", "degraded", "Disconnected plug and “[Capability] offline” when known", "plug"],
    ["service-unavailable", "degraded", "Interrupted plug and “[Capability] unavailable”", "plug"],
    ["service-known-paused", "paused-reading", "Pause mark and “[Capability] paused” only on explicit report"],
    ["pending", "lag-pending", "Hourglass with actual requested operation"],
    ["limit-reached", "degraded", "Stop tick and next retry eligibility"],
    ["retry-eligible", "ink", "Manual Retry button beside last failure"],
    ["published-with-expiry", "confirmed-evidence", "Link mark, “Published” and actual expiry date"],
    ["inline-ready", "confirmed-evidence", "Link mark and “Copy inline link”"],
    ["file-ready", "confirmed-evidence", "File mark, kind and download action"],
  ],
  practice: [
    ["daily-first-attempt", "ink", "Calendar and pinned UTC date, seat and first attempt"],
    ["resumed-original", "ink", "Return arrow and “Resume first attempt”"],
    ["practice-only", "ink", "Practice label with seed and new branch"],
    ["solution-exposed", "degraded", "Open fold and exposure consequence"],
    ["unreviewed", "open-unknown", "Open review line and “Unreviewed · private”"],
    ["reviewed", "confirmed-evidence", "Checked review line and reviewed revision"],
    ["submission-preview", "armed-step-2", "Bracket and actual public cohort/replay preview"],
    ["opted-in", "confirmed-evidence", "Consent check and chosen submission"],
    ["verifying", "lag-pending", "Open verification stage with local comparison available"],
    ["verified", "confirmed-evidence", "Signed replay and named verified metric"],
    ["already-submitted", "confirmed-evidence", "One receipt reference and “Already submitted”"],
    ["ineligible", "retired-readonly", "Bar and specific eligibility reason"],
    ["insufficient-metric-sample", "open-unknown", "Count, 30 minimum, and local comparison"],
    ["comparable", "confirmed-evidence", "Paired rows with cohort/window/metric and sample size"],
    ["community-unavailable", "degraded", "Disconnected mark and “Compare my branches”", "plug"],
    ["rank-earned", "confirmed-evidence", "Plain private rank title and earned condition"],
    ["rank-condition-open", "open-unknown", "Open criterion and remaining distinct reviewed seed count"],
  ],
  maker: [
    ["no-key", "open-unknown", "Empty masked input and destination before entry", "key"],
    ["destination-reviewed", "armed-step-2", "Review bracket, actual origin and selected model"],
    ["generating", "lag-pending", "Outbound arrow, provider name and Cancel"],
    ["checking-local-stage", "lag-pending", "Local step name and last completed condition"],
    ["invalid-credential", "critical", "Key with cross and re-enter action", "key"],
    ["allowance-exhausted", "degraded", "Stop tick, provider allowance and manual retry when eligible"],
    ["provider-blocked-or-unreachable", "degraded", "Interrupted line and ambiguous transport/browser reason", "plug"],
    ["timed-out", "degraded", "End tick, “Provider request timed out” and Retry"],
    ["failed-condition", "critical", "Cross, path, seed and observed failed condition", "cross"],
    ["budget-inconclusive", "open-unknown", "Open stop and “Playability could not be verified”"],
    ["admitted-exact-instance", "confirmed-evidence", "Signed receipt, exact seed/revisions and Play locally"],
    ["private-unranked", "retired-readonly", "Private lock and “Private · unranked”"],
    ["authorship-confirmed", "confirmed-evidence", "Signed notice and confirmed author"],
    ["export-ready", "confirmed-evidence", "File mark and Export scenario/pack"],
  ],
};

export const FAMILIES = Object.keys(TABLE) as readonly Family[];

export const REGISTRY: readonly RegistryEntry[] = FAMILIES.flatMap((family) =>
  TABLE[family].map((row): RegistryEntry => {
    const [key, role, label] = row;
    return { family, key, role, label, mark: row[3] ?? ROLE_MARK[role] };
  }),
);

export type StateKey = `${Family}-${string}`;

const BY_NAME: ReadonlyMap<string, RegistryEntry> = new Map(REGISTRY.map((entry) => [`${entry.family}-${entry.key}`, entry]));

/** Look up an alias such as `branch-predecision`. Throws for a name the registry does not define. */
export function stateEntry(name: StateKey): RegistryEntry {
  const entry = BY_NAME.get(name);
  if (entry === undefined) throw new RangeError(`Unknown presentation state "${name}". Add it to the 06b §2 registry first.`);
  return entry;
}

/** CSS custom property for an alias, e.g. `--branch-predecision`. */
export function aliasProperty(entry: RegistryEntry): string {
  return `--${entry.family}-${entry.key}`;
}

/** CSS value an alias binds to. */
export function aliasValue(role: AliasRole): string {
  return role === "ink" ? "var(--ink)" : `var(--state-${role})`;
}
