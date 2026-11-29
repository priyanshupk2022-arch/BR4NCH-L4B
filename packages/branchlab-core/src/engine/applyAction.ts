/**
 * The single command gateway (04 §2 Commit and cost, §8 forks). Every mutation of a
 * branch goes through `submitCommand` with an expected head and a stable request ID.
 * Exact retries return the original receipt; reuse with different bytes is
 * `requestConflict`; a new command against a stale head is `staleHead`.
 * Failures return typed data and leave the session untouched.
 */
import { hashJson } from "../contracts/canonical.ts";
import type { Json } from "../contracts/canonical.ts";
import { commandIdentity } from "../contracts/command.ts";
import type { Command, CommandResponse, ForkCommand, InputCommand, Receipt, Rejection, RejectionCode } from "../contracts/command.ts";
import { inputPrefix, rootPrefix } from "../contracts/replay.ts";
import type { Cursor, JournalRow, StartTuple } from "../contracts/replay.ts";
import type { Meter } from "./budget.ts";
import { EngineFault } from "./fault.ts";
import { initRun } from "./initRun.ts";
import type { CompiledScenario } from "./model.ts";
import type { Boundary } from "./replay.ts";
import { boundaryOf, withCut } from "./replay.ts";
import type { RunState } from "./state.ts";
import { advanceTick, applyInput, cutActiveWait } from "./transition.ts";

export interface Branch {
  readonly rootId: string;
  readonly branchId: string;
  readonly parent: { readonly branchId: string; readonly cursor: Cursor } | null;
  readonly rows: readonly JournalRow[];
  readonly prefixes: readonly string[];
  /** Indexed, immutable handles for every tick crossed and every decision boundary on this path. */
  readonly boundaries: readonly Boundary[];
  readonly head: Boundary;
}

export interface Session {
  readonly compiled: CompiledScenario;
  readonly start: StartTuple;
  readonly rootId: string;
  readonly branches: ReadonlyMap<string, Branch>;
  /** Journal sidecar: request ID → canonical command identity and its original response. */
  readonly receipts: ReadonlyMap<string, { readonly identity: string; readonly response: CommandResponse }>;
}

export interface Submitted {
  readonly session: Session;
  readonly response: CommandResponse;
}

/** Open a session with one root branch. Root and branch IDs come from the outer adapter. */
export function openSession(compiled: CompiledScenario, start: StartTuple, rootId: string, branchId: string, meter?: Meter): Session {
  const state = initRun(compiled, start, meter);
  const p0 = rootPrefix(start);
  const head = boundaryOf(state, p0);
  const branch: Branch = { rootId, branchId, parent: null, rows: [], prefixes: [p0], boundaries: [head], head };
  return { compiled, start, rootId, branches: new Map([[branchId, branch]]), receipts: new Map() };
}

const CODE_MAP: Readonly<Record<string, RejectionCode>> = {
  badInput: "invalidInput", unknownId: "invalidInput", outOfBounds: "invalidInput", invalidIndex: "invalidInput", badUnit: "invalidInput",
  unauthorized: "unauthorized", missingEvidence: "missingEvidence", guardFailed: "guardFailed", busy: "busy", noTime: "noTime",
  terminal: "terminal", illegalCitation: "illegalCitation", inputLimit: "inputLimit", eventBudget: "budget", fuelBudget: "budget",
  queueLimit: "budget", commitmentLimit: "budget", badCursor: "badCursor",
};

function reject(requestId: string, code: RejectionCode, message: string, remaining: number | null, details: Rejection["details"] = {}): Rejection {
  return { ok: false, requestId, code, message, remainingTicks: remaining, details };
}

function fromFault(requestId: string, error: EngineFault, state: RunState, horizon: number): Rejection {
  return reject(requestId, CODE_MAP[error.code] ?? "engineFault", error.message, horizon - state.tick, error.details);
}

function remember(session: Session, command: Command, identity: string, response: CommandResponse, branches: ReadonlyMap<string, Branch>): Submitted {
  const receipts = new Map(session.receipts);
  receipts.set(command.requestId, { identity, response });
  return { session: { ...session, branches, receipts }, response };
}

