/**
 * Seat projection feed (04 §11 "initial | delta | preparing | rejected | receipt | ended",
 * 03 §4 "complete accepted transition with a monotonic sequence", 06b §3 frame ownership).
 *
 * The session controller is the engine host. It publishes, per subscribed branch, one complete
 * `initial` projection and then ordered `delta` messages: replacements by (stream, item ID) with
 * explicit tombstones, each carrying the new monotonic revision and the prior one. The view-side
 * mirror applies a delta only when its prior revision equals the revision it holds. A missing
 * revision sends exactly one `refresh` request and holds commits until the next `initial`
 * arrives; older or out-of-order messages are ignored and never fill a blank.
 *
 * Commands travel on the same channel to the one command gateway: the mirror stamps each user
 * activation with the head it rendered and a request ID. A second activation of the same command
 * against the same head reuses that request ID, so a double submission is an exact retry and the
 * engine returns the original receipt with zero added effects.
 *
 * Messages cross a structured-clone port (a MessageChannel between the controller and the seat
 * view, the same transport a dedicated worker uses). Nothing here reads storage, timers or the
 * DOM; the transport is injected.
 */
import type { Json } from "../../contracts/canonical.ts";
import { jcs } from "../../contracts/canonical.ts";
import type { CommandResponse, RejectionCode } from "../../contracts/command.ts";
import type {
  ProjectedAction, ProjectedAssignment, ProjectedCorrection, ProjectedDiagnosis, ProjectedDispatch, ProjectedDuty, ProjectedGroup,
  ProjectedObservation, ProjectedPromise, ProjectedReaction, SeatProjection,
} from "../../contracts/projection.ts";
import type { Cursor } from "../../contracts/replay.ts";
import type { Id, Outcome, Seat } from "../../contracts/scenario.ts";

export const FEED_PROTOCOL = 1;

/** One accepted seat input on the branch path, as the seat issued it. */
export interface FeedInput {
  readonly index: number;
  readonly tick: number;
  readonly verb: string;
  readonly requestId: string | null;
  readonly cost: number;
}

export interface FeedClock {
  readonly seat: Seat;
  readonly role: Id;
  readonly tick: number;
  readonly horizon: number;
  readonly tickMs: number;
  readonly cursor: Cursor;
  readonly busy: { readonly verb: string; readonly remaining: number } | null;
  readonly terminal: boolean;
  readonly outcome: Outcome;
  readonly ttrTicks: number | null;
}

/** The seat-visible state of one branch head, split into typed streams of identified items. */
export interface FeedState {
  readonly clock: FeedClock;
  readonly read: readonly ProjectedObservation[];
  readonly unread: SeatProjection["unread"];
  readonly actions: readonly ProjectedAction[];
  readonly groups: readonly ProjectedGroup[];
  readonly duties: readonly ProjectedDuty[];
  readonly promises: readonly ProjectedPromise[];
  readonly registers: SeatProjection["registers"];
  readonly labels: SeatProjection["labels"];
  readonly inputs: readonly FeedInput[];
  readonly dispatches: readonly ProjectedDispatch[];
  readonly assignments: readonly ProjectedAssignment[];
  readonly corrections: readonly ProjectedCorrection[];
  readonly reactions: readonly ProjectedReaction[];
  readonly diagnoses: readonly ProjectedDiagnosis[];
}

type ListStream = Exclude<keyof FeedState, "clock">;
export const LIST_STREAMS: readonly ListStream[] = [
  "read", "unread", "actions", "groups", "duties", "promises", "registers", "labels", "inputs", "dispatches", "assignments", "corrections", "reactions", "diagnoses",
];

export type FeedChange =
  | { readonly stream: "clock"; readonly id: "clock"; readonly value: FeedClock }
  | { readonly stream: ListStream; readonly id: string; readonly value: unknown }
  | { readonly stream: ListStream; readonly id: string; readonly removed: true };

export type HostMessage =
  | { readonly protocol: 1; readonly kind: "initial"; readonly branchId: string; readonly head: string; readonly revision: number; readonly state: FeedState }
  | { readonly protocol: 1; readonly kind: "delta"; readonly branchId: string; readonly head: string; readonly revision: number; readonly prior: number; readonly changes: readonly FeedChange[] }
  | { readonly protocol: 1; readonly kind: "preparing"; readonly branchId: string }
  | { readonly protocol: 1; readonly kind: "receipt"; readonly branchId: string; readonly requestId: string; readonly head: string; readonly index: number; readonly tick: number; readonly cost: number }
  | { readonly protocol: 1; readonly kind: "rejected"; readonly branchId: string; readonly requestId: string; readonly code: RejectionCode | "protocol"; readonly message: string; readonly remainingTicks: number | null }
  | { readonly protocol: 1; readonly kind: "ended"; readonly branchId: string; readonly reason: string };

