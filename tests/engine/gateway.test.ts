/**
 * Single command gateway (04 §2 Commit and cost): idempotent retries, request conflicts,
 * stale heads and typed rejections that change nothing.
 */
import { describe, expect, it } from "vitest";
import { makeStart, openSession, submitCommand } from "@branchlab/core/engine";
import type { Command, Json, Rejection, Session } from "@branchlab/core/engine";
import { compileFixture, expectReceipt, headState } from "../support/fixtures.ts";

const c = compileFixture("pool-limited-ops");
const fresh = (): Session => openSession(c, makeStart(c), "root", "main");
const head = (s: Session, b = "main"): string => s.branches.get(b)?.head.digest ?? "";
const input = (s: Session, requestId: string, verb: string, args: Json = {}, b = "main"): Command => ({ kind: "input", requestId, branchId: b, expectedHead: head(s, b), verb, args });

function rejected(response: ReturnType<typeof submitCommand>["response"]): Rejection {
  if (response.ok) throw new Error("expected a rejection");
  return response;
}

describe("single command gateway", () => {
  it("charges a paid probe once and an exact retry returns the original receipt with zero effects", () => {
    const s0 = fresh();
    const cmd = input(s0, "r1", "probe-region");
    const first = submitCommand(s0, cmd);
    const receipt = expectReceipt(first.response);
    expect(receipt.tick).toBe(1);
    expect(receipt.cost).toBe(1);
    const retry = submitCommand(first.session, cmd);
    expect(retry.response).toEqual(receipt);
    expect(retry.session).toBe(first.session);
    expect(headState(retry.session).tick).toBe(1);
    expect(headState(retry.session).events.length).toBe(headState(first.session).events.length);
  });

  it("an exact retry against an older head still returns its original receipt", () => {
    const s0 = fresh();
    const cmd = input(s0, "r1", "probe-region");
    const s1 = submitCommand(s0, cmd);
    const s2 = submitCommand(s1.session, input(s1.session, "r2", "probe-pool"));
    const retry = submitCommand(s2.session, cmd);
    expect(retry.response).toEqual(s1.response);
    expect(retry.session).toBe(s2.session);
  });

  it("reusing a request ID with different bytes is requestConflict and changes nothing", () => {
    const s0 = fresh();
    const s1 = submitCommand(s0, input(s0, "r1", "probe-region"));
    const conflict = submitCommand(s1.session, input(s1.session, "r1", "probe-pool"));
    expect(rejected(conflict.response).code).toBe("requestConflict");
    expect(conflict.session).toBe(s1.session);
  });

  it("a new command against a stale head is staleHead and adds no history", () => {
    const s0 = fresh();
    const staleHead = head(s0);
    const s1 = submitCommand(s0, input(s0, "r1", "probe-region"));
    const stale = submitCommand(s1.session, { kind: "input", requestId: "r2", branchId: "main", expectedHead: staleHead, verb: "probe-pool", args: {} });
    const r = rejected(stale.response);
    expect(r.code).toBe("staleHead");
    expect(r.remainingTicks).toBe(15);
    expect(stale.session).toBe(s1.session);
    expect(s1.session.branches.get("main")?.rows).toHaveLength(1);
  });

  it.each([
    ["unknown command", "reboot-everything", {}, "invalidInput"],
    ["another seat's action", "send-update", {}, "unauthorized"],
    ["missing evidence", "rollback", {}, "missingEvidence"],
    ["extra argument", "probe-region", { now: true }, "invalidInput"],
    ["a wait past the horizon", "wait", { ticks: 17 }, "noTime"],
    ["a citation never read", "diagnose", { path: "checkout-pool", trigger: null, mechanism: null, certainty: "unknown", cites: [[0, 2, 99, 0]], nextCheck: null }, "illegalCitation"],
  ] as const)("rejects %s with a typed reason and zero cost", (_label, verb, args, code) => {
    const s0 = fresh();
    const r = submitCommand(s0, input(s0, "x", verb, args));
    expect(rejected(r.response).code).toBe(code);
    expect(r.session).toBe(s0);
    expect(headState(r.session).tick).toBe(0);
  });

  it("reports remaining time when a command would charge past H, and refuses play after finish", () => {
    let s = fresh();
    s = submitCommand(s, input(s, "w", "wait", { ticks: 16 })).session;
    const late = rejected(submitCommand(s, input(s, "p", "probe-region")).response);
    expect(late.code).toBe("noTime");
    expect(late.remainingTicks).toBe(0);
    s = submitCommand(s, input(s, "f", "finish", { intent: "unresolved" })).session;
    expect(rejected(submitCommand(s, input(s, "d", "diagnose", { path: "checkout-pool", trigger: null, mechanism: null, certainty: "unknown", cites: [], nextCheck: null })).response).code).toBe("terminal");
  });

  it("sorts and deduplicates set-valued dispatch fields before signing", () => {
    const talk = compileFixture("pool-limited-talk");
    const s0 = openSession(talk, makeStart(talk), "root", "main");
    const msg = (aud: string[]): Json => ({ audiences: aud, scope: "shoppers", clauses: [], owner: null, nextAction: null, framing: "neutral", commitments: [], replyTo: [], assignment: null, correction: null });
    const a = submitCommand(s0, { kind: "input", requestId: "a", branchId: "main", expectedHead: head(s0), verb: "send-update", args: msg(["support", "customers", "support"]) });
    expect(headState(a.session).dispatches[0]?.audiences).toEqual(["customers", "support"]);
  });
});
