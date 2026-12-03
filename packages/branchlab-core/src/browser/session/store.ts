/**
 * Session store (03 §§2, 4; 06a §4; 06b §4 "Local durability"). Owns the in-memory engine
 * sessions, the one command gateway, the serial device commit queue and the durability state of
 * every branch. React reads it through `useSyncExternalStore`: each snapshot is immutable and
 * carries seat-filtered projections only, never raw engine state.
 *
 * Acceptance and durability are separate. An accepted head is "In memory · saving" until the
 * device transaction completes; only then is it "Saved on device". A failed write switches the
 * installation to session-only, keeps the full tree in memory and keeps Export replay in reach.
 */
import { ATTEMPT_FORMAT, ATTEMPT_VERSION, AttemptError, attemptStart, cohortTuple, encodeAttempt, replayAttempt } from "../../cloud/attempt.ts";
import type { AttemptEnvelope, CohortTuple } from "../../cloud/attempt.ts";
import type { Json } from "../../contracts/canonical.ts";
import { CanonicalError, encodeUtf8, hashJson, isJsonObject, parseCanonicalJson } from "../../contracts/canonical.ts";
import { commandIdentity } from "../../contracts/command.ts";
import type { CommandResponse, Receipt, Rejection } from "../../contracts/command.ts";
import { DecodeError, arr, bool, int, obj, oneOf } from "../../contracts/decode.ts";
import type { D } from "../../contracts/decode.ts";
import type { SeatProjection } from "../../contracts/projection.ts";
import { rootPrefix, stateDigest } from "../../contracts/replay.ts";
import type { Cursor, StartTuple } from "../../contracts/replay.ts";
import type { Seat } from "../../contracts/scenario.ts";
import { admissionSteps } from "../../content/admit.ts";
import { PackError, decodePack, encodePack, looksLikePack, packItem, planPackImport, scenarioFileName } from "../../content/pack.ts";
import type { PackItem } from "../../content/pack.ts";
import { openSession } from "../../engine/applyAction.ts";
import type { Branch, Session } from "../../engine/applyAction.ts";
import { EngineFault } from "../../engine/fault.ts";
import { makeStart } from "../../engine/initRun.ts";
import { projectSeat } from "../../engine/projectSeat.ts";
import { replayRows, splitCut } from "../../engine/replay.ts";
import type { Boundary } from "../../engine/replay.ts";
import { ENGINE_VERSION, RULES_DIGEST, TICK_MS } from "../../engine/rules.ts";
import { evaluateRun } from "../../engine/evaluateRun.ts";
import { canonicalState } from "../../engine/state.ts";
import type { PassReceipt } from "../../engine/validateSolvability.ts";
import { GATE_VERSION } from "../../engine/validateSolvability.ts";
import type {
  BranchRecord, CheckpointKind, CheckpointRecord, CommitPlan, ContentRecord, DecisionRecord, HeadRef, ImportRecord, LoadedRun, LocalStore,
  PracticeRecord, RunIndex, RunMode, RunRecord,
} from "../../local/journal.ts";
import { CHECKPOINT_EVERY, StorageError, chainTo, text as textDecoder } from "../../local/journal.ts";
import { MemoryStore } from "../../local/memory.ts";
import { dailyLedger, exposureRecords, finishRecords, firstDailyEntry, ledgerOf, measureRecord, practiceSummary } from "../../local/practice.ts";
import type { PracticeSummary } from "../../local/practice.ts";
import type { Capsule, CapsuleOpenItem } from "../../local/capsule.ts";
import { makeCapsule } from "../../local/capsule.ts";
import type { DecodedMoment, MomentKind } from "../../local/return.ts";
import { decodeMoment, encodeMoment, looksLikeMoment } from "../../local/return.ts";
import { PortableError, REPLAY_FILE_SUFFIX, decodeTree, encodeTree, journalRows, looksLikeTree } from "../../local/portable.ts";
import type { BoundaryKind, DecodedTree } from "../../local/portable.ts";
import { loadCatalogue, receiptOf } from "../catalogue.ts";
import type { BuildReceipt, Catalogue, CatalogueItem } from "../catalogue.ts";
import { chooseDaily, dailyItem, findDailyPair } from "./daily.ts";
import type { DailyChoice } from "./daily.ts";
import { feedState } from "./feed.ts";
import type { FeedInput, FeedSource, FeedState } from "./feed.ts";
import { CommandGateway } from "./gateway.ts";
import { rowLabel } from "./labels.ts";

/** 03 §4 space policy: 32 MiB budget, soft warning at 24 MiB or 80 % of the reported quota. */
export const SOFT_LIMIT_BYTES = 24 * 1024 * 1024;
export const QUOTA_WARNING_FRACTION = 0.8;

export interface SessionDeps {
  /** Installation base (directory path of the page). */
  readonly base: string;
  /** Bundled catalogue from the build's virtual module. */
  readonly catalogue: Catalogue;
  /** Wall clock in ms: orders history and labels saves; never enters a digest or completes an action. */
  readonly now: () => number;
  /** UTC calendar date `YYYY-MM-DD`, the Daily's outer clock adapter. */
  readonly utcDate: () => string;
  readonly newId: () => string;
  /** Opens the base-scoped device store. Rejects with StorageError. */
  readonly openDevice: () => Promise<LocalStore>;
  /** Cooperative batching for long in-process work such as admission. */
  readonly yieldToHost: () => Promise<void>;
  /**
   * Yield before a device commit. The browser waits for an idle period so checkpoint hashing and
   * structured cloning never delay the next accepted input (V2); "Saved" still waits for commit.
   */
  readonly yieldForDisk: () => Promise<void>;
}

export type StorageMode = "opening" | "device" | "session-only";
export type Durability = "saving" | "saved" | "session-only" | "conflict" | "last-intact";

export interface StorageStatus {
  readonly mode: StorageMode;
  /** Why storage is unavailable, in words. */
  readonly reason: string | null;
  readonly warning: boolean;
  readonly usage: number | null;
  readonly quota: number | null;
}

export interface BranchSummary {
  readonly branchId: string;
  readonly name: string;
  readonly index: number;
  readonly tick: number;
  readonly saved: boolean;
}

export interface RunSummary {
  readonly runId: string;
  readonly seat: Seat;
  readonly seed: string;
  readonly scenarioId: string;
  readonly scenarioVersion: string;
  readonly contentHash: string;
  readonly mode: RunMode;
  readonly dailyDate: string | null;
  readonly origin: RunRecord["origin"];
  readonly updatedAt: number;
  readonly inMemoryOnly: boolean;
  readonly branches: readonly BranchSummary[];
}

export interface DecisionLabel {
  readonly index: number;
  readonly tick: number;
  readonly label: string;
}

export interface BranchSnapshot {
  readonly branchId: string;
  readonly name: string;
  readonly parent: { readonly branchId: string; readonly name: string; readonly cursor: Cursor; readonly tick: number } | null;
  readonly head: HeadRef;
  readonly projection: SeatProjection;
  readonly decisions: readonly DecisionLabel[];
  /** Seat inputs on this branch path with the request ID and time cost each was accepted with. */
  readonly inputs: readonly FeedInput[];
  /** Seat-visible feed state of the head (04 §11 streams), stable while the head is unchanged. */
  readonly feed: FeedState;
  readonly durability: Durability;
  readonly durable: HeadRef | null;
  readonly lost: string | null;
}

export interface RunSnapshot {
  readonly record: RunRecord;
  readonly item: CatalogueItem;
  readonly branches: readonly BranchSnapshot[];
}

export interface Recovery {
  readonly branchId: string;
  readonly reason: string;
}

export interface StoreSnapshot {
  readonly revision: number;
  readonly storage: StorageStatus;
  readonly history: { readonly state: "loading" | "ready"; readonly runs: readonly RunSummary[]; readonly problems: readonly string[] };
  readonly catalogue: Catalogue;
  readonly practice: readonly PracticeRecord[];
  readonly runs: ReadonlyMap<string, RunSnapshot>;
  readonly recoveries: ReadonlyMap<string, Recovery>;
  readonly announce: { readonly id: number; readonly text: string };
  /** Accepted work that is not on the device yet. Drives the native unload warning. */
  readonly unsaved: boolean;
}

export type ImportPreview =
  | { readonly kind: "tree"; readonly tree: DecodedTree; readonly scenario: string; readonly needsScenario: boolean }
  | { readonly kind: "moment"; readonly moment: DecodedMoment; readonly scenario: string; readonly needsScenario: boolean }
  | { readonly kind: "scenarios"; readonly items: readonly PackItem[] };

export type ImportOutcome =
  | { readonly ok: true; readonly kind: "tree"; readonly runId: string; readonly branchId: string; readonly index: number; readonly duplicate: boolean; readonly saved: boolean; readonly moment?: "copy" | "return" | "detached" }
  | { readonly ok: true; readonly kind: "scenarios"; readonly added: readonly string[]; readonly installed: readonly string[]; readonly conflicts: readonly string[]; readonly saved: boolean }
  | { readonly ok: false; readonly reason: string };

export interface StartRequest {
  readonly item: CatalogueItem;
  readonly startId: string;
  readonly mode: RunMode;
  readonly daily: { readonly date: string; readonly edition: string } | null;
}

export interface Entered {
  readonly runId: string;
  readonly branchId: string;
  readonly index: number;
}

export interface ExportFile {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly type: string;
}

interface Meta {
  name: string;
  durable: HeadRef | null;
  state: Durability;
  conflictHead: string | null;
  lost: string | null;
  /** A rename not yet on the device: the next flush writes the branch record even at the same head. */
  renamed?: boolean;
}

interface LiveRun {
  record: RunRecord;
  readonly item: CatalogueItem;
  session: Session;
  readonly meta: Map<string, Meta>;
  readonly decisions: Map<string, DecisionRecord>;
  readonly durablePrefixes: Set<string>;
  readonly durableCheckpoints: Set<string>;
  pendingPractice: PracticeRecord[];
}

const PROJECTIONS = new WeakMap<Boundary, SeatProjection>();

function headRef(b: Boundary): HeadRef {
  return { digest: b.digest, prefix: b.prefix, index: b.cursor[0], cursor: b.cursor, tick: b.tick };
}

function checkpointOf(runId: string, b: Boundary, kind: CheckpointKind): CheckpointRecord {
  const state = canonicalState(b.state);
  return { format: 1, runId, boundary: b.digest, prefix: b.prefix, index: b.cursor[0], cursor: b.cursor, tick: b.tick, kind, stateDigest: stateDigest(state), state };
}

/** Smallest unused "Branch X" name; the root is always "Original". */
function nextBranchName(meta: ReadonlyMap<string, { readonly name: string }>): string {
  const used = new Set([...meta.values()].map((m) => m.name));
  for (let n = 1; ; n += 1) {
    const name = `Branch ${branchLetter(n)}`;
    if (!used.has(name)) return name;
  }
}

