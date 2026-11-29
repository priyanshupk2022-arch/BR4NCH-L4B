/**
 * Test helpers that drive the real engine through its public entry points.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileBytes } from "@branchlab/core/content";
import { makeStart, openSession, submitCommand } from "@branchlab/core/engine";
import type { CommandResponse, CompiledScenario, Json, Receipt, RunState, Session } from "@branchlab/core/engine";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const FIXTURES = join(ROOT, "fixtures", "engine");

export function fixtureBytes(name: string): Uint8Array {
  return new Uint8Array(readFileSync(join(FIXTURES, `${name}.scenario.json`)));
}

export function fixtureJson(name: string): Record<string, Json> {
  return JSON.parse(readFileSync(join(FIXTURES, `${name}.scenario.json`), "utf8")) as Record<string, Json>;
}

export function compileFixture(name: string): CompiledScenario {
  const r = compileBytes(fixtureBytes(name));
  if (!r.ok) throw new Error(`${name} failed to compile at ${r.path}: ${r.reason}`);
  return r.compiled;
}

export function compileJson(doc: Json): CompiledScenario {
  const r = compileBytes(new TextEncoder().encode(JSON.stringify(doc)));
  if (!r.ok) throw new Error(`document failed to compile at ${r.path}: ${r.reason}`);
  return r.compiled;
}

export type Step = readonly [string, Json];

let counter = 0;
export function requestId(): string {
  counter += 1;
  return `req-${String(counter)}`;
}

export function expectReceipt(response: CommandResponse): Receipt {
  if (!response.ok) throw new Error(`rejected ${response.code}: ${response.message}`);
  return response;
}

/** Open a session and play steps on branch "main"; every step goes through the gateway. */
export function play(c: CompiledScenario, steps: readonly Step[], branchId = "main"): Session {
  let session = openSession(c, makeStart(c), "root", branchId);
  for (const [verb, args] of steps) session = submit(session, branchId, verb, args);
  return session;
}

export function submit(session: Session, branchId: string, verb: string, args: Json): Session {
  const branch = session.branches.get(branchId);
  if (branch === undefined) throw new Error(`no branch ${branchId}`);
  const r = submitCommand(session, { kind: "input", requestId: requestId(), branchId, expectedHead: branch.head.digest, verb, args });
  expectReceipt(r.response);
  return r.session;
}

export function wait(n: number): Step {
  return ["wait", { ticks: n }];
}

export function headState(session: Session, branchId = "main"): RunState {
  const branch = session.branches.get(branchId);
  if (branch === undefined) throw new Error(`no branch ${branchId}`);
  return branch.head.state;
}
