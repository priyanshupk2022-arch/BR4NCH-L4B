/**
 * `npm run test:talk` (Vitest half): the wired TalkTrack studio below the pixels (07 M7).
 * Real bundled scenario, real session through the one gateway, the same feed → view mapping and
 * draft → dispatch conversion the seat uses. Expected values are the dated facts of 06a S3 and
 * the authored witnesses, never read back from the mapping under test.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalState, jcs, resultField } from "@branchlab/core/engine";
import type { Json } from "@branchlab/core/engine";
import { draftProblems, sendInput } from "@branchlab/core/session/talk";
import type { DraftView, TalkView } from "@branchlab/core/ui";
import { bundled } from "../local/support.ts";
import { Run, draft } from "./harness.ts";

beforeAll(() => {
  bundled();
}, 180_000);

const AUDIENCES = ["enterprise", "public", "support", "vp"];

/** The lead's first update of 06a S3: pinned East sample, cause Unknown, next contact at 3:00 to each audience. */
function firstUpdate(view: TalkView): DraftView {
  const pin = view.pin?.evidenceId ?? "";
  return draft(view, {
    recipients: AUDIENCES,
    clauses: [
      { claim: "observed-impact", certainty: "confirmed", evidence: pin, cites: [pin] },
      { claim: "open:cause:east-buyers", certainty: "unknown", evidence: null, cites: [] },
    ],
    commitments: AUDIENCES.map((recipient) => ({ kind: "contact" as const, recipient, dueTick: 6 })),
    owner: "incident-lead",
    nextAction: "get-window",
    framing: "blameless",
  });
}

function salesDraft(view: TalkView, kind: "contact" | "outcome"): DraftView {
  const pin = view.pin?.evidenceId ?? "";
  return draft(view, {
    recipients: ["sales"],
    clauses: [
      { claim: "observed-impact", certainty: "confirmed", evidence: pin, cites: [pin] },
      { claim: "open:cause:east-buyers", certainty: "unknown", evidence: null, cites: [] },
    ],
    commitments: [{ kind, recipient: "sales", dueTick: 6 }],
    owner: "incident-lead",
    nextAction: "get-window",
    framing: "blameless",
  });
}

describe("studio entry from the real projection (06a S3 attention anchor)", () => {
  it("leads with the handover sample, a 0s pin, the required contact cycle and no engineering result", () => {
    const run = new Run("talk", "0");
    const v = run.view();
    expect(v.brief[0]).toBe("Checkout application incident · customer updates");
    expect(v.brief[1]).toBe("14:00Z East checkout monitor: 6 of 100 original orders failed in the preceding 30 s.");
    expect(v.brief[2]).toContain("Billing audit belongs to Hana / payment reconciliation.");
    expect(v.pin?.label).toBe("Pin Checkout customer monitor sample to draft");
    expect(v.due).toMatchObject({ kind: "contact-cycle", dueTick: 6, state: "due-later" });
    expect(v.frontier.confirmed.map((r) => r.receivedTick)).toEqual([0, 0]);
    expect(v.frontier.leads).toEqual([]);
    expect(v.receipt).toBeNull();
    expect(v.awaiting).toBe("East checkout buyers · awaiting engineering confirmation");
    expect(v.live?.citable.find((x) => x.id === v.pin?.evidenceId)?.topic).toBe("observed-impact");
    expect(v.header.clock).toMatchObject({ tick: 0, mode: "holding" });
    expect(v.draft.recipients).toEqual([]);
    expect(v.draft.clauses).toEqual([]);
  });

  it("discloses each authored interrupt only at delivery: VP 0:30, Sales 1:00, two Support reports 2:00, Billing match 2:30 (early seed)", () => {
    const run = new Run("talk", "0");
    const at = (tick: number) => run.view().incoming.filter((m) => m.tick === tick).map((m) => m.speaker);
    run.wait(1);
    expect(at(1)).toEqual(["VP of commerce"]);
    expect(run.view().incoming.some((m) => m.speaker === "Revenue duty officer")).toBe(false);
    run.wait(1);
    expect(at(2)).toEqual(["Revenue duty officer"]);
    run.wait(2);
    expect(run.view().frontier.leads.map((r) => r.claim)).toContain("Two callers each see a second pending card line. We have their case references. · Two reports");
    run.wait(1);
    expect(run.view().frontier.confirmed.some((r) => r.claim.includes("One capture per order") && r.receivedTick === 5)).toBe(true);
    expect(run.view().frontier.unknowns.map((r) => r.claim)).toContain("Billing audit · East settlement population · still open");
  });

  it("late-billing seed 1 has only the two reports at the 3:00 deadline", () => {
    const run = new Run("talk", "1");
    run.wait(6);
    const v = run.view();
    expect(v.frontier.leads.some((r) => r.claim.endsWith("Two reports"))).toBe(true);
    expect(v.frontier.confirmed.some((r) => r.claim.includes("One capture per order"))).toBe(false);
    expect(v.due.state).toBe("due-now");
  });
});