function branchLetter(n: number): string {
  let out = "";
  let k = n;
  do {
    out = String.fromCharCode(65 + (k % 26)) + out;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return out;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function storageReason(error: StorageError): string {
  switch (error.code) {
    case "denied":
      return "This browser does not allow saving here (private mode or blocked storage).";
    case "quota":
      return "Device storage is full.";
    case "unavailable":
      return `Device storage is unavailable: ${error.message}`;
    case "corrupt":
      return `Saved data is unreadable: ${error.message}`;
    default:
      return `Saving failed: ${error.message}`;
  }
}

const receiptStartDecoder: D<BuildReceipt["starts"][number]> = obj<BuildReceipt["starts"][number]>({
  id: textDecoder(64), checks: int(0, 1_000_000), events: int(0, 1_000_000_000), fuel: int(0, 1_000_000_000_000),
  witnesses: arr(obj<BuildReceipt["starts"][number]["witnesses"][number]>({
    name: oneOf(["baseline", "policyA", "policyB", "trap", "repair", "stale", "falseClose"] as const), outcome: textDecoder(32), verifiedCause: bool,
  }), 16),
  ablations: arr(obj<BuildReceipt["starts"][number]["ablations"][number]>({ policy: oneOf(["baseline", "policyA", "policyB", "trap", "repair", "stale", "falseClose"] as const), lost: bool, horizon: int(0, 240) }), 16),
  worsening: textDecoder(128), negativeControls: arr(textDecoder(64), 16),
});
const localReceiptDecoder: D<BuildReceipt> = obj<BuildReceipt>({
  contentHash: textDecoder(64), gateVersion: textDecoder(32), review: oneOf(["reviewed", "unreviewed"] as const), starts: arr(receiptStartDecoder, 16, 1),
});

export class SessionStore {
  private readonly deps: SessionDeps;
  private readonly gateway: CommandGateway;
  private device: LocalStore;
  private durableDevice = false;
  private mode: StorageMode = "opening";
  private reason: string | null = null;
  private failureAnnounced = false;
  private warning = false;
  private usage: number | null = null;
  private quota: number | null = null;
  private index: RunIndex = { runs: [], branches: [], problems: [] };
  private historyState: "loading" | "ready" = "loading";
  private importedItems: CatalogueItem[] = [];
  private contentProblems: string[] = [];
  private catalogue: Catalogue;
  private practice = new Map<string, PracticeRecord>();
  private readonly live = new Map<string, LiveRun>();
  private readonly branchRun = new Map<string, string>();
  private readonly recoveries = new Map<string, Recovery>();
  private queue: Promise<void> = Promise.resolve();
  private announceId = 0;
  private announceText = "";
  private revision = 0;
  private snapshot: StoreSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly feeds = new Map<string, { readonly projection: SeatProjection; readonly rows: number; readonly state: FeedState }>();
  private openPromise: Promise<void> | null = null;
  private dailyCache: { readonly date: string; readonly choice: DailyChoice | null } | null = null;
  /** Unchanged branches keep their snapshot object, so publishing after one fork stays O(changed). */
  private readonly branchCache = new Map<string, { head: Boundary; rows: number; name: string; state: Durability; durable: string | null; lost: string | null; parentName: string | null; snapshot: BranchSnapshot }>();

  constructor(deps: SessionDeps) {
    this.deps = deps;
    this.gateway = new CommandGateway(deps.newId);
    this.device = new MemoryStore("session");
    this.catalogue = deps.catalogue;
    this.snapshot = this.build();
  }

  // ------------------------------------------------------------ external store protocol

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): StoreSnapshot => this.snapshot;

  private publish(): void {
    this.revision += 1;
    this.snapshot = this.build();
    for (const l of this.listeners) l();
  }

  private announce(textValue: string): void {
    this.announceId += 1;
    this.announceText = textValue;
  }

  // ------------------------------------------------------------ opening

  /** Open the device store (or fall back to session-only), then read content, practice and history. */
  open(): Promise<void> {
    if (this.openPromise !== null) return this.openPromise;
    this.openPromise = this.openOnce();
    return this.openPromise;
  }

  private async openOnce(): Promise<void> {
    try {
      this.device = await this.deps.openDevice();
      this.durableDevice = true;
      this.mode = "device";
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      this.enterSessionOnly(error, false);
    }
    await this.readDevice();
    this.publish();
  }

  /** Re-read content, practice and history from the device store. */
  private async readDevice(): Promise<void> {
    try {
      const content = await this.device.listContent();
      this.contentProblems = content.problems.map((p) => `${p.store}/${p.key}: ${p.reason}`);
      this.importedItems = this.itemsFromContent(content.records);
      this.rebuildCatalogue();
      const practice = await this.device.listPractice();
      this.practice = ledgerOf(practice.records);
      this.index = await this.device.listRuns();
      await this.refreshEstimate();
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      this.enterSessionOnly(error, true);
    }
    this.historyState = "ready";
  }

  private itemsFromContent(records: readonly ContentRecord[]): CatalogueItem[] {
    const files: { path: string; text: string; receipt: BuildReceipt }[] = [];
    for (const r of records) {
      if (r.gateVersion !== GATE_VERSION) {
        this.contentProblems.push(`${r.scenarioId} revision ${r.scenarioVersion} was admitted by gate ${r.gateVersion}; import it again to re-run gate ${GATE_VERSION}`);
        continue;
      }
      try {
        const receipt = localReceiptDecoder(r.receipt, "receipt");
        files.push({ path: `scenarios/${r.scenarioId}.scenario.json`, text: r.text, receipt });
      } catch (error) {
        if (!(error instanceof DecodeError)) throw error;
        this.contentProblems.push(`${r.scenarioId}: local admission receipt unreadable (${error.message})`);
      }
    }
    const out: CatalogueItem[] = [];
    // Each imported file is checked on its own: imports may share an ID across revisions.
    for (const f of files) {
      const loaded = loadCatalogue({ files: [f], problems: [] });
      out.push(...loaded.items);
      for (const p of loaded.problems) this.contentProblems.push(`${p.path}: ${p.stage} ${p.where}: ${p.reason}`);
    }
    return out;
  }

  private rebuildCatalogue(): void {
    const bundled = this.deps.catalogue.items;
    const extra = this.importedItems.filter((i) => !bundled.some((b) => b.contentHash === i.contentHash));
    this.catalogue = { items: [...bundled, ...extra], problems: this.deps.catalogue.problems };
  }

  /** Where a write goes now: the durable device, the tab's memory store, or nowhere until "Retry saving". */
  private target(): "device" | "memory" | "none" {
    if (this.durableDevice) return "device";
    return this.device.kind === "memory" ? "memory" : "none";
  }

  private enterSessionOnly(error: StorageError, wasWriting: boolean): void {
    this.mode = "session-only";
    this.reason = storageReason(error);
    this.durableDevice = false;
    for (const run of this.live.values()) {
      for (const meta of run.meta.values()) if (meta.state === "saving" || meta.state === "saved") meta.state = meta.state === "saved" ? "saved" : "session-only";
    }
    if (wasWriting && !this.failureAnnounced) {
      this.failureAnnounced = true;
      this.announce("Saving stopped. Session only · export before closing.");
    }
  }

  private async refreshEstimate(): Promise<void> {
    const est = await this.device.estimate();
    this.usage = est.usage;
    this.quota = est.quota;
    const limit = est.quota === null ? SOFT_LIMIT_BYTES : Math.min(SOFT_LIMIT_BYTES, Math.floor(est.quota * QUOTA_WARNING_FRACTION));
    this.warning = est.usage !== null && est.usage >= limit;
  }

  // ------------------------------------------------------------ snapshot

  private projection(run: LiveRun, b: Boundary): SeatProjection {
    const cached = PROJECTIONS.get(b);
    if (cached !== undefined) return cached;
    const p = projectSeat(run.item.compiled, b.state, run.record.start[9]);
    PROJECTIONS.set(b, p);
    return p;
  }

  private labelOf(run: LiveRun, verb: string): string {
    const action = run.item.compiled.actions.get(verb);
    if (action !== undefined) return action.label;
    return verb;
  }

  private build(): StoreSnapshot {
    const runs = new Map<string, RunSnapshot>();
    let unsaved = false;
    for (const run of this.live.values()) {
      const branches: BranchSnapshot[] = [];
      for (const [branchId, branch] of run.session.branches) {
        const meta = run.meta.get(branchId);
        if (meta === undefined) continue;
        if (branch.rows.length > 0 && (!this.durableDevice || meta.durable?.digest !== branch.head.digest)) unsaved = true;
        const parentMeta = branch.parent === null ? undefined : run.meta.get(branch.parent.branchId);
        const parentName = parentMeta?.name ?? null;
        const cached = this.branchCache.get(branchId);
        if (cached !== undefined && cached.head === branch.head && cached.rows === branch.rows.length && cached.name === meta.name && cached.state === meta.state
          && cached.durable === (meta.durable?.digest ?? null) && cached.lost === meta.lost && cached.parentName === parentName) {
          branches.push(cached.snapshot);
          continue;
        }
        const parentBranch = branch.parent === null ? undefined : run.session.branches.get(branch.parent.branchId);
        const parentCursor = branch.parent?.cursor;
        const forkBoundary = parentCursor === undefined ? undefined : branch.boundaries.find((x) => x.cursor[0] === parentCursor[0] && x.cursor[1] === parentCursor[1]);
        const projection = this.projection(run, branch.head);
        const cachedFeed = this.feeds.get(branchId);
        let feed: FeedState;
        if (cachedFeed !== undefined && cachedFeed.projection === projection && cachedFeed.rows === branch.rows.length) {
          feed = cachedFeed.state;
        } else {
          const inputs: FeedInput[] = branch.rows.map((r, i) => {
            const record = run.decisions.get(branch.prefixes[i + 1] ?? "");
            return { index: r.index, tick: r.issueTick, verb: r.verb, requestId: record?.requestId ?? null, cost: record?.cost ?? 0 };
          });
          feed = feedState(projection, inputs);
          this.feeds.set(branchId, { projection, rows: branch.rows.length, state: feed });
        }
        const snapshot: BranchSnapshot = {
          branchId,
          name: meta.name,
          parent: branch.parent === null || parentCursor === undefined ? null : { branchId: branch.parent.branchId, name: parentMeta?.name ?? (parentBranch === undefined ? "Unknown branch" : branch.parent.branchId.slice(0, 6)), cursor: parentCursor, tick: forkBoundary?.tick ?? 0 },
          head: headRef(branch.head),
          projection,
          inputs: feed.inputs,
          feed,
          decisions: branch.rows.map((r) => ({ index: r.index, tick: r.issueTick, label: r.verb === "wait" || r.verb === "read" || r.verb === "finish" || r.verb === "diagnose" ? r.verb : this.labelOf(run, r.verb) })),
          durability: meta.state,
          durable: meta.durable,
          lost: meta.lost,
        };
        this.branchCache.set(branchId, { head: branch.head, rows: branch.rows.length, name: meta.name, state: meta.state, durable: meta.durable?.digest ?? null, lost: meta.lost, parentName, snapshot });
        branches.push(snapshot);
      }
      runs.set(run.record.runId, { record: run.record, item: run.item, branches });
    }
    const summaries = new Map<string, RunSummary>();
    for (const r of this.index.runs) {
      const branches = this.index.branches.filter((b) => b.runId === r.runId).map((b) => ({ branchId: b.branchId, name: b.name, index: b.head.index, tick: b.head.tick, saved: this.durableDevice }));
      summaries.set(r.runId, this.summary(r, branches, !this.durableDevice));
    }
    for (const run of this.live.values()) {
      const branches = [...run.session.branches.values()].map((b) => {
        const meta = run.meta.get(b.branchId);
        return { branchId: b.branchId, name: meta?.name ?? b.branchId, index: b.head.cursor[0], tick: b.head.tick, saved: meta?.durable?.digest === b.head.digest && this.durableDevice };
      });
      summaries.set(run.record.runId, this.summary(run.record, branches, branches.every((b) => !b.saved)));
    }
    const history = [...summaries.values()].sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      revision: this.revision,
      storage: { mode: this.mode, reason: this.reason, warning: this.warning, usage: this.usage, quota: this.quota },
      history: { state: this.historyState, runs: history, problems: [...this.index.problems.map((p) => `${p.store}/${p.key}: ${p.reason}`), ...this.contentProblems] },
      catalogue: this.catalogue,
      practice: [...this.practice.values()],
      runs,
      recoveries: new Map(this.recoveries),
      announce: { id: this.announceId, text: this.announceText },
      unsaved,
    };
  }

  private summary(r: RunRecord, branches: readonly BranchSummary[], inMemoryOnly: boolean): RunSummary {
    return {
      runId: r.runId, seat: r.start[9], seed: r.start[8], scenarioId: r.start[0], scenarioVersion: r.start[1], contentHash: r.start[2], mode: r.mode,
      dailyDate: r.start[12], origin: r.origin, updatedAt: r.updatedAt, inMemoryOnly, branches,
    };
  }

  // ------------------------------------------------------------ catalogue and Daily

  itemByHash(contentHash: string): CatalogueItem | undefined {
    return this.catalogue.items.find((i) => i.contentHash === contentHash);
  }

  daily(date = this.deps.utcDate()): DailyChoice | null {
    // The choice is a pure function of the bundled catalogue and the UTC date; hashing it on every render costs fork latency.
    const cached = this.dailyCache;
    if (cached !== null && cached.date === date) return cached.choice;
    const pair = findDailyPair(this.deps.catalogue.items, (i) => i.receipt.review === "reviewed");
    const choice = pair === null ? null : chooseDaily(pair, date);
    this.dailyCache = { date, choice };
    return choice;
  }

  // ------------------------------------------------------------ entries

  private liveRun(runId: string): LiveRun | undefined {
    return this.live.get(runId);
  }

  private runOfBranch(branchId: string): LiveRun | undefined {
    const runId = this.branchRun.get(branchId);
    return runId === undefined ? undefined : this.live.get(runId);
  }

  /** Create a new root at minute zero and record it atomically when the device is writable. */
  startRun(request: StartRequest): Entered {
    const runId = this.deps.newId();
    const branchId = this.deps.newId();
    const start = makeStart(request.item.compiled, {
      startId: request.startId,
      seat: request.item.seat,
      dailyDate: request.daily?.date ?? null,
      dailyEdition: request.daily?.edition ?? null,
    });
    const session = openSession(request.item.compiled, start, runId, branchId);
    const now = this.deps.now();
    const record: RunRecord = { format: 1, runId, start, startId: request.startId, mode: request.mode, origin: "local", createdAt: now, updatedAt: now };
    const pendingPractice: PracticeRecord[] = [];
    if (request.daily !== null && request.mode === "daily") {
      const first = firstDailyEntry(this.practice, request.daily.date, request.item.seat, request.daily.edition, runId, false);
      if (first !== null) {
        pendingPractice.push(first);
        this.practice.set(first.key, first);
      }
    }
    const run: LiveRun = {
      record, item: request.item, session, meta: new Map([[branchId, { name: "Original", durable: null, state: "saving", conflictHead: null, lost: null }]]),
      decisions: new Map(), durablePrefixes: new Set(), durableCheckpoints: new Set(), pendingPractice,
    };
    this.live.set(runId, run);
    this.branchRun.set(branchId, runId);
    if (!this.durableDevice) this.markSessionOnly(run);
    this.schedule(runId);
    this.publish();
    return { runId, branchId, index: 0 };
  }

  /** Enter today's Daily for a seat: resume an unfinished first attempt, else record a new one. */
  async enterDaily(seat: Seat, practice: boolean): Promise<Entered | { readonly error: string }> {
    await this.open();
    const choice = this.daily();
    if (choice === null) return { error: "No connected pair of admitted cases is available for a Daily in this build." };
    const ledger = dailyLedger(this.practice, choice.date, seat);
    if (!practice && ledger !== undefined && !ledger.completed) {
      const resumed = await this.openRun(ledger.firstRunId);
      if (resumed !== null) return resumed;
    }
    const firstAttempt = !practice && ledger === undefined;
    return this.startRun({
      item: dailyItem(choice.pair, seat),
      startId: choice.startId,
      mode: firstAttempt ? "daily" : "practice",
      daily: { date: choice.date, edition: choice.pair.editionDigest },
    });
  }

  private markSessionOnly(run: LiveRun): void {
    for (const meta of run.meta.values()) if (meta.state !== "conflict") meta.state = "session-only";
  }

  // ------------------------------------------------------------ commands

  /**
   * The engine host side of the seat projection channel (04 §11): the current seat-visible head
   * of a branch and the one command gateway. `FeedHost` turns successive snapshots into revisioned
   * initial and delta messages.
   */
  feedSource(): FeedSource {
    return {
      subscribe: this.subscribe,
      head: (branchId) => {
        for (const run of this.snapshot.runs.values()) {
          const b = run.branches.find((x) => x.branchId === branchId);
          if (b !== undefined) return { head: b.head.digest, state: b.feed };
        }
        return null;
      },
      issue: (branchId, expectedHead, verb, args, requestId) => this.issue(branchId, expectedHead, verb, args, requestId),
      duplicate: (branchId, requestId) => this.runOfBranch(branchId)?.session.receipts.has(requestId) ?? false,
    };
  }

  /** Issue one seat input through the gateway against the head the player saw. */
  issue(branchId: string, expectedHead: string, verb: string, args: Json, requestId: string): CommandResponse {
    const run = this.runOfBranch(branchId);
    if (run === undefined) return this.rejection(requestId, "unknownBranch", "This branch is not open in this tab.");
    const out = this.gateway.input(run.session, branchId, expectedHead, verb, args, requestId);
    if (!out.response.ok) {
      this.announce(out.response.code === "staleHead" ? "That view was out of date. Nothing was charged; the current head is shown." : `Not accepted: ${out.response.message}`);
      this.publish();
      return out.response;
    }
    if (out.duplicate) return out.response;
    const receipt = out.response;
    run.session = out.session;
    const branch = run.session.branches.get(branchId);
    if (branch === undefined) return receipt;
    const row = branch.rows[branch.rows.length - 1];
    const parentPrefix = branch.prefixes[branch.prefixes.length - 2];
    if (row !== undefined && parentPrefix !== undefined) {
      run.decisions.set(receipt.prefix, {
        format: 1, runId: run.record.runId, prefix: receipt.prefix, parentPrefix, index: row.index, issueTick: row.issueTick, verb: row.verb, args: row.args,
        requestId, branchId, expectedHead, head: receipt.head, cursor: receipt.cursor, tick: receipt.tick, cost: receipt.cost, events: receipt.events,
      });
    }
    if (verb === "finish") {
      const projection = this.projection(run, branch.head);
      const records = finishRecords(this.practice, { runId: run.record.runId, seat: run.record.start[9], seed: run.record.start[8], dailyDate: run.record.start[12] }, projection.outcome, branch.head.tick);
      // Typed measures of this finished branch for practice and rank (04 §6, AC-26), from the engine grade.
      const grade = evaluateRun(run.item.compiled, branch.head.state);
      records.push(measureRecord({
        runId: run.record.runId, branchId, seat: run.record.start[9], incidentId: run.record.start[3], contentHash: run.record.start[2], seed: run.record.start[8],
        reviewed: run.item.receipt.review === "reviewed", outcome: grade.outcome, ttrTicks: grade.measures.ttrTicks,
        firstUpdateTicks: grade.measures.firstUpdateMs === null ? null : Math.floor(grade.measures.firstUpdateMs / TICK_MS), verifiedCause: grade.verifiedCause,
        tick: branch.head.tick, finishedAt: this.deps.now(),
      }));
      for (const r of records) this.practice.set(r.key, r);
      run.pendingPractice.push(...records);
    }
    const meta = run.meta.get(branchId);
    if (meta !== undefined && meta.state !== "conflict") meta.state = this.durableDevice ? "saving" : "session-only";
    this.schedule(run.record.runId);
    this.publish();
    return receipt;
  }

  /**
   * The consented Daily submission of a finished, unexposed first attempt (03 §5 "Entry and
   * consent"). Built from the root branch's accepted inputs and the local first-attempt ledger;
   * nothing leaves the device until the caller submits these exact bytes.
   */
  dailyAttempt(branchId: string, requestId: string): { readonly bytes: Uint8Array; readonly envelope: AttemptEnvelope; readonly cohort: CohortTuple } | { readonly ineligible: string } {
    const run = this.runOfBranch(branchId);
    const branch = run?.session.branches.get(branchId);
    if (run === undefined || branch === undefined) return { ineligible: "This branch is not open in this tab." };
    const start = run.record.start;
    const date = start[12];
    if (run.record.mode !== "daily" || date === null) return { ineligible: "Only a standard Daily attempt can be submitted; practice runs compare locally." };
    if (branch.parent !== null) return { ineligible: "A fork is practice. Only the original unbranched first attempt can be submitted." };
    if (branch.head.state.terminal === null) return { ineligible: "Finish the run first. An unfinished attempt keeps its local measures." };
    const ledger = dailyLedger(this.practice, date, start[9]);
    const firstAttempt = ledger !== undefined && ledger.firstRunId === run.record.runId;
    if (!firstAttempt) return { ineligible: `This is not the first ${start[9] === "ops" ? "OpsArena" : "TalkTrack"} Daily attempt recorded on this device for ${date}.` };
    if (ledger.exposed) return { ineligible: "An alternate future or reference play was seen before this attempt finished." };
    try {
      const replay = replayAttempt(run.session.compiled, start, branch.rows);
      const envelope: AttemptEnvelope = {
        format: ATTEMPT_FORMAT, version: ATTEMPT_VERSION, requestId, start: attemptStart(start),
        rows: branch.rows.map((r) => [r.index, r.issueTick, r.verb, r.args] as const),
        boundary: { index: branch.rows.length, digest: branch.head.digest }, claimed: replay.digest,
        facts: { firstAttempt: true, exposure: [] },
      };
      return { bytes: encodeAttempt(envelope), envelope, cohort: cohortTuple(envelope.start) };
    } catch (error) {
      if (error instanceof AttemptError) return { ineligible: error.message };
      if (error instanceof EngineFault) return { ineligible: `This run cannot be replayed for verification: ${error.message}` };
      throw error;
    }
  }

  /** Fork a new branch from an indexed boundary of an existing one. */
  fork(branchId: string, expectedHead: string, cursor: Cursor, requestId: string): CommandResponse {
    const run = this.runOfBranch(branchId);
    if (run === undefined) return this.rejection(requestId, "unknownBranch", "This branch is not open in this tab.");
    const newBranchId = this.deps.newId();
    const out = this.gateway.fork(run.session, branchId, expectedHead, cursor, newBranchId, requestId);
    if (!out.response.ok) {
      this.announce(`Not accepted: ${out.response.message}`);
      this.publish();
      return out.response;
    }
    if (out.duplicate) return out.response;
    run.session = out.session;
    const name = nextBranchName(run.meta);
    run.meta.set(out.response.branchId, { name, durable: null, state: this.durableDevice ? "saving" : "session-only", conflictHead: null, lost: null });
    this.branchRun.set(out.response.branchId, run.record.runId);
    if (run.record.mode === "daily") {
      const records = exposureRecords(this.practice, run.record.start[2], run.record.start[8], "fork", this.deps.now(), [{ runId: run.record.runId, seed: run.record.start[8] }]);
      for (const r of records) this.practice.set(r.key, r);
      run.pendingPractice.push(...records);
    }
    this.announce(`${name} created from decision ${String(cursor[0])}.`);
    this.schedule(run.record.runId);
    this.publish();
    return out.response;
  }

  /** Fork the prestate of decision n (prefix n−1, 04 §8 "Selecting decision n means before input n"). */
  forkBefore(branchId: string, expectedHead: string, decision: number, requestId: string): CommandResponse {
    const branch = this.runOfBranch(branchId)?.session.branches.get(branchId);
    const at = branch === undefined ? undefined : lastAt(branch.boundaries, decision - 1);
    if (at === undefined) return this.rejection(requestId, "badCursor", `Decision ${String(decision)} is not on this branch.`);
    return this.fork(branchId, expectedHead, at.cursor, requestId);
  }

  private rejection(requestId: string, code: Rejection["code"], textValue: string): Rejection {
    return { ok: false, requestId, code, message: textValue, remainingTicks: null, details: {} };
  }

  /** Record known exposure (a reference play is a solution) before it is shown. */
  async recordExposure(item: CatalogueItem, startId: string): Promise<void> {
    const seed = item.starts.find((s) => s.id === startId)?.seed;
    if (seed === undefined) return;
    const dailyRuns = [...this.index.runs, ...[...this.live.values()].map((r) => r.record)].filter((r) => r.start[12] !== null).map((r) => ({ runId: r.runId, seed: r.start[8] }));
    const records = exposureRecords(this.practice, item.contentHash, seed, "reference-play", this.deps.now(), dailyRuns);
    if (records.length === 0) return;
    for (const r of records) this.practice.set(r.key, r);
    if (this.target() !== "none") {
      try {
        await this.device.putPractice(records);
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        this.enterSessionOnly(error, true);
      }
    }
    this.announce("Reference play revealed. This case and seed are marked as seen on this device.");
    this.publish();
  }

  // ------------------------------------------------------------ persistence

  /**
   * Queue a device commit. Durability, checkpoint hashing and the transaction run after the host
   * yields (04 §8 frame budget: disk and hashing stay off the accepted input's critical path), so
   * the head and its usable controls render first; "Saved on device" still waits for the commit.
   */
  private schedule(runId: string): void {
    const after = this.queue.then(() => undefined, (error: unknown) => {
      this.announce(`Saving stopped unexpectedly: ${message(error)}`);
    });
    this.queue = after.then(() => this.deps.yieldForDisk()).then(() => this.flush(runId));
  }

  /** Resolves when every scheduled commit has finished (for tests and navigation guards). */
  settled(): Promise<void> {
    return this.queue;
  }

  private planFor(run: LiveRun, branch: Branch, meta: Meta): CommitPlan {
    const decisions: DecisionRecord[] = [];
    for (let k = 1; k < branch.prefixes.length; k += 1) {
      const prefix = branch.prefixes[k];
      if (prefix === undefined || run.durablePrefixes.has(prefix)) continue;
      const d = run.decisions.get(prefix);
      if (d === undefined) throw new StorageError("corrupt", `decision ${String(k)} has no journal record in memory`);
      decisions.push(d);
    }
    const checkpoints: CheckpointRecord[] = [];
    const want = new Map<string, { b: Boundary; kind: CheckpointKind }>();
    const first = branch.boundaries[0];
    if (first !== undefined) want.set(first.digest, { b: first, kind: "start" });
    for (let i = CHECKPOINT_EVERY; i <= branch.head.cursor[0]; i += CHECKPOINT_EVERY) {
      let at: Boundary | undefined;
      for (const b of branch.boundaries) if (b.cursor[0] === i) at = b;
      if (at !== undefined && !want.has(at.digest)) want.set(at.digest, { b: at, kind: "every-32" });
    }
    if (!want.has(branch.head.digest)) want.set(branch.head.digest, { b: branch.head, kind: "head" });
    for (const [digestValue, { b, kind }] of want) {
      if (!run.durableCheckpoints.has(digestValue)) checkpoints.push(checkpointOf(run.record.runId, b, kind));
    }
    // Keep head checkpoints for this head and its prior generation; drop the older head checkpoint unless another branch holds it.
    const drop: string[] = [];
    const older = meta.durable;
    if (older !== null) {
      const priorRecord = this.index.branches.find((b) => b.branchId === branch.branchId)?.prior ?? null;
      const keep = new Set<string>([branch.head.digest, older.digest]);
      for (const [id, other] of run.session.branches) if (id !== branch.branchId) keep.add(other.head.digest);
      for (const m of run.meta.values()) if (m.durable !== null) keep.add(m.durable.digest);
      if (priorRecord !== null && !keep.has(priorRecord.digest) && !want.has(priorRecord.digest)) {
        // Start and every-32 checkpoints stay; only a superseded head checkpoint goes.
        if (priorRecord.index % CHECKPOINT_EVERY !== 0) drop.push(priorRecord.digest);
      }
    }
    const record: BranchRecord = {
      format: 1, branchId: branch.branchId, runId: run.record.runId, name: meta.name, parent: branch.parent,
      head: headRef(branch.head), prior: meta.durable, generation: (this.index.branches.find((b) => b.branchId === branch.branchId)?.generation ?? 0) + 1, updatedAt: this.deps.now(),
    };
    run.record = { ...run.record, updatedAt: record.updatedAt };
    return { runId: run.record.runId, run: run.record, branchId: branch.branchId, expectedHead: meta.durable?.digest ?? null, branch: record, decisions, checkpoints, dropCheckpoints: drop, practice: run.pendingPractice };
  }

  private async flush(runId: string): Promise<void> {
    const run = this.liveRun(runId);
    if (run === undefined) return;
    if (this.target() === "none") {
      this.markSessionOnly(run);
      this.publish();
      return;
    }
    for (const [branchId, branch] of run.session.branches) {
      const meta = run.meta.get(branchId);
      if (meta === undefined || meta.state === "conflict") continue;
      if (meta.durable?.digest === branch.head.digest && run.pendingPractice.length === 0 && meta.renamed !== true) continue;
      const plan = this.planFor(run, branch, meta);
      try {
        await this.device.commit(plan);
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        if (error.code === "conflict") {
          meta.state = "conflict";
          meta.conflictHead = error.currentHead;
          this.announce("This branch moved in another tab. Your decision is kept here: reload the saved branch or keep yours as a new branch.");
          continue;
        }
        this.enterSessionOnly(error, true);
        this.markSessionOnly(run);
        this.publish();
        return;
      }
      for (const d of plan.decisions) run.durablePrefixes.add(d.prefix);
      for (const c of plan.checkpoints) run.durableCheckpoints.add(c.boundary);
      for (const c of plan.dropCheckpoints) run.durableCheckpoints.delete(c);
      run.pendingPractice = run.pendingPractice.filter((p) => !plan.practice.includes(p));
      meta.durable = plan.branch.head;
      if (meta.name === plan.branch.name) meta.renamed = false;
      meta.lost = meta.state === "last-intact" ? meta.lost : null;
      const current = run.session.branches.get(branchId);
      meta.state = !this.durableDevice ? "session-only" : current !== undefined && current.head.digest === plan.branch.head.digest ? "saved" : "saving";
      this.upsertIndex(plan.run, plan.branch);
    }
    if (this.durableDevice) {
      try {
        await this.refreshEstimate();
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        this.enterSessionOnly(error, true);
      }
    }
    this.publish();
  }

  private upsertIndex(run: RunRecord, branch: BranchRecord): void {
    this.index = {
      runs: [...this.index.runs.filter((r) => r.runId !== run.runId), run],
      branches: [...this.index.branches.filter((b) => b.branchId !== branch.branchId), branch],
      problems: this.index.problems,
    };
  }

  /** Explicit "Retry saving": reopen device storage if needed and write every unsaved head. */
  async retrySaving(): Promise<boolean> {
    await this.open();
    if (!this.durableDevice && this.device.kind === "memory") {
      const memory = this.device;
      try {
        this.device = await this.deps.openDevice();
        // Imported scenarios and practice records held in memory move with the runs.
        const content = await memory.listContent();
        const practice = await memory.listPractice();
        await this.device.putContent(content.records, []);
        await this.device.putPractice(practice.records);
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        this.device = memory;
        this.reason = storageReason(error);
        this.announce("Saving is still unavailable. Session only · export before closing.");
        this.publish();
        return false;
      }
      // No run from this tab is on the new device yet.
      for (const run of this.live.values()) {
        run.durablePrefixes.clear();
        run.durableCheckpoints.clear();
        for (const meta of run.meta.values()) meta.durable = null;
      }
      this.index = { runs: [], branches: [], problems: [] };
    }
    this.mode = "device";
    this.reason = null;
    this.durableDevice = true;
    this.failureAnnounced = false;
    for (const run of this.live.values()) for (const meta of run.meta.values()) if (meta.state === "session-only") meta.state = "saving";
    for (const runId of this.live.keys()) this.schedule(runId);
    await this.settled();
    const ok = this.mode === "device";
    if (ok) {
      await this.readDevice();
      this.announce("Saved on device again.");
    }
    this.publish();
    return ok;
  }

  /** Conflict: discard this tab's unsaved decisions on the branch and load the saved one. */
  async reloadSaved(runId: string): Promise<Entered | null> {
    await this.settled();
    this.dropLive(runId);
    await this.readDevice();
    return this.openRun(runId);
  }

  /** Conflict: keep this tab's proposal as a separate branch from the last common saved boundary. */
  async keepAsBranch(branchId: string): Promise<Entered | null> {
    const run = this.runOfBranch(branchId);
    const meta = run?.meta.get(branchId);
    const branch = run?.session.branches.get(branchId);
    if (run === undefined || meta === undefined || branch === undefined) return null;
    const newId = this.deps.newId();
    const copy: Branch = { ...branch, branchId: newId, parent: meta.durable === null ? branch.parent : { branchId, cursor: meta.durable.cursor } };
    const branches = new Map(run.session.branches);
    branches.set(newId, copy);
    run.session = { ...run.session, branches };
    const name = nextBranchName(run.meta);
    run.meta.set(newId, { name, durable: null, state: "saving", conflictHead: null, lost: null });
    this.branchRun.set(newId, run.record.runId);
    // Re-key this tab's unsaved decisions to the new branch for its receipt sidecar.
    for (const [prefix, d] of run.decisions) if (!run.durablePrefixes.has(prefix) && d.branchId === branchId) run.decisions.set(prefix, { ...d, branchId: newId });
    // The original branch reverts to what is saved; drop it from memory so it reloads from the device.
    const withoutOld = new Map(run.session.branches);
    withoutOld.delete(branchId);
    run.session = { ...run.session, branches: withoutOld };
    run.meta.delete(branchId);
    this.schedule(run.record.runId);
    await this.settled();
    const runId = run.record.runId;
    this.dropLive(runId);
    await this.readDevice();
    const reopened = await this.openRun(runId);
    this.announce(`Your decision is kept as ${name}.`);
    this.publish();
    return reopened === null ? null : { runId, branchId: newId, index: copy.head.cursor[0] };
  }

  private dropLive(runId: string): void {
    const run = this.live.get(runId);
    if (run === undefined) return;
    for (const id of run.session.branches.keys()) this.branchRun.delete(id);
    this.live.delete(runId);
  }

  /** Delete one run from this device. The UI offers Export replay first. */
  async deleteRun(runId: string): Promise<void> {
    await this.device.deleteRun(runId);
    this.dropLive(runId);
    this.index = { runs: this.index.runs.filter((r) => r.runId !== runId), branches: this.index.branches.filter((b) => b.runId !== runId), problems: this.index.problems };
    await this.refreshEstimate();
    this.announce("Run deleted from this device.");
    this.publish();
  }

  /** Remove regenerable every-32 checkpoints (replay rebuilds them). */
  async freeSpace(): Promise<number> {
    const removed = await this.device.pruneCheckpoints();
    for (const run of this.live.values()) run.durableCheckpoints.clear();
    await this.refreshEstimate();
    this.announce(`${String(removed)} regenerable checkpoints removed.`);
    this.publish();
    return removed;
  }

  // ------------------------------------------------------------ restore

  /** Open a branch by ID: live in this tab, or restored and verified from the device. */
  async openBranch(branchId: string): Promise<Entered | null> {
    await this.open();
    const live = this.runOfBranch(branchId);
    const head = live?.session.branches.get(branchId)?.head;
    if (live !== undefined && head !== undefined) return { runId: live.record.runId, branchId, index: head.cursor[0] };
    const record = this.index.branches.find((b) => b.branchId === branchId);
    if (record === undefined) {
      this.recoveries.set(branchId, { branchId, reason: "This run is not saved on this device. It may have been cleared, or it was saved in another browser." });
      this.publish();
      return null;
    }
    const opened = await this.openRun(record.runId);
    if (opened === null) return null;
    const restored = this.live.get(record.runId)?.session.branches.get(branchId);
    if (restored === undefined) return null;
    return { runId: record.runId, branchId, index: restored.head.cursor[0] };
  }

  /** Restore a whole run: verify every branch's chain and checkpoints by replay from zero. */
  async openRun(runId: string): Promise<Entered | null> {
    const existing = this.live.get(runId);
    if (existing !== undefined) {
      const first = [...existing.session.branches.values()][0];
      return first === undefined ? null : { runId, branchId: first.branchId, index: first.head.cursor[0] };
    }
    let loaded: LoadedRun | null;
    try {
      loaded = await this.device.loadRun(runId);
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      this.recoveries.set(runId, { branchId: runId, reason: storageReason(error) });
      this.publish();
      return null;
    }
    if (loaded === null) return null;
    const item = this.itemByHash(loaded.run.start[2]);
    if (item === undefined) {
      for (const b of loaded.branches) this.recoveries.set(b.branchId, { branchId: b.branchId, reason: `This run needs scenario ${loaded.run.start[0]} revision ${loaded.run.start[1]} (content ${loaded.run.start[2].slice(0, 12)}), which is not installed. Import the matching scenario file.` });
      this.publish();
      return null;
    }
    const restored = restoreRun(item, loaded);
    for (const failed of restored.failed) this.recoveries.set(failed.branchId, failed);
    if (restored.branches.size === 0) {
      this.publish();
      return null;
    }
    const meta = new Map<string, Meta>();
    for (const [id, r] of restored.branches) {
      meta.set(id, { name: r.record.name, durable: r.headRef, state: r.lost === null ? (this.durableDevice ? "saved" : "session-only") : "last-intact", conflictHead: null, lost: r.lost });
      this.recoveries.delete(id);
    }
    const session: Session = { compiled: item.compiled, start: loaded.run.start, rootId: runId, branches: new Map([...restored.branches].map(([id, r]) => [id, r.branch])), receipts: restored.receipts };
    const run: LiveRun = {
      record: loaded.run, item, session, meta, decisions: new Map(loaded.decisions.map((d) => [d.prefix, d])),
      durablePrefixes: new Set(loaded.decisions.map((d) => d.prefix)), durableCheckpoints: new Set(loaded.checkpoints.map((c) => c.boundary)), pendingPractice: [],
    };
    this.live.set(runId, run);
    for (const id of restored.branches.keys()) this.branchRun.set(id, runId);
    const lostAny = [...restored.branches.values()].find((r) => r.lost !== null);
    if (lostAny !== undefined) this.announce(`Opened the last intact save. ${lostAny.lost ?? ""}`);
    this.publish();
    const first = [...restored.branches.values()][0];
    return first === undefined ? null : { runId, branchId: first.branch.branchId, index: first.branch.head.cursor[0] };
  }

  // ------------------------------------------------------------ export

  /** The entire accepted tree of one run, from memory, as a `.branchlab-replay.json` file. */
  async exportRun(runId: string): Promise<ExportFile | null> {
    if (!this.live.has(runId)) await this.openRun(runId);
    const run = this.live.get(runId);
    if (run === undefined) return null;
    const branches = [...run.session.branches.values()];
    const latest = branches.reduce<Branch | undefined>((best, b) => (best === undefined || b.head.tick > best.head.tick ? b : best), undefined);
    const projection = latest === undefined ? null : this.projection(run, latest.head);
    const bundled = this.deps.catalogue.items.some((i) => i.contentHash === run.item.contentHash);
    const bytes = encodeTree({
      rootId: run.record.runId,
      start: run.record.start,
      branches: branches.map((b) => ({
        branchId: b.branchId,
        name: run.meta.get(b.branchId)?.name ?? b.branchId,
        parent: b.parent,
        boundary: { index: b.head.cursor[0], cursor: b.head.cursor, tick: b.head.tick, kind: boundaryKind(b), digest: b.head.digest },
        rows: b.rows,
      })),
      summary: {
        incident: run.item.compiled.doc.incidentId,
        scenario: `${run.item.scenarioId} revision ${run.item.scenarioVersion}`,
        seat: run.record.start[9],
        seed: run.record.start[8],
        tick: latest?.head.tick ?? 0,
        outcome: projection?.outcome ?? "in-progress",
        openWork: projection === null ? 0 : projection.duties.filter((d) => d.open).length + projection.promises.filter((p) => p.state === "open").length,
        branches: branches.length,
      },
      scenarioSnapshot: bundled ? null : { contentHash: run.item.contentHash, text: run.item.text },
    });
    const seatName = run.record.start[9] === "ops" ? "opsarena" : "talktrack";
    return { name: `${run.item.scenarioId}-${seatName}-seed${run.record.start[8]}-${run.record.runId.slice(0, 8)}${REPLAY_FILE_SUFFIX}`, bytes, type: "application/json" };
  }

  exportScenario(item: CatalogueItem): ExportFile {
    return { name: scenarioFileName(item.scenarioId), bytes: encodeUtf8(item.text), type: "application/json" };
  }

  exportPack(items: readonly CatalogueItem[]): ExportFile {
    return { name: `branchlab-scenarios${".branchlab-pack.json"}`, bytes: encodePack(items.map((i) => i.text)), type: "application/json" };
  }

  // ------------------------------------------------------------ debrief, rename and shared moments (M8)

  /** Seat inputs of a branch path with their accepted request IDs and costs (the feed's `inputs`). */
  private inputsOf(run: LiveRun, branch: Branch): FeedInput[] {
    return branch.rows.map((r, i) => {
      const record = run.decisions.get(branch.prefixes[i + 1] ?? "");
      return { index: r.index, tick: r.issueTick, verb: r.verb, requestId: record?.requestId ?? null, cost: record?.cost ?? 0 };
    });
  }

  private names(run: LiveRun): Map<string, string> {
    return new Map([...run.meta].map(([id, m]) => [id, m.name]));
  }

  /** Local practice measures for an incident and seat (AC-26). */
  practiceOf(seat: Seat, incidentId: string): PracticeSummary {
    return practiceSummary(this.practice, seat, incidentId);
  }

  /**
   * Engine host data for the lazily loaded debrief (`debrief.ts`): the live session of the run with
   * its indexed boundary handles, branch names, inputs and the local practice summary.
   */
  debriefSource(branchId: string): {
    readonly runId: string; readonly session: Session; readonly names: ReadonlyMap<string, string>; readonly startId: string; readonly reviewed: boolean;
    readonly practice: PracticeSummary; readonly inputsOf: (b: Branch) => readonly FeedInput[];
  } | null {
    const run = this.runOfBranch(branchId);
    if (run === undefined) return null;
    return {
      runId: run.record.runId, session: run.session, names: this.names(run), startId: run.record.startId, reviewed: run.item.receipt.review === "reviewed",
      practice: this.practiceOf(run.record.start[9], run.record.start[3]), inputsOf: (b) => this.inputsOf(run, b),
    };
  }

  /** Rename a branch (presentation only; identity and digests are unchanged). Saved like any branch change. */
  rename(branchId: string, name: string): { readonly ok: true } | { readonly ok: false; readonly reason: string } {
    const run = this.runOfBranch(branchId);
    const meta = run?.meta.get(branchId);
    if (run === undefined || meta === undefined) return { ok: false, reason: "This branch is not open in this tab." };
    const clean = name.trim();
    if (clean.length === 0 || clean.length > 60) return { ok: false, reason: "A branch name has 1 to 60 characters." };
    if (clean === meta.name) return { ok: true };
    meta.name = clean;
    meta.renamed = true;
    if (meta.state !== "conflict") meta.state = this.durableDevice ? "saving" : "session-only";
    this.announce(`Branch renamed to ${clean}.`);
    this.schedule(run.record.runId);
    this.publish();
    return { ok: true };
  }

  /** The capsule of a boundary: the sender's summary as of that moment, from the engine grade. */
  private capsuleFor(run: LiveRun, b: Boundary, kind: "start" | "predecision" | "tick" | "endpoint"): Capsule {
    const c = run.item.compiled;
    const grade = evaluateRun(c, b.state);
    const projection = this.projection(run, b);
    const seat = run.record.start[9];
    const label = (id: string): string => c.entities.get(id)?.label ?? c.populations.get(id)?.label ?? id;
    const open: CapsuleOpenItem[] = [];
    for (const d of projection.duties) if (d.open) open.push({ kind: "duty", what: label(d.id).slice(0, 64), owner: d.acknowledged ? (label(c.duties.find((x) => x.id === d.id)?.owner ?? d.id)).slice(0, 64) : null, due: d.dueTick });
    for (const pr of projection.promises) if (pr.state === "pending") open.push({ kind: "promise", what: `${pr.kind} to ${label(pr.recipient)}`.slice(0, 64), owner: label(pr.owner).slice(0, 64), due: pr.due });
    const blast = grade.measures.blast.find(([, , n]) => n > 0) ?? grade.measures.blast[0];
    const title = run.item.compiled.doc.incidentId;
    const failed = grade.measures.failedOrders;
    const offers = grade.measures.featureOffers;
    const cost = offers > 0 ? `${String(offers)} offers without the feature` : failed > 0 ? `${String(failed)} distinct failed orders` : grade.missed > 0 ? `${String(grade.missed)} missed promises` : grade.measures.outstanding > 0 ? `${String(grade.measures.outstanding)} orders outstanding` : null;
    return makeCapsule({
      incident: title.length > 96 ? run.item.scenarioId : title, scenarioId: run.item.scenarioId, scenarioVersion: run.item.scenarioVersion, seat, seed: run.record.start[8],
      edition: run.item.contentHash.slice(0, 12), tick: b.tick, kind, decision: b.cursor[0], outcome: grade.outcome,
      time: seat === "ops" ? grade.measures.ttrTicks : grade.measures.firstUpdateMs === null ? null : Math.floor(grade.measures.firstUpdateMs / TICK_MS),
      blast: blast === undefined ? null : { count: blast[2], unit: blast[1].slice(0, 16), label: label(blast[0]).slice(0, 64) },
      cost, digest: b.digest, target: seat === "ops" ? "#/seat/opsarena" : "#/seat/talktrack",
    }, open);
  }

  private findHandle(branch: Branch, cursor: Cursor): Boundary | undefined {
    for (let p = branch.boundaries.length - 1; p >= 0; p -= 1) {
      const x = branch.boundaries[p];
      if (x !== undefined && x.cursor[0] === cursor[0] && x.cursor[1] === cursor[1]) return x;
    }
    return undefined;
  }

  /**
   * Export one moment: kind "original" shares a branch path to a boundary for "Play a copy"; kind
   * "return" carries a forked copy back with the ancestor boundary it forked from (04 §8).
   */
  exportMoment(branchId: string, kind: MomentKind, cursor: Cursor | null = null): ExportFile | { readonly error: string } {
    const run = this.runOfBranch(branchId);
    const branch = run?.session.branches.get(branchId);
    if (run === undefined || branch === undefined) return { error: "This branch is not open in this tab." };
    const at = cursor === null ? branch.head : this.findHandle(branch, cursor);
    if (at === undefined) return { error: "That moment is not an indexed boundary of this branch." };
    let ancestor: { index: number; cursor: Cursor; tick: number; digest: string } | null = null;
    if (kind === "return") {
      if (branch.parent === null) return { error: "Only a forked copy can be returned. Fork first, then return the fork." };
      const fork = this.findHandle(branch, branch.parent.cursor);
      if (fork === undefined) return { error: "The fork boundary of this copy is not indexed." };
      ancestor = { index: fork.cursor[0], cursor: fork.cursor, tick: fork.tick, digest: fork.digest };
    }
    const boundaryKind = at.cursor[0] === 0 && at.cursor[1] === 0 ? "start" : at === branch.head ? "endpoint" : at.state.active !== null ? "tick" : "predecision";
    const bytes = encodeMoment({
      kind, rootId: run.record.runId, branchId, start: run.record.start,
      boundary: { index: at.cursor[0], cursor: at.cursor, tick: at.tick, kind: boundaryKind, digest: at.digest },
      rows: branch.rows.slice(0, at.cursor[0]), ancestor, capsule: this.capsuleFor(run, at, boundaryKind),
    });
    const seatName = run.record.start[9] === "ops" ? "opsarena" : "talktrack";
    const tag = kind === "return" ? "return" : "moment";
    return { name: `${run.item.scenarioId}-${seatName}-seed${run.record.start[8]}-${tag}-${at.digest.slice(0, 8)}${REPLAY_FILE_SUFFIX}`, bytes, type: "application/json" };
  }

  /**
   * Verify a moment by replay from zero against an installed edition: start, every prefix, the
   * declared boundary and, for a return, the ancestor boundary. Returns the replayed path.
   */
  verifyMoment(moment: DecodedMoment): { readonly ok: true; readonly item: CatalogueItem; readonly branch: Branch } | { readonly ok: false; readonly reason: string; readonly missing: "edition" | "scenario" | "replay" } {
    if (moment.start[4] !== ENGINE_VERSION || moment.start[5] !== RULES_DIGEST) {
      return { ok: false, missing: "edition", reason: `This moment pins engine ${moment.start[4]} with rules ${moment.start[5].slice(0, 12)}; this edition runs engine ${ENGINE_VERSION} (${RULES_DIGEST.slice(0, 12)}).` };
    }
    const item = this.itemByHash(moment.start[2]);
    if (item === undefined) return { ok: false, missing: "scenario", reason: `This moment needs scenario ${moment.start[0]} revision ${moment.start[1]} (content ${moment.start[2].slice(0, 12)}), which is not installed here.` };
    const rows = journalRows(moment.rows);
    let replay;
    try {
      replay = replayRows(item.compiled, moment.start, rows, { target: moment.boundary.cursor, index: true });
    } catch (error) {
      if (error instanceof EngineFault) return { ok: false, missing: "replay", reason: `The shared decisions cannot be replayed: ${error.message}` };
      throw error;
    }
    const end = replay.boundaries.find((x) => x.cursor[0] === moment.boundary.cursor[0] && x.cursor[1] === moment.boundary.cursor[1]);
    if (end === undefined || end.digest !== moment.boundary.digest || end.tick !== moment.boundary.tick) return { ok: false, missing: "replay", reason: "Replay does not reproduce the shared boundary." };
    for (let k = 0; k < moment.prefixes.length; k += 1) if (replay.prefixes[k] !== moment.prefixes[k]) return { ok: false, missing: "replay", reason: `Prefix ${String(k)} differs on replay.` };
    if (moment.ancestor !== null) {
      const anc = moment.ancestor;
      const found = replay.boundaries.find((x) => x.cursor[0] === anc.cursor[0] && x.cursor[1] === anc.cursor[1]);
      if (found === undefined || found.digest !== anc.digest) return { ok: false, missing: "replay", reason: "The return's common ancestor does not replay to the declared boundary." };
    }
    const boundaries = replay.boundaries.slice(0, replay.boundaries.indexOf(end) + 1);
    return { ok: true, item, branch: { rootId: moment.rootId, branchId: moment.branchId, parent: null, rows, prefixes: replay.prefixes, boundaries, head: end } };
  }

  /** Add a verified branch to a live run and save it through the normal commit path. */
  private attach(run: LiveRun, branch: Branch, name: string, requestTag: string): void {
    const branches = new Map(run.session.branches);
    branches.set(branch.branchId, branch);
    run.session = { ...run.session, branches };
    branch.rows.forEach((r, k) => {
      const prefix = branch.prefixes[k + 1] ?? "";
      if (run.decisions.has(prefix)) return;
      const after = lastAt(branch.boundaries, r.index);
      const before = k === 0 ? branch.boundaries[0] : lastAt(branch.boundaries, r.index - 1);
      run.decisions.set(prefix, {
        format: 1, runId: run.record.runId, prefix, parentPrefix: branch.prefixes[k] ?? "", index: r.index, issueTick: r.issueTick, verb: r.verb, args: r.args,
        requestId: `${requestTag}-${String(r.index)}`, branchId: branch.branchId, expectedHead: before?.digest ?? branch.head.digest, head: after?.digest ?? branch.head.digest,
        cursor: after?.cursor ?? branch.head.cursor, tick: after?.tick ?? branch.head.tick, cost: Math.max(0, (after?.tick ?? r.issueTick) - r.issueTick),
        events: Math.max(0, (after?.state.events.length ?? 0) - (before?.state.events.length ?? 0)),
      });
    });
    run.meta.set(branch.branchId, { name, durable: null, state: this.durableDevice ? "saving" : "session-only", conflictHead: null, lost: null });
    this.branchRun.set(branch.branchId, run.record.runId);
  }

  private async rememberImport(identity: string, target: string): Promise<void> {
    if (this.target() === "none") return;
    try {
      await this.device.putContent([], [{ format: 1, key: identity, kind: "moment", target, importedAt: this.deps.now() }]);
    } catch (error) {
      if (!(error instanceof StorageError)) throw error;
      this.enterSessionOnly(error, true);
    }
  }

  /**
   * Import a shared moment. An original opens a copy: a "Shared moment" root at the sender's
   * boundary and an owned child "Your copy" forked from it, under the sender's root ID so a return
   * can name its ancestor. A return attaches once to the local branch owning its ancestor; without
   * that root or ancestor it becomes a separate, labelled detached history.
   */
  private async importMoment(moment: DecodedMoment, onProgress: (text: string) => void): Promise<ImportOutcome> {
    onProgress("Verifying shared decisions");
    await this.deps.yieldToHost();
    const verified = this.verifyMoment(moment);
    if (!verified.ok) return { ok: false, reason: verified.reason };
    const { item, branch: replayed } = verified;
    const previous = await this.device.getImport(moment.identity).catch((error: unknown) => {
      if (error instanceof StorageError) return null;
      throw error;
    });
    if (!this.live.has(moment.rootId) && this.index.runs.some((r) => r.runId === moment.rootId)) await this.openRun(moment.rootId);
    const local = this.live.get(moment.rootId);
    if (previous !== null) {
      const opened = await this.openBranch(previous.target);
      if (opened !== null) {
        this.announce("Already on this device. The existing branch is selected.");
        this.publish();
        return { ok: true, kind: "tree", runId: opened.runId, branchId: opened.branchId, index: opened.index, duplicate: true, saved: this.durableDevice, moment: moment.kind === "return" ? "return" : "copy" };
      }
    }
    if (local !== undefined && local.record.start[2] === moment.start[2]) {
      // Same root here: a duplicate return or the sender's own link.
      const sameHead = [...local.session.branches.values()].find((b) => b.head.digest === moment.boundary.digest && (moment.ancestor === null || (b.parent !== null && b.parent.cursor[0] === moment.ancestor.cursor[0] && b.parent.cursor[1] === moment.ancestor.cursor[1])));
      if (sameHead !== undefined) {
        this.announce("Already on this device. The existing branch is selected.");
        this.publish();
        return { ok: true, kind: "tree", runId: local.record.runId, branchId: sameHead.branchId, index: sameHead.head.cursor[0], duplicate: true, saved: this.durableDevice, moment: moment.kind === "return" ? "return" : "copy" };
      }
      if (moment.kind === "return" && moment.ancestor !== null) {
        const anc = moment.ancestor;
        const owner = [...local.session.branches.values()].find((b) => this.findHandle(b, anc.cursor)?.digest === anc.digest);
        if (owner !== undefined) {
          const branchId = this.deps.newId();
          const attached: Branch = { ...replayed, rootId: local.record.runId, branchId, parent: { branchId: owner.branchId, cursor: anc.cursor } };
          const name = `Return · ${nextBranchName(local.meta)}`;
          this.attach(local, attached, name, `return-${moment.identity.slice(0, 12)}`);
          await this.rememberImport(moment.identity, branchId);
          this.announce(`Returned fork attached as ${name}, from ${local.meta.get(owner.branchId)?.name ?? "the original"} at the shared boundary.`);
          this.schedule(local.record.runId);
          await this.settled();
          this.publish();
          return { ok: true, kind: "tree", runId: local.record.runId, branchId, index: attached.head.cursor[0], duplicate: false, saved: this.durableDevice, moment: "return" };
        }
      }
      if (moment.kind === "original") {
        const sender = [...local.session.branches.values()].find((b) => this.findHandle(b, moment.boundary.cursor)?.digest === moment.boundary.digest);
        if (sender !== undefined) {
          this.announce("This moment is from a run on this device. Its branch is selected.");
          this.publish();
          return { ok: true, kind: "tree", runId: local.record.runId, branchId: sender.branchId, index: sender.head.cursor[0], duplicate: true, saved: this.durableDevice, moment: "copy" };
        }
      }
    }
    // A fresh run: a copy of an original, or a detached return whose ancestry is not here.
    const detached = moment.kind === "return";
    const runId = detached || local !== undefined ? this.deps.newId() : moment.rootId;
    const now = this.deps.now();
    const record: RunRecord = { format: 1, runId, start: moment.start, startId: startIdFor(item, moment.start[8]), mode: moment.start[12] === null ? "standard" : "practice", origin: "imported", createdAt: now, updatedAt: now };
    const rootId = this.deps.newId();
    const root: Branch = { ...replayed, rootId: runId, branchId: rootId, parent: null };
    const live: LiveRun = {
      record, item, session: { compiled: item.compiled, start: moment.start, rootId: runId, branches: new Map(), receipts: new Map() }, meta: new Map(),
      decisions: new Map(), durablePrefixes: new Set(), durableCheckpoints: new Set(), pendingPractice: [],
    };
    this.live.set(runId, live);
    this.attach(live, root, detached ? "Detached return" : "Shared moment", `moment-${moment.identity.slice(0, 12)}`);
    let open = root;
    if (!detached) {
      const copyId = this.deps.newId();
      open = { ...root, branchId: copyId, parent: { branchId: rootId, cursor: root.head.cursor } };
      this.attach(live, open, "Your copy", `copy-${moment.identity.slice(0, 12)}`);
    }
    await this.rememberImport(moment.identity, open.branchId);
    this.announce(detached
      ? "Detached history: this device has no run with the return's common ancestor, so no decision-caused comparison is offered."
      : "Shared moment verified. Your copy is a new branch; the sender’s original is never changed.");
    this.schedule(runId);
    await this.settled();
    this.publish();
    return { ok: true, kind: "tree", runId, branchId: open.branchId, index: open.head.cursor[0], duplicate: false, saved: this.durableDevice, moment: detached ? "detached" : "copy" };
  }

  /** Decode a `#/r/` or file moment for the S6 reader without changing anything. */
  readMoment(bytes: Uint8Array): { readonly moment: DecodedMoment; readonly verified: ReturnType<SessionStore["verifyMoment"]>; readonly chronology: readonly { readonly tick: number; readonly label: string }[] } | { readonly error: string } {
    let moment: DecodedMoment;
    try {
      moment = decodeMoment(trimmed(bytes));
    } catch (error) {
      if (error instanceof PortableError) return { error: `Shared moment rejected (${error.code}) at ${error.path}: ${error.message.slice(error.path.length + 2)}` };
      throw error;
    }
    const verified = this.verifyMoment(moment);
    const c = verified.ok ? verified.item.compiled : null;
    const chronology = moment.rows.map((r) => ({ tick: r.issueTick, label: c === null ? `Decision ${String(r.index)} · ${r.verb}` : `Decision ${String(r.index)} · ${rowLabel(c, { index: r.index, issueTick: r.issueTick, verb: r.verb, args: r.args })}` }));
    return { moment, verified, chronology };
  }

  // ------------------------------------------------------------ import

  /** Name the file's kind and identity before anything is staged. */
  preview(bytes: Uint8Array): ImportPreview | { readonly error: string } {
    let value: Json;
    try {
      value = parseCanonicalJson(trimmed(bytes), { maxBytes: 32 * 1024 * 1024, maxDepth: 64 });
    } catch (error) {
      if (error instanceof CanonicalError) return { error: `This is not a BranchLab file: ${error.message}` };
      throw error;
    }
    try {
      if (looksLikeMoment(value)) {
        const moment = decodeMoment(trimmed(bytes));
        return { kind: "moment", moment, scenario: `${moment.start[0]} revision ${moment.start[1]}`, needsScenario: this.itemByHash(moment.start[2]) === undefined };
      }
      if (looksLikeTree(value)) {
        const tree = decodeTree(trimmed(bytes));
        const found = this.itemByHash(tree.start[2]);
        return { kind: "tree", tree, scenario: `${tree.start[0]} revision ${tree.start[1]}`, needsScenario: found === undefined && tree.scenarioSnapshot === null };
      }
      if (looksLikePack(value)) return { kind: "scenarios", items: decodePack(trimmed(bytes)) };
      if (isJsonObject(value) && "formatVersion" in value && "scenarioId" in value) {
        return { kind: "scenarios", items: [packItem(new TextDecoder("utf-8", { fatal: true }).decode(trimmed(bytes)), "scenario")] };
      }
    } catch (error) {
      if (error instanceof PortableError) return { error: `Replay file rejected (${error.code}) at ${error.path}: ${error.message.slice(error.path.length + 2)}` };
      if (error instanceof PackError) return { error: `Scenario file rejected at ${error.path}: ${error.reason}` };
      throw error;
    }
    return { error: "This is not a BranchLab replay, pack or scenario file." };
  }

  /** Verify, stage and attach a previewed file in one transaction. Local histories stay untouched on failure. */
  async importFile(bytes: Uint8Array, onProgress: (text: string) => void = () => undefined): Promise<ImportOutcome> {
    await this.open();
    const preview = this.preview(bytes);
    if ("error" in preview) return { ok: false, reason: preview.error };
    if (preview.kind === "scenarios") return this.importScenarios(preview.items, onProgress);
    if (preview.kind === "moment") return this.importMoment(preview.moment, onProgress);
    return this.importTree(preview.tree, onProgress);
  }

  private async admit(item: PackItem, onProgress: (text: string) => void): Promise<{ ok: true; record: ContentRecord } | { ok: false; reason: string }> {
    const steps = admissionSteps(encodeUtf8(item.text));
    let step = steps.next();
    while (step.done !== true) {
      onProgress(`Checking playability on this device · ${item.scenarioId} start ${String(step.value.index + 1)} of ${String(step.value.total)}`);
      await this.deps.yieldToHost();
      step = steps.next();
    }
    const a = step.value;
    if (a.status === "rejected") return { ok: false, reason: `${item.scenarioId}: ${a.stage} failed at ${a.path}: ${a.reason}` };
    if (a.status === "inconclusive") return { ok: false, reason: `${item.scenarioId}: Playability could not be verified (${a.path}: ${a.reason})` };
    const receipts = a.verdicts.filter((v): v is PassReceipt => v.status === "pass");
    const receipt = receiptOf(a.contentHash, receipts, "unreviewed");
    return {
      ok: true,
      record: {
        format: 1, contentHash: a.contentHash, scenarioId: item.scenarioId, scenarioVersion: item.scenarioVersion, seat: item.seat, text: item.text,
        gateVersion: GATE_VERSION, receipt: JSON.parse(JSON.stringify(receipt)) as Json, admittedAt: this.deps.now(),
      },
    };
  }

  private async importScenarios(items: readonly PackItem[], onProgress: (text: string) => void): Promise<ImportOutcome> {
    const plan = planPackImport(items, this.catalogue.items.map((i) => ({ scenarioId: i.scenarioId, scenarioVersion: i.scenarioVersion, contentHash: i.contentHash })));
    const conflicts = plan.flatMap((e) => (e.kind === "conflict" ? [`${e.item.scenarioId} revision ${e.item.scenarioVersion}: this file has content ${e.item.contentHash.slice(0, 12)} but the installed copy has ${e.installedHash.slice(0, 12)}. The installed copy is kept; give the changed file a new scenarioVersion.`] : []));
    const installed = plan.flatMap((e) => (e.kind === "installed" ? [`${e.item.scenarioId} revision ${e.item.scenarioVersion}`] : []));
    const records: ContentRecord[] = [];
    for (const e of plan) {
      if (e.kind !== "new") continue;
      const admitted = await this.admit(e.item, onProgress);
      if (!admitted.ok) return { ok: false, reason: admitted.reason };
      records.push(admitted.record);
    }
    let saved = this.target() === "device";
    if (records.length > 0 && this.target() !== "none") {
      const imports: ImportRecord[] = records.map((r) => ({ format: 1, key: r.contentHash, kind: "scenario", target: r.scenarioId, importedAt: this.deps.now() }));
      try {
        await this.device.putContent(records, imports);
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        this.enterSessionOnly(error, true);
        saved = false;
      }
    }
    if (records.length > 0) {
      this.importedItems = [...this.importedItems, ...this.itemsFromContent(records)];
      this.rebuildCatalogue();
    }
    const added = records.map((r) => `${r.scenarioId} revision ${r.scenarioVersion}`);
    this.announce(added.length > 0 ? `Admitted ${added.join(", ")}.` : conflicts.length > 0 ? "Nothing imported: revision conflict." : "Already installed. Nothing changed.");
    this.publish();
    if (added.length === 0 && conflicts.length > 0) return { ok: false, reason: conflicts.join(" ") };
    return { ok: true, kind: "scenarios", added, installed, conflicts, saved };
  }

  private async importTree(tree: DecodedTree, onProgress: (text: string) => void): Promise<ImportOutcome> {
    if (tree.start[4] !== ENGINE_VERSION || tree.start[5] !== RULES_DIGEST) {
      return { ok: false, reason: `This replay pins engine ${tree.start[4]} with rules ${tree.start[5].slice(0, 12)}; this edition runs engine ${ENGINE_VERSION} (${RULES_DIGEST.slice(0, 12)}). Open it with the matching edition.` };
    }
    let item = this.itemByHash(tree.start[2]);
    if (item === undefined) {
      if (tree.scenarioSnapshot === null) {
        return { ok: false, reason: `This replay needs scenario ${tree.start[0]} revision ${tree.start[1]} (content ${tree.start[2].slice(0, 12)}). Import the matching scenario file first.` };
      }
      if (tree.scenarioSnapshot.contentHash !== tree.start[2]) return { ok: false, reason: "The attached scenario snapshot is not the scenario this replay started from." };
      const scenario = await this.importScenarios([packItem(tree.scenarioSnapshot.text, "scenarioSnapshot")], onProgress);
      if (!scenario.ok) return scenario;
      item = this.itemByHash(tree.start[2]);
      if (item === undefined) return { ok: false, reason: "The attached scenario snapshot could not be admitted." };
    }
    onProgress("Replaying every branch from zero");
    await this.deps.yieldToHost();
    const verified = verifyTree(item, tree);
    if (!verified.ok) return { ok: false, reason: verified.reason };
    const previous = await this.device.getImport(tree.identity).catch((error: unknown) => {
      if (error instanceof StorageError) return null;
      throw error;
    });
    const sameRoot = this.index.runs.find((r) => r.runId === tree.rootId) ?? this.live.get(tree.rootId)?.record;
    const localHeads = new Set([...this.index.branches.filter((b) => b.runId === tree.rootId).map((b) => b.head.digest), ...[...(this.live.get(tree.rootId)?.session.branches.values() ?? [])].map((b) => b.head.digest)]);
    const duplicateRun = previous !== null ? previous.target : sameRoot !== undefined && tree.branches.every((b) => localHeads.has(b.boundary.digest)) ? tree.rootId : null;
    if (duplicateRun !== null) {
      const entered = await this.openRun(duplicateRun);
      if (entered !== null) {
        this.announce("Already on this device. The existing run is selected.");
        this.publish();
        return { ok: true, kind: "tree", runId: entered.runId, branchId: entered.branchId, index: entered.index, duplicate: true, saved: this.durableDevice };
      }
    }
    const runId = sameRoot === undefined ? tree.rootId : this.deps.newId();
    const ids = new Map(tree.branches.map((b) => [b.branchId, sameRoot === undefined ? b.branchId : this.deps.newId()]));
    const now = this.deps.now();
    const record: RunRecord = { format: 1, runId, start: tree.start, startId: startIdFor(item, tree.start[8]), mode: tree.start[12] === null ? "standard" : "practice", origin: "imported", createdAt: now, updatedAt: now };
    const decisions = new Map<string, DecisionRecord>();
    const checkpoints = new Map<string, CheckpointRecord>();
    const branchRecords: BranchRecord[] = [];
    const branches = new Map<string, Branch>();
    for (const vb of verified.branches) {
      const branchId = ids.get(vb.source.branchId) ?? vb.source.branchId;
      const parent = vb.source.parent === null ? null : { branchId: ids.get(vb.source.parent.branchId) ?? vb.source.parent.branchId, cursor: vb.source.parent.cursor };
      const branch: Branch = { ...vb.branch, rootId: runId, branchId, parent };
      branches.set(branchId, branch);
      const rows = branch.rows;
      rows.forEach((r, k) => {
        const prefix = branch.prefixes[k + 1] ?? "";
        const parentPrefix = branch.prefixes[k] ?? "";
        if (decisions.has(prefix)) return;
        const after = lastAt(branch.boundaries, r.index);
        const before = k === 0 ? branch.boundaries[0] : lastAt(branch.boundaries, r.index - 1);
        decisions.set(prefix, {
          format: 1, runId, prefix, parentPrefix, index: r.index, issueTick: r.issueTick, verb: r.verb, args: r.args, requestId: `import-${tree.identity.slice(0, 12)}-${String(r.index)}`,
          branchId, expectedHead: before?.digest ?? branch.head.digest, head: after?.digest ?? branch.head.digest, cursor: after?.cursor ?? branch.head.cursor, tick: after?.tick ?? branch.head.tick,
          cost: Math.max(0, (after?.tick ?? r.issueTick) - r.issueTick), events: Math.max(0, (after?.state.events.length ?? 0) - (before?.state.events.length ?? 0)),
        });
      });
      const start = branch.boundaries[0];
      if (start !== undefined) checkpoints.set(start.digest, checkpointOf(runId, start, "start"));
      for (let i = CHECKPOINT_EVERY; i <= branch.head.cursor[0]; i += CHECKPOINT_EVERY) {
        const at = lastAt(branch.boundaries, i);
        if (at !== undefined && !checkpoints.has(at.digest)) checkpoints.set(at.digest, checkpointOf(runId, at, "every-32"));
      }
      if (!checkpoints.has(branch.head.digest)) checkpoints.set(branch.head.digest, checkpointOf(runId, branch.head, "head"));
      branchRecords.push({ format: 1, branchId, runId, name: vb.source.name, parent, head: headRef(branch.head), prior: null, generation: 1, updatedAt: now });
    }
    let saved = this.target() === "device";
    if (this.target() !== "none") {
      try {
        await this.device.importRun({
          run: record, branches: branchRecords, decisions: [...decisions.values()], checkpoints: [...checkpoints.values()], content: [],
          imports: [{ format: 1, key: tree.identity, kind: "tree", target: runId, importedAt: now }],
        });
      } catch (error) {
        if (!(error instanceof StorageError)) throw error;
        if (error.code === "exists") return { ok: false, reason: "A run with this identity already exists on this device; nothing was overwritten." };
        this.enterSessionOnly(error, true);
        saved = false;
      }
    }
    const meta = new Map<string, Meta>(branchRecords.map((b) => [b.branchId, { name: b.name, durable: saved ? b.head : null, state: saved ? "saved" : "session-only", conflictHead: null, lost: null }]));
    const receipts = new Map<string, { readonly identity: string; readonly response: CommandResponse }>();
    const run: LiveRun = {
      record, item, session: { compiled: item.compiled, start: tree.start, rootId: runId, branches, receipts }, meta, decisions,
      durablePrefixes: new Set(saved ? decisions.keys() : []), durableCheckpoints: new Set(saved ? checkpoints.keys() : []), pendingPractice: [],
    };
    this.live.set(runId, run);
    for (const id of branches.keys()) this.branchRun.set(id, runId);
    for (const b of branchRecords) if (saved) this.upsertIndex(record, b);
    const first = branchRecords.find((b) => b.parent === null) ?? branchRecords[0];
    this.announce(sameRoot === undefined ? "Replay imported and verified." : "Imported as a separate copy: this device already has a different history for that run.");
    this.publish();
    if (first === undefined) return { ok: false, reason: "The replay has no branches." };
    return { ok: true, kind: "tree", runId, branchId: first.branchId, index: first.head.index, duplicate: false, saved };
  }
}

