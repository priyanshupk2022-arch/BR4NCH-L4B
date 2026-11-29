/**
 * The one command gateway (03 §4 "Decision boundaries", 06a §4 bindings). Every incident
 * mutation passes here with a branch ID, the expected head the player saw and a stable request
 * ID. The engine runs in-process through the same pure `submitCommand` the worker uses (03 §4
 * in-process adapter); an exact retry returns the original receipt and a stale head is refused.
 * Reading, drafting, navigating and inspecting never reach this module.
 */
import type { Json } from "../../contracts/canonical.ts";
import type { CommandResponse, Cursor } from "../../engine/index.ts";
import { submitCommand } from "../../engine/applyAction.ts";
import type { Session } from "../../engine/applyAction.ts";

export interface EngineAdapter {
  readonly kind: "in-process";
  submit(session: Session, command: Parameters<typeof submitCommand>[1]): { readonly session: Session; readonly response: CommandResponse };
}

export const IN_PROCESS_ENGINE: EngineAdapter = {
  kind: "in-process",
  submit: (session, command) => submitCommand(session, command),
};

export interface GatewayResult {
  readonly session: Session;
  readonly response: CommandResponse;
  /** True when the request ID was already accepted and the original receipt came back. */
  readonly duplicate: boolean;
}

export class CommandGateway {
  private readonly engine: EngineAdapter;
  private readonly newId: () => string;

  constructor(newId: () => string, engine: EngineAdapter = IN_PROCESS_ENGINE) {
    this.newId = newId;
    this.engine = engine;
  }

  /** A fresh request ID for one user activation. Reuse it for a retry of the same activation. */
  requestId(): string {
    return this.newId();
  }

  input(session: Session, branchId: string, expectedHead: string, verb: string, args: Json, requestId: string): GatewayResult {
    const duplicate = session.receipts.has(requestId);
    const out = this.engine.submit(session, { kind: "input", requestId, branchId, expectedHead, verb, args });
    return { ...out, duplicate };
  }

  fork(session: Session, branchId: string, expectedHead: string, cursor: Cursor, newBranchId: string, requestId: string): GatewayResult {
    const duplicate = session.receipts.has(requestId);
    const out = this.engine.submit(session, { kind: "fork", requestId, branchId, expectedHead, cursor, newBranchId });
    return { ...out, duplicate };
  }
}
