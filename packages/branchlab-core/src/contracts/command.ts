/**
 * Single command gateway wire format (04 §2 Commit and cost, §8 forks, §11 action gateway).
 * Every command carries an expected head and a stable request ID.
 */
import type { Json } from "./canonical.ts";
import type { Cursor } from "./replay.ts";

export interface InputCommand {
  readonly kind: "input";
  readonly requestId: string;
  readonly branchId: string;
  readonly expectedHead: string;
  readonly verb: string;
  readonly args: Json;
}

export interface ForkCommand {
  readonly kind: "fork";
  readonly requestId: string;
  readonly branchId: string;
  readonly expectedHead: string;
  readonly cursor: Cursor;
  readonly newBranchId: string;
}

export type Command = InputCommand | ForkCommand;

export type RejectionCode =
  | "staleHead"
  | "requestConflict"
  | "unknownBranch"
  | "branchExists"
  | "badCursor"
  | "invalidInput"
  | "unauthorized"
  | "missingEvidence"
  | "guardFailed"
  | "busy"
  | "noTime"
  | "terminal"
  | "illegalCitation"
  | "inputLimit"
  | "budget"
  | "engineFault";

export interface Rejection {
  readonly ok: false;
  readonly requestId: string;
  readonly code: RejectionCode;
  readonly message: string;
  readonly remainingTicks: number | null;
  readonly details: Readonly<Record<string, string | number | boolean | null>>;
}

export interface Receipt {
  readonly ok: true;
  readonly requestId: string;
  readonly kind: "input" | "fork";
  readonly branchId: string;
  readonly parentHead: string;
  readonly head: string;
  readonly prefix: string;
  readonly cursor: Cursor;
  readonly tick: number;
  readonly index: number;
  readonly cost: number;
  readonly events: number;
}

export type CommandResponse = Receipt | Rejection;

/** Canonical bytes identity of a command, used to detect request reuse with different bytes. */
export function commandIdentity(command: Command): Json {
  if (command.kind === "input") {
    return ["input", command.branchId, command.expectedHead, command.verb, command.args];
  }
  return ["fork", command.branchId, command.expectedHead, [command.cursor[0], command.cursor[1]], command.newBranchId];
}