// ---------------------------------------------------------------- pure helpers

function trimmed(bytes: Uint8Array): Uint8Array {
  let a = 0;
  let b = bytes.length;
  const ws = (c: number | undefined) => c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09;
  while (a < b && ws(bytes[a])) a += 1;
  while (b > a && ws(bytes[b - 1])) b -= 1;
  return bytes.subarray(a, b);
}

function lastAt(boundaries: readonly Boundary[], index: number): Boundary | undefined {
  let found: Boundary | undefined;
  for (const b of boundaries) if (b.cursor[0] === index) found = b;
  return found;
}

function startIdFor(item: CatalogueItem, seed: string): string {
  return item.starts.find((s) => s.seed === seed)?.id ?? item.starts[0]?.id ?? "";
}

function boundaryKind(b: Branch): BoundaryKind {
  if (b.head.cursor[0] === 0) return "start";
  if (b.head.state.active !== null) return "tick";
  return "endpoint";
}

interface RestoredBranch {
  readonly record: BranchRecord;
  readonly branch: Branch;
  readonly headRef: HeadRef;
  readonly lost: string | null;
}

/** Verify one stored generation: chain, replay from zero, head digest and every checkpoint on the path. */
function verifyGeneration(item: CatalogueItem, start: StartTuple, rec: BranchRecord, head: HeadRef, byPrefix: ReadonlyMap<string, DecisionRecord>, checkpoints: ReadonlyMap<string, CheckpointRecord>): { ok: true; branch: Branch } | { ok: false; reason: string } {
  const chain = chainTo(start, head, byPrefix);
  if (!chain.ok) return { ok: false, reason: chain.reason };
  let replay;
  try {
    replay = replayRows(item.compiled, start, chain.rows, { target: head.cursor, index: true });
  } catch (error) {
    if (error instanceof EngineFault) return { ok: false, reason: `the saved decisions cannot be replayed: ${error.message}` };
    throw error;
  }
  const at = lastAt(replay.boundaries, head.cursor[0]);
  const end = replay.boundaries.find((b) => b.cursor[0] === head.cursor[0] && b.cursor[1] === head.cursor[1]) ?? at;
  if (end === undefined || end.digest !== head.digest) return { ok: false, reason: `replay does not reproduce the saved head at decision ${String(head.index)}` };
  for (const b of replay.boundaries) {
    const cp = checkpoints.get(b.digest);
    if (cp === undefined) continue;
    if (stateDigest(cp.state) !== cp.stateDigest || stateDigest(canonicalState(b.state)) !== cp.stateDigest) {
      return { ok: false, reason: `the checkpoint at decision ${String(cp.index)} does not match the replayed state` };
    }
  }
  const boundaries = replay.boundaries.slice(0, replay.boundaries.indexOf(end) + 1);
  return { ok: true, branch: { rootId: rec.runId, branchId: rec.branchId, parent: rec.parent, rows: chain.rows, prefixes: replay.prefixes, boundaries, head: end } };
}