/** Apply one input to a branch head, stepping its cost and indexing every crossed tick. */
function acceptInput(session: Session, branch: Branch, command: InputCommand, meter: Meter | undefined): { branch: Branch; receipt: Receipt } {
  const c = session.compiled;
  let state = branch.head.state;
  let args: Json = command.args;
  const boundaries = [...branch.boundaries];
  // Resume or cut an input in progress at this cursor.
  if (state.active !== null) {
    if (state.active.interruptible) {
      args = withCut(command.args, state.elapsed);
      state = cutActiveWait(state);
    } else {
      const prefix = branch.prefixes[branch.prefixes.length - 1] ?? "";
      while (state.active !== null) {
        state = advanceTick(c, state, meter);
        boundaries.push(boundaryOf(state, prefix));
      }
    }
  }
  const issueTick = state.tick;
  const result = applyInput(c, state, { verb: command.verb, args: command.args }, meter);
  const index = result.state.acceptedIndex;
  const previous = branch.prefixes[branch.prefixes.length - 1] ?? "";
  const prefix = inputPrefix(previous, index, issueTick, command.verb, args);
  let next = result.state;
  if (result.cost === 0) boundaries.push(boundaryOf(next, prefix));
  for (let e = 0; e < result.cost; e += 1) {
    next = advanceTick(c, next, meter);
    boundaries.push(boundaryOf(next, prefix));
  }
  const head = boundaries[boundaries.length - 1];
  if (head === undefined) throw new EngineFault("invariant", "no head boundary", {});
  const row: JournalRow = { index, issueTick, verb: command.verb, args };
  const eventsAdded = next.events.length - branch.head.state.events.length;
  const updated: Branch = { ...branch, rows: [...branch.rows, row], prefixes: [...branch.prefixes, prefix], boundaries, head };
  return {
    branch: updated,
    receipt: {
      ok: true, requestId: command.requestId, kind: "input", branchId: branch.branchId, parentHead: branch.head.digest, head: head.digest,
      prefix, cursor: head.cursor, tick: head.tick, index, cost: result.cost, events: eventsAdded,
    },
  };
}

/** Find the indexed handle for a cursor. Equal cursors at different ticks cannot occur on one path. */
export function findBoundary(branch: Branch, cursor: Cursor): Boundary | undefined {
  for (let i = branch.boundaries.length - 1; i >= 0; i -= 1) {
    const b = branch.boundaries[i];
    if (b !== undefined && b.cursor[0] === cursor[0] && b.cursor[1] === cursor[1]) return b;
  }
  return undefined;
}

/** Hot fork: O(1) selection of a pre-indexed handle plus pointer slices. No replay or hashing. */
function acceptFork(branch: Branch, command: ForkCommand): { branch: Branch; receipt: Receipt } | Rejection {
  const handle = findBoundary(branch, command.cursor);
  if (handle === undefined) return reject(command.requestId, "badCursor", `cursor [${String(command.cursor[0])},${String(command.cursor[1])}] is not an indexed boundary of ${branch.branchId}`, null);
  const position = branch.boundaries.lastIndexOf(handle);
  const i = handle.cursor[0];
  const child: Branch = {
    rootId: branch.rootId,
    branchId: command.newBranchId,
    parent: { branchId: branch.branchId, cursor: handle.cursor },
    rows: branch.rows.slice(0, i),
    prefixes: branch.prefixes.slice(0, i + 1),
    boundaries: branch.boundaries.slice(0, position + 1),
    head: handle,
  };
  return {
    branch: child,
    receipt: {
      ok: true, requestId: command.requestId, kind: "fork", branchId: command.newBranchId, parentHead: branch.head.digest, head: handle.digest,
      prefix: handle.prefix, cursor: handle.cursor, tick: handle.tick, index: i, cost: 0, events: 0,
    },
  };
}

export function submitCommand(session: Session, command: Command, meter?: Meter): Submitted {
  const identity = hashJson(commandIdentity(command));
  const prior = session.receipts.get(command.requestId);
  if (prior !== undefined) {
    if (prior.identity === identity) return { session, response: prior.response };
    return { session, response: reject(command.requestId, "requestConflict", "this request ID was already used with different bytes", null) };
  }
  const branch = session.branches.get(command.branchId);
  if (branch === undefined) return { session, response: reject(command.requestId, "unknownBranch", `unknown branch ${command.branchId}`, null) };
  if (command.expectedHead !== branch.head.digest) {
    return { session, response: reject(command.requestId, "staleHead", "the branch head moved; refresh and retry", session.compiled.horizon - branch.head.tick, { head: branch.head.digest }) };
  }
  if (command.kind === "fork") {
    if (session.branches.has(command.newBranchId)) return { session, response: reject(command.requestId, "branchExists", `branch ${command.newBranchId} exists`, null) };
    const result = acceptFork(branch, command);
    if ("code" in result) return { session, response: result };
    const branches = new Map(session.branches);
    branches.set(result.branch.branchId, result.branch);
    return remember(session, command, identity, result.receipt, branches);
  }
  try {
    const result = acceptInput(session, branch, command, meter);
    const branches = new Map(session.branches);
    branches.set(branch.branchId, result.branch);
    return remember(session, command, identity, result.receipt, branches);
  } catch (error) {
    if (error instanceof EngineFault) return { session, response: fromFault(command.requestId, error, branch.head.state, session.compiled.horizon) };
    throw error;
  }
}

/** Convenience: the current head digest of a branch. */
export function headOf(session: Session, branchId: string): string {
  const b = session.branches.get(branchId);
  if (b === undefined) throw new EngineFault("unknownId", `unknown branch ${branchId}`, { branchId });
  return b.head.digest;
}