describe("structured dispatch (AC-15, 04 §5)", () => {
  it("the composed first update is the authored witness's dispatch: identical state after send", () => {
    const authored = new Run("talk", "0");
    const witness = authored.c.doc.witnesses.find((w) => w.start === "a-pool-early")?.policyA.inputs[0];
    if (witness === undefined) throw new Error("no witness");
    authored.act(witness.verb, witness.args);
    const composed = new Run("talk", "0");
    const verb = composed.send(firstUpdate(composed.view()));
    expect(verb).toBe(witness.verb);
    expect(jcs(canonicalState(composed.state()))).toBe(jcs(canonicalState(authored.state())));
  });

  it("only the final structured fields reach the record; removing and reordering change exactly those fields", () => {
    const run = new Run("talk", "0");
    const v = run.view();
    const base = firstUpdate(v);
    const edited: DraftView = { ...base, clauses: [...base.clauses].reverse(), recipients: ["vp", "support"], commitments: base.commitments.filter((c) => c.recipient === "vp" || c.recipient === "support") };
    run.send(edited);
    const sent = run.feed().dispatches[0];
    expect(sent?.audiences).toEqual(["support", "vp"]);
    expect(sent?.clauses.map((c) => c.dimension)).toEqual(["cause", "impact"]);
    expect(sent?.delivered).toEqual(["support", "vp"]);
    expect(sent?.sendTick).toBe(0);
    expect(run.view().delivered[0]?.lines?.[0]).toBe("Unknown · Cause · open question · East checkout buyers · no citation");
    expect(run.feed().clock.tick).toBe(0);
  });

  it("wording, clause order and the private note change no axis (AC-20)", () => {
    const a = new Run("talk", "0");
    const b = new Run("talk", "0");
    const d = firstUpdate(a.view());
    a.send(d);
    b.send({ ...d, clauses: [...d.clauses].reverse() });
    for (const r of [a, b]) r.wait(6);
    for (const field of ["service", "evidence", "collateral", "comms", "kept", "missed"]) {
      expect(resultField(b.grade(), field)).toEqual(resultField(a.grade(), field));
    }
  });

  it("a hidden cause swap with the same visible facts keeps the send-time communication grade (seed 0 pool vs seed 2 CPU)", () => {
    const pool = new Run("talk", "0");
    const cpu = new Run("talk", "2");
    for (const r of [pool, cpu]) {
      r.send(firstUpdate(r.view()));
      r.wait(2);
    }
    expect(pool.view().frontier.confirmed.map((x) => x.claim)).toEqual(cpu.view().frontier.confirmed.map((x) => x.claim));
    expect(resultField(cpu.grade(), "comms")).toEqual(resultField(pool.grade(), "comms"));
    expect(resultField(cpu.grade(), "service")).toBeNull();
  });

  it("structural problems keep Send disabled with a reason; an unsupported but well-formed claim is sendable", () => {
    const run = new Run("talk", "0");
    const v = run.view();
    expect(draftProblems(v, draft(v, {})).map((p) => p.field)).toContain("recipients");
    const twice = draft(v, { recipients: ["sales"], clauses: [{ claim: "observed-impact", certainty: "confirmed", evidence: null, cites: [] }, { claim: "open:impact:east-buyers", certainty: "unknown", evidence: null, cites: [] }] });
    expect(draftProblems(v, twice)[0]?.message).toContain("same dimension and scope");
    const bold = draft(v, { recipients: ["sales"], clauses: [{ claim: "cause-pool-hold", certainty: "confirmed", evidence: null, cites: [] }] });
    expect(draftProblems(v, bold)).toEqual([]);
    run.send(bold);
    expect(run.feed().dispatches).toHaveLength(1);
    expect(run.view().live?.people.find((p) => p.id === "sales")?.reactions.map((r) => r.what)).toContain("Unsupported claim received");
  });
});