export type ClientMessage =
  | { readonly protocol: 1; readonly kind: "subscribe"; readonly branchId: string }
  | { readonly protocol: 1; readonly kind: "unsubscribe"; readonly branchId: string }
  | { readonly protocol: 1; readonly kind: "refresh"; readonly branchId: string; readonly have: number | null }
  | { readonly protocol: 1; readonly kind: "command"; readonly branchId: string; readonly expectedHead: string; readonly verb: string; readonly args: Json; readonly requestId: string };

/** Structured-clone transport. A MessagePort satisfies it; tests may wrap one. */
export interface FeedPort<In, Out> {
  postMessage(message: Out): void;
  onmessage: ((event: { readonly data: In }) => void) | null;
}

/* ---------------------------------------------------------------- stream identities */

function itemId(stream: ListStream, item: unknown, position: number): string {
  switch (stream) {
    case "read":
    case "unread":
    case "dispatches":
    case "assignments":
    case "corrections":
    case "reactions":
    case "diagnoses":
      return (item as { readonly key: readonly number[] }).key.join(",");
    case "actions":
    case "groups":
    case "duties":
      return (item as { readonly id: string }).id;
    case "registers":
    case "labels":
      return (item as readonly [string, unknown])[0];
    case "promises":
      return String(position);
    case "inputs":
      return String((item as FeedInput).index);
  }
}

function same(a: unknown, b: unknown): boolean {
  return a === b || jcs(a as Json) === jcs(b as Json);
}

export function feedState(projection: SeatProjection, inputs: readonly FeedInput[]): FeedState {
  return {
    clock: {
      seat: projection.seat, role: projection.role, tick: projection.tick, horizon: projection.horizon, tickMs: projection.tickMs,
      cursor: projection.cursor, busy: projection.busy, terminal: projection.terminal, outcome: projection.outcome, ttrTicks: projection.ttrTicks,
    },
    read: projection.read,
    unread: projection.unread,
    actions: projection.actions,
    groups: projection.groups,
    duties: projection.duties,
    promises: projection.promises,
    registers: projection.registers,
    labels: projection.labels,
    inputs,
    dispatches: projection.dispatches,
    assignments: projection.assignments,
    corrections: projection.corrections,
    reactions: projection.reactions,
    diagnoses: projection.diagnoses,
  };
}

/**
 * Ordered replacements turning `from` into `to`, or null when an existing item moved: the host
 * then sends a complete `initial` instead, so a mirror never reorders by guesswork.
 */
export function diffState(from: FeedState, to: FeedState): readonly FeedChange[] | null {
  const changes: FeedChange[] = [];
  if (!same(from.clock, to.clock)) changes.push({ stream: "clock", id: "clock", value: to.clock });
  for (const stream of LIST_STREAMS) {
    const before = from[stream] as readonly unknown[];
    const after = to[stream] as readonly unknown[];
    const oldIds = before.map((x, i) => itemId(stream, x, i));
    const newIds = after.map((x, i) => itemId(stream, x, i));
    const kept = oldIds.filter((id) => newIds.includes(id));
    const order = newIds.filter((id) => oldIds.includes(id));
    if (kept.join("\u0000") !== order.join("\u0000")) return null;
    // New items must follow every retained one, or a mirror's append order would differ.
    const lastKept = order.length === 0 ? -1 : newIds.indexOf(order[order.length - 1] ?? "");
    if (newIds.some((id, i) => !oldIds.includes(id) && i < lastKept)) return null;
    oldIds.forEach((id) => {
      if (!newIds.includes(id)) changes.push({ stream, id, removed: true });
    });
    after.forEach((value, i) => {
      const id = newIds[i] ?? "";
      const at = oldIds.indexOf(id);
      if (at === -1 || !same(before[at], value)) changes.push({ stream, id, value });
    });
  }
  return changes;
}

/** Apply ordered replacements and tombstones to a held state (mirror side). */
export function applyChanges(state: FeedState, changes: readonly FeedChange[]): FeedState {
  let clock = state.clock;
  const lists = new Map<ListStream, Map<string, unknown>>();
  for (const stream of LIST_STREAMS) {
    const m = new Map<string, unknown>();
    (state[stream] as readonly unknown[]).forEach((x, i) => m.set(itemId(stream, x, i), x));
    lists.set(stream, m);
  }
  for (const change of changes) {
    if (change.stream === "clock") {
      if ("value" in change) clock = change.value as FeedClock;
      continue;
    }
    const m = lists.get(change.stream);
    if (m === undefined) continue;
    if ("removed" in change) m.delete(change.id);
    else m.set(change.id, change.value);
  }
  const list = <T>(stream: ListStream): readonly T[] => [...(lists.get(stream)?.values() ?? [])] as T[];
  return {
    clock,
    read: list<ProjectedObservation>("read"),
    unread: list<SeatProjection["unread"][number]>("unread"),
    actions: list<ProjectedAction>("actions"),
    groups: list<ProjectedGroup>("groups"),
    duties: list<ProjectedDuty>("duties"),
    promises: list<ProjectedPromise>("promises"),
    registers: list<SeatProjection["registers"][number]>("registers"),
    labels: list<SeatProjection["labels"][number]>("labels"),
    inputs: list<FeedInput>("inputs"),
    dispatches: list<ProjectedDispatch>("dispatches"),
    assignments: list<ProjectedAssignment>("assignments"),
    corrections: list<ProjectedCorrection>("corrections"),
    reactions: list<ProjectedReaction>("reactions"),
    diagnoses: list<ProjectedDiagnosis>("diagnoses"),
  };
}

