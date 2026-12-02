/**
 * Shared drivers for the M8 branch suites: the real bundled flagships played through the one
 * gateway from their authored witness inputs. Expected numbers in the suites are the independent
 * values printed in 06a S5 / 06b ("Costs at a matched boundary"), never read back from a build.
 */
import { openSession, makeStart, submitCommand } from "@branchlab/core/engine";
import type { Cursor, Json, Session } from "@branchlab/core/engine";
import type { CatalogueItem } from "@branchlab/core/catalogue";
import { expectReceipt, requestId } from "../support/fixtures.ts";
import { flagship } from "../local/support.ts";

export type Input = { readonly at: number; readonly verb: string; readonly args: Json };

export function witness(item: CatalogueItem, name: "policyA" | "policyB" | "trap" | "repair" | "baseline"): readonly Input[] {
  const w = item.compiled.doc.witnesses[0];
  if (w === undefined) throw new Error("no witness");
  return w[name].inputs.map((i) => ({ at: i.at, verb: i.verb, args: i.args as Json }));
}

export function submit(s: Session, branchId: string, verb: string, args: Json): Session {
  const b = s.branches.get(branchId);
  if (b === undefined) throw new Error(`no branch ${branchId}`);
  const r = submitCommand(s, { kind: "input", requestId: requestId(), branchId, expectedHead: b.head.digest, verb, args });
  expectReceipt(r.response);
  return r.session;
}

export function fork(s: Session, from: string, cursor: Cursor, to: string): Session {
  const b = s.branches.get(from);
  if (b === undefined) throw new Error(`no branch ${from}`);
  const r = submitCommand(s, { kind: "fork", requestId: requestId(), branchId: from, expectedHead: b.head.digest, cursor, newBranchId: to });
  expectReceipt(r.response);
  return r.session;
}

/** Prestate cursor of decision n on a branch (prefix n − 1). */
export function before(s: Session, branchId: string, n: number): Cursor {
  const b = s.branches.get(branchId);
  if (b === undefined) throw new Error(`no branch ${branchId}`);
  let found: Cursor | undefined;
  for (const x of b.boundaries) if (x.cursor[0] === n - 1) found = x.cursor;
  if (found === undefined) throw new Error(`no prestate of decision ${String(n)}`);
  return found;
}

/**
 * Seed 0 OpsArena: "a" plays reference play A (bypass + retry cap); "b" forks before decision 3
 * (1:00) and plays reference play B (compatible rollback) from there. Both include diagnose and
 * finish at 4:00, as authored.
 */
export function opsPair(rootId = "root"): Session {
  const item = flagship("ops");
  const c = item.compiled;
  let s = openSession(c, makeStart(c), rootId, "a");
  for (const i of witness(item, "policyA")) s = submit(s, "a", i.verb, i.args);
  s = fork(s, "a", before(s, "a", 3), "b");
  for (const i of witness(item, "policyB").slice(2)) s = submit(s, "b", i.verb, i.args);
  return s;
}