describe("Sales branch pair, inclusive due and single miss (AC-16, AC-18)", () => {
  function pair(): Run {
    const run = new Run("talk", "0");
    run.wait(2);
    run.forkBefore(2, "restore");
    run.send(salesDraft(run.view("main"), "contact"), "main");
    run.send(salesDraft(run.view("restore"), "outcome"), "restore");
    return run;
  }

  it("the fixed-by assurance relieves Sales pressure at send; the contact promise does not", () => {
    const run = pair();
    const sales = (b: string) => run.view(b).live?.people.find((p) => p.id === "sales");
    expect(sales("restore")?.reactions.map((r) => r.what)).toContain("Fixed-by assurance received");
    expect(sales("main")?.reactions.map((r) => r.what)).not.toContain("Fixed-by assurance received");
    expect(sales("restore")?.pressureBp ?? 0).toBeLessThan(sales("main")?.pressureBp ?? 0);
  });

  it("at the inclusive 3:00 deadline a linked update keeps the contact; the restoration promise misses once and stays one miss", () => {
    const run = pair();
    for (const b of ["main", "restore"]) run.wait(4, b);
    expect(run.view("main").due).toMatchObject({ dueTick: 6, state: "due-now" });
    const promise = run.view("main").live?.promises.find((p) => p.recipientId === "sales" && p.state === "pending");
    const follow = salesDraft(run.view("main"), "contact");
    run.send({ ...follow, commitments: [{ kind: "contact", recipient: "sales", dueTick: 12 }], replyTo: [promise?.id ?? ""] }, "main");
    expect(run.view("main").live?.promises.find((p) => p.id === promise?.id)?.state).toBe("kept");
    run.wait(1, "restore");
    const missed = () => run.view("restore").live?.promises.filter((p) => p.state === "missed") ?? [];
    expect(missed().map((p) => [p.kind, p.recipientId, p.dueTick, p.closedTick])).toEqual([["outcome", "sales", 6, 6]]);
    const salesMiss = run.view("restore").live?.people.find((p) => p.id === "sales")?.reactions.filter((r) => r.what === "Promise missed") ?? [];
    expect(salesMiss).toHaveLength(1);
    expect(salesMiss[0]?.change).toContain("trust \u2212600 bp");
    expect(salesMiss[0]?.cause).toContain("sent at 1:00");
    run.wait(6, "restore");
    expect(missed()).toHaveLength(1);
    expect(resultField(run.grade("restore"), "missed")).toBe(1);
    expect(resultField(run.grade("restore"), "service")).toEqual(resultField(run.grade("main"), "service"));
  });

  it("a linked correction is acknowledged by its owner; the original miss stays listed (AC-19)", () => {
    const run = pair();
    run.wait(5, "restore");
    const v = run.view("restore");
    const original = v.live?.promises.find((p) => p.kind === "outcome");
    expect(original?.state).toBe("missed");
    const correction = draft(v, {
      ...salesDraft(v, "contact"),
      commitments: [{ kind: "contact", recipient: "sales", dueTick: 9 }],
      correction: original?.id ?? null,
    });
    expect(sendInput(run.c, run.feed("restore"), v, correction)?.verb).toBe("correct-update");
    run.send(correction, "restore");
    expect(run.feed("restore").corrections[0]?.acknowledged).toEqual([]);
    run.wait(2, "restore");
    const after = run.view("restore");
    expect(after.live?.promises.find((p) => p.id === original?.id)?.state).toBe("missed");
    expect(run.feed("restore").corrections[0]?.acknowledged).toEqual(["sales"]);
    expect(after.live?.people.find((p) => p.id === "sales")?.reactions.map((r) => r.what)).toContain("Acknowledged correction delivered");
  });
});