/* ---------------------------------------------------------------- host (session controller side) */

/** What the host needs from the session controller: the current head of a branch and its gateway. */
export interface FeedSource {
  subscribe(listener: () => void): () => void;
  head(branchId: string): { readonly head: string; readonly state: FeedState } | null;
  issue(branchId: string, expectedHead: string, verb: string, args: Json, requestId: string): CommandResponse;
  duplicate(branchId: string, requestId: string): boolean;
}

interface Sent {
  readonly head: string;
  readonly revision: number;
  readonly state: FeedState;
}

export class FeedHost {
  private readonly source: FeedSource;
  private readonly port: FeedPort<ClientMessage, HostMessage>;
  private readonly sent = new Map<string, Sent>();
  private readonly unsubscribe: () => void;

  constructor(source: FeedSource, port: FeedPort<ClientMessage, HostMessage>) {
    this.source = source;
    this.port = port;
    port.onmessage = (event) => this.receive(event.data);
    this.unsubscribe = source.subscribe(() => this.publish());
  }

  close(): void {
    this.unsubscribe();
    this.port.onmessage = null;
    this.sent.clear();
  }

  private post(message: HostMessage): void {
    this.port.postMessage(message);
  }

  private initial(branchId: string, revision: number): void {
    const now = this.source.head(branchId);
    if (now === null) {
      this.sent.delete(branchId);
      this.post({ protocol: 1, kind: "ended", branchId, reason: "This branch is not open in this tab." });
      return;
    }
    this.sent.set(branchId, { head: now.head, revision, state: now.state });
    this.post({ protocol: 1, kind: "initial", branchId, head: now.head, revision, state: now.state });
  }

  private receive(message: ClientMessage): void {
    if (message.protocol !== FEED_PROTOCOL) return;
    switch (message.kind) {
      case "subscribe":
        if (!this.sent.has(message.branchId)) this.post({ protocol: 1, kind: "preparing", branchId: message.branchId });
        this.initial(message.branchId, (this.sent.get(message.branchId)?.revision ?? 0) + 1);
        return;
      case "unsubscribe":
        this.sent.delete(message.branchId);
        return;
      case "refresh":
        this.initial(message.branchId, (this.sent.get(message.branchId)?.revision ?? 0) + 1);
        return;
      case "command": {
        const duplicate = this.source.duplicate(message.branchId, message.requestId);
        const response = this.source.issue(message.branchId, message.expectedHead, message.verb, message.args, message.requestId);
        if (response.ok) {
          this.post({ protocol: 1, kind: "receipt", branchId: response.branchId, requestId: response.requestId, head: response.head, index: response.index, tick: response.tick, cost: duplicate ? 0 : response.cost });
        } else {
          this.post({ protocol: 1, kind: "rejected", branchId: message.branchId, requestId: response.requestId, code: response.code, message: response.message, remainingTicks: response.remainingTicks });
        }
        // A stale or rejected command still makes sure the view holds the current head.
        this.publish();
        return;
      }
    }
  }

  /** Publish one delta per subscribed branch whose seat-visible state changed. */
  publish(): void {
    for (const [branchId, last] of [...this.sent]) {
      const now = this.source.head(branchId);
      if (now === null) {
        this.sent.delete(branchId);
        this.post({ protocol: 1, kind: "ended", branchId, reason: "This branch is no longer open in this tab." });
        continue;
      }
      if (now.state === last.state && now.head === last.head) continue;
      const changes = diffState(last.state, now.state);
      const revision = last.revision + 1;
      if (changes === null) {
        this.sent.set(branchId, { head: now.head, revision, state: now.state });
        this.post({ protocol: 1, kind: "initial", branchId, head: now.head, revision, state: now.state });
        continue;
      }
      if (changes.length === 0 && now.head === last.head) {
        this.sent.set(branchId, { ...last, state: now.state });
        continue;
      }
      this.sent.set(branchId, { head: now.head, revision, state: now.state });
      this.post({ protocol: 1, kind: "delta", branchId, head: now.head, revision, prior: last.revision, changes });
    }
  }
}