/** Restore every branch of a loaded run, falling back to each branch's prior generation. */
export function restoreRun(item: CatalogueItem, loaded: LoadedRun): { branches: Map<string, RestoredBranch>; failed: Recovery[]; receipts: Map<string, { readonly identity: string; readonly response: CommandResponse }> } {
  const byPrefix = new Map(loaded.decisions.map((d) => [d.prefix, d]));
  const checkpoints = new Map(loaded.checkpoints.map((c) => [c.boundary, c]));
  const branches = new Map<string, RestoredBranch>();
  const failed: Recovery[] = [];
  const ordered = [...loaded.branches].sort((a, b) => a.updatedAt - b.updatedAt || (a.branchId < b.branchId ? -1 : 1));
  for (const rec of ordered) {
    const latest = verifyGeneration(item, loaded.run.start, rec, rec.head, byPrefix, checkpoints);
    if (latest.ok) {
      branches.set(rec.branchId, { record: rec, branch: latest.branch, headRef: rec.head, lost: null });
      continue;
    }
    const prior = rec.prior === null ? null : verifyGeneration(item, loaded.run.start, rec, rec.prior, byPrefix, checkpoints);
    if (prior !== null && prior.ok && rec.prior !== null) {
      const lostFrom = rec.prior.index + 1;
      const lost = lostFrom <= rec.head.index ? `Decision${rec.head.index > lostFrom ? "s" : ""} ${String(lostFrom)}${rec.head.index > lostFrom ? `–${String(rec.head.index)}` : ""} could not be verified and ${rec.head.index > lostFrom ? "were" : "was"} not restored (${latest.reason}).` : `The latest save could not be verified (${latest.reason}).`;
      branches.set(rec.branchId, { record: rec, branch: prior.branch, headRef: rec.prior, lost });
      continue;
    }
    failed.push({ branchId: rec.branchId, reason: `${rec.name}: ${latest.reason}. No intact earlier save was found. Import a replay file or start fresh.` });
  }
  const receipts = new Map<string, { readonly identity: string; readonly response: CommandResponse }>();
  for (const d of loaded.decisions) {
    const clean = splitCut(d.args).clean;
    const identity = hashJson(commandIdentity({ kind: "input", requestId: d.requestId, branchId: d.branchId, expectedHead: d.expectedHead, verb: d.verb, args: clean }));
    const response: Receipt = { ok: true, requestId: d.requestId, kind: "input", branchId: d.branchId, parentHead: d.expectedHead, head: d.head, prefix: d.prefix, cursor: d.cursor, tick: d.tick, index: d.index, cost: d.cost, events: d.events };
    receipts.set(d.requestId, { identity, response });
  }
  return { branches, failed, receipts };
}