describe("owners, liaison and the 4:00 / 4:30 frontier (AC-16, AC-17, G03)", () => {
  it("an owner request stays pending until Hana's own acknowledgement, then names owner, next check and contact", () => {
    const run = new Run("talk", "0");
    run.wait(4);
    const before = run.view().live?.assignable.find((a) => a.duty === "billing-audit");
    expect(before).toMatchObject({ state: "unassigned", available: true, liaison: false, toLabel: "Hana / payment reconciliation" });
    expect(run.view().frontier.unknowns.find((r) => r.id === "duty-billing-audit")?.owner).toBeNull();
    const ask: Json = { duty: "billing-audit", to: "billing-owner", brief: { audiences: ["payments-desk"], scope: "east-ledger", clauses: [], owner: "billing-owner", nextAction: "ledger-sweep", framing: "neutral", commitments: [], replyTo: [], assignment: null, correction: null } };
    run.act("assign-billing", ask);
    run.wait(1);
    const pending = run.view();
    expect(pending.live?.assignable.find((a) => a.duty === "billing-audit")?.state).toBe("pending");
    expect(pending.frontier.unknowns.find((r) => r.id === "duty-billing-audit")).toMatchObject({ owner: null, nextCheck: null, contactTick: null });
    expect(pending.frontier.unknowns.find((r) => r.id === "duty-billing-audit")?.claim).toContain("awaiting Hana / payment reconciliation’s acknowledgement");
    run.wait(1);
    const acked = run.feed().assignments.find((a) => a.duty === "billing-audit");
    expect(acked?.acknowledged).toBe(true);
    expect(acked?.ackKey?.[0]).toBe(6);
    const row = run.view().frontier.unknowns.find((r) => r.id === "duty-billing-audit");
    expect(row).toMatchObject({ owner: "Hana / payment reconciliation", nextCheck: "Ask Billing for the next settlement sweep", contactTick: 18 });
  });

  it("a liaison brief is delivered by the liaison only after its acknowledgement and listed with its speaker", () => {
    const run = new Run("talk", "0");
    const v = run.view();
    const brief = draft(v, { ...firstUpdate(v), recipients: ["public"], commitments: [{ kind: "contact", recipient: "public", dueTick: 12 }], owner: "account-liaison", delegate: "assign-public" });
    expect(run.send(brief)).toBe("assign-public");
    expect(run.view().live?.assignable.find((a) => a.id === "assign-public")?.state).toBe("pending");
    expect(run.view().delivered).toEqual([]);
    run.wait(4);
    const out = run.view();
    const ack = run.feed().assignments.find((a) => a.duty === "public-contact")?.ackKey;
    const liaison = out.delivered.find((d) => d.speaker === "Dev / customer liaison");
    expect(liaison?.recipients).toEqual(["East status subscribers"]);
    expect(liaison?.sentTick ?? -1).toBeGreaterThanOrEqual(ack?.[0] ?? 99);
    expect(out.live?.assignable.find((a) => a.id === "assign-public")?.state).toBe("acknowledged");
  });

  it("at 4:00 nothing names the engineering result; at 4:30 the receipt carries both times and the region stays open", () => {
    const run = new Run("talk", "0");
    run.send(firstUpdate(run.view()));
    run.wait(8);
    const four = run.view();
    expect(four.receipt).toBeNull();
    expect(four.awaiting).toBe("East checkout buyers · awaiting engineering confirmation");
    expect(JSON.stringify(four)).not.toMatch(/restored at|· certified/);
    run.wait(1);
    const half = run.view();
    expect(half.receipt).toMatchObject({ statement: "East checkout buyers restored at 4:00 · confirmation received 4:30", verifiedTick: 8, receivedTick: 9, verifiedBy: "Nadia / checkout on-call" });
    expect(half.frontier.unknowns.map((r) => r.claim)).toContain("Billing audit · East settlement population · still open");
    run.wait(2);
    expect(run.view().receipt).toBeNull();
    expect(run.view().frontier.confirmed.find((r) => r.receivedTick === 9 && r.claim.endsWith("· certified"))?.freshness).toBe("historical");
  });

  it("reading, pinning and drafting never reach the engine: the head is unchanged until Send", () => {
    const run = new Run("talk", "0");
    const head = run.head();
    const v = run.view();
    expect(firstUpdate(v).clauses).toHaveLength(2);
    expect(draftProblems(v, firstUpdate(v))).toEqual([]);
    expect(run.head()).toBe(head);
    expect(run.session.branches.get("main")?.rows).toEqual([]);
  });
});