/* ---------------------------------------------------------------- mirror (seat view side) */

export type MirrorStatus = "preparing" | "ready" | "refreshing" | "ended";

export interface MirrorSnapshot {
  readonly branchId: string;
  readonly status: MirrorStatus;
  readonly head: string | null;
  readonly revision: number | null;
  readonly state: FeedState | null;
  /** Requests sent and not yet answered; commits for the same intent reuse their ID. */
  readonly inflight: number;
  /** Full projections requested because a revision was missing. */
  readonly refreshes: number;
  readonly lastRejection: { readonly requestId: string; readonly code: string; readonly message: string } | null;
  readonly ended: string | null;
}

export interface MirrorOptions {
  readonly newId: () => string;
  readonly onReceipt?: (message: Extract<HostMessage, { kind: "receipt" }>) => void;
  readonly onRejected?: (message: Extract<HostMessage, { kind: "rejected" }>) => void;
}

interface Activation {
  readonly key: string;
  readonly requestId: string;
}

export class FeedMirror {
  private readonly port: FeedPort<HostMessage, ClientMessage>;
  private readonly options: MirrorOptions;
  private readonly listeners = new Set<() => void>();
  private current: MirrorSnapshot;
  private activations: Activation[] = [];
  private pending = new Set<string>();

  constructor(port: FeedPort<HostMessage, ClientMessage>, branchId: string, options: MirrorOptions) {
    this.port = port;
    this.options = options;
    this.current = { branchId, status: "preparing", head: null, revision: null, state: null, inflight: 0, refreshes: 0, lastRejection: null, ended: null };
    port.onmessage = (event) => this.receive(event.data);
    port.postMessage({ protocol: 1, kind: "subscribe", branchId });
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): MirrorSnapshot => this.current;

  close(): void {
    this.port.postMessage({ protocol: 1, kind: "unsubscribe", branchId: this.current.branchId });
    this.port.onmessage = null;
    this.listeners.clear();
  }

  private set(next: Partial<MirrorSnapshot>): void {
    this.current = { ...this.current, ...next, inflight: this.pending.size };
    for (const l of this.listeners) l();
  }

  private requestRefresh(): void {
    if (this.current.status === "refreshing") return;
    this.port.postMessage({ protocol: 1, kind: "refresh", branchId: this.current.branchId, have: this.current.revision });
    this.set({ status: "refreshing", refreshes: this.current.refreshes + 1 });
  }

  private receive(message: HostMessage): void {
    if (message.protocol !== FEED_PROTOCOL || message.branchId !== this.current.branchId) return;
    switch (message.kind) {
      case "preparing":
        if (this.current.state === null) this.set({ status: "preparing" });
        return;
      case "initial":
        if (this.current.revision !== null && message.revision <= this.current.revision) return;
        if (this.current.head !== message.head) this.activations = [];
        this.set({ status: "ready", head: message.head, revision: message.revision, state: message.state });
        return;
      case "delta": {
        const held = this.current.revision;
        if (held !== null && message.revision <= held) return;
        if (this.current.status !== "ready" || this.current.state === null || held !== message.prior) {
          this.requestRefresh();
          return;
        }
        if (this.current.head !== message.head) this.activations = [];
        this.set({ head: message.head, revision: message.revision, state: applyChanges(this.current.state, message.changes) });
        return;
      }
      case "receipt":
        this.pending.delete(message.requestId);
        this.set({});
        this.options.onReceipt?.(message);
        return;
      case "rejected":
        this.pending.delete(message.requestId);
        this.set({ lastRejection: { requestId: message.requestId, code: message.code, message: message.message } });
        this.options.onRejected?.(message);
        return;
      case "ended":
        this.set({ status: "ended", ended: message.reason });
        return;
    }
  }

  /** True when the view may commit: a complete, gap-free projection is held. */
  ready(): boolean {
    return this.current.status === "ready" && this.current.head !== null;
  }

  /**
   * Issue one user activation against the head this view holds. The same command against the
   * same head reuses its request ID, so a double activation is an exact retry. Returns the
   * request ID, or null when the view is refreshing and commits are held.
   */
  issue(verb: string, args: Json): string | null {
    const head = this.current.head;
    if (!this.ready() || head === null) return null;
    const key = jcs(["cmd", head, verb, args]);
    const reused = this.activations.find((a) => a.key === key);
    const requestId = reused?.requestId ?? this.options.newId();
    if (reused === undefined) this.activations = [...this.activations.slice(-15), { key, requestId }];
    this.pending.add(requestId);
    this.port.postMessage({ protocol: 1, kind: "command", branchId: this.current.branchId, expectedHead: head, verb, args, requestId });
    this.set({});
    return requestId;
  }
}