interface VerifiedBranch {
  readonly source: DecodedTree["branches"][number];
  readonly branch: Branch;
}

/** Replay every branch of a decoded tree from zero and match each declared boundary digest. */
export function verifyTree(item: CatalogueItem, tree: DecodedTree): { ok: true; branches: readonly VerifiedBranch[] } | { ok: false; reason: string } {
  if (rootPrefix(tree.start) !== tree.p0) return { ok: false, reason: "The start prefix does not match." };
  if (item.contentHash !== tree.start[2]) return { ok: false, reason: "The installed scenario is not the one this replay started from." };
  const out: VerifiedBranch[] = [];
  for (const b of tree.branches) {
    const rows = journalRows(b.rows);
    let replay;
    try {
      replay = replayRows(item.compiled, tree.start, rows, { target: b.boundary.cursor, index: true });
    } catch (error) {
      if (error instanceof EngineFault) return { ok: false, reason: `${b.name} cannot be replayed: ${error.message}` };
      throw error;
    }
    const end = replay.boundaries.find((x) => x.cursor[0] === b.boundary.cursor[0] && x.cursor[1] === b.boundary.cursor[1]);
    if (end === undefined || end.digest !== b.boundary.digest || end.tick !== b.boundary.tick) {
      return { ok: false, reason: `${b.name}: replay does not reproduce the declared boundary at decision ${String(b.boundary.index)}.` };
    }
    for (let k = 0; k < b.prefixes.length; k += 1) {
      if (replay.prefixes[k] !== b.prefixes[k]) return { ok: false, reason: `${b.name}: prefix ${String(k)} differs on replay.` };
    }
    const boundaries = replay.boundaries.slice(0, replay.boundaries.indexOf(end) + 1);
    out.push({ source: b, branch: { rootId: tree.rootId, branchId: b.branchId, parent: b.parent, rows, prefixes: replay.prefixes, boundaries, head: end } });
  }
  return { ok: true, branches: out };
}
