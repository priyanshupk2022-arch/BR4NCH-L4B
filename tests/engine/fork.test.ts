/**
 * Forks, cursors, cut waits and equal-horizon comparison (04 §8).
 */
import { describe, expect, it } from "vitest";
import { diffBranches, forkFromNode, makeStart, projectSeat, replayRows, submitCommand } from "@branchlab/core/engine";
import type { Cursor, Json, Session } from "@branchlab/core/engine";
import { compileFixture, compileJson, expectReceipt, fixtureJson, headState, play, submit, wait } from "../support/fixtures.ts";
import type { Step } from "../support/fixtures.ts";

const c = compileFixture("pool-limited-ops");
const ROLLBACK: Step[] = [["probe-region", {}], ["probe-pool", {}], ["compare-revision", {}], ["rollback", {}], wait(5)];

function fork(session: Session, from: string, cursor: Cursor, to: string, requestId = `fork-${to}`): Session {
  const b = session.branches.get(from);
  if (b === undefined) throw new Error(`no branch ${from}`);
  const r = submitCommand(session, { kind: "fork", requestId, branchId: from, expectedHead: b.head.digest, cursor, newBranchId: to });
  expectReceipt(r.response);
  return r.session;
}

describe("fork from every indexed boundary", () => {
  const original = play(c, ROLLBACK);
  const main = original.branches.get("main");
  if (main === undefined) throw new Error("no main");

  it("indexes start, every tick crossed and every decision boundary", () => {
    expect(main.boundaries.map((b) => b.cursor)).toEqual([[0, 0], [1, 1], [2, 1], [3, 1], [4, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5]]);
  });

  it("reconstructs the exact parent boundary at each cursor and leaves the parent unchanged", () => {
    const before = JSON.stringify(main.rows) + main.head.digest;
    let s = original;
    main.boundaries.forEach((b, i) => {
      s = fork(s, "main", b.cursor, `child-${String(i)}`);
      const child = s.branches.get(`child-${String(i)}`);
      expect(child?.head.digest).toBe(b.digest);
      const cold = forkFromNode(c, makeStart(c), main.rows, b.cursor, `cold-${String(i)}`);
      expect(cold.boundary.digest).toBe(b.digest);
      expect(cold.boundary.state.rngWord).toBe(b.state.rngWord);
      expect(JSON.stringify(cold.boundary.state.pending)).toBe(JSON.stringify(b.state.pending));
    });
    const after = s.branches.get("main");
    expect(JSON.stringify(after?.rows) + (after?.head.digest ?? "")).toBe(before);
  });

  it("forks Original before decision 4 at 1:30 twice; each child accepts a lawful input and Original keeps its history", () => {
    let s = fork(original, "main", [3, 1], "branch-b");
    s = fork(s, "main", [3, 1], "branch-c");
    expect(headState(s, "branch-b").tick).toBe(3);
    // Decision 4's prestate keeps pending work, known evidence and the RNG cursor.
    expect(headState(s, "branch-b").reads).toEqual(main.boundaries[3]?.state.reads);
    s = submit(s, "branch-b", "bypass", {});
    s = submit(s, "branch-c", "scale-up", {});
    expect(s.branches.get("branch-b")?.rows.map((r) => r.verb)).toEqual(["probe-region", "probe-pool", "compare-revision", "bypass"]);
    expect(s.branches.get("branch-c")?.rows.map((r) => r.verb)).toEqual(["probe-region", "probe-pool", "compare-revision", "scale-up"]);
    expect(s.branches.get("main")?.rows.map((r) => r.verb)).toEqual(["probe-region", "probe-pool", "compare-revision", "rollback", "wait"]);
    expect(s.branches.get("main")?.head.digest).toBe(main.head.digest);
  });

  it("keeps two zero-tick decisions at one time separately replaceable", () => {
    const dx: Json = { path: "checkout-pool", trigger: null, mechanism: null, certainty: "unknown", cites: [], nextCheck: "compare-revision" };
    const s = play(c, [["probe-region", {}], ["probe-pool", {}], ["compare-revision", {}], ["rollback", {}], ["diagnose", dx]]);
    const b = s.branches.get("main");
    const atThree = b?.boundaries.filter((x) => x.tick === 3).map((x) => x.cursor);
    expect(atThree).toEqual([[3, 1], [4, 0], [5, 0]]);
    const between = fork(s, "main", [4, 0], "between");
    expect(headState(between, "between").diagnoses.submissions).toHaveLength(0);
    expect(headState(between, "between").acceptedIndex).toBe(4);
  });
});

describe("cut waits and compulsory probes", () => {
  it("a replacement inside a wait encodes cutWait and replays from scratch to the same head", () => {
    let s = play(c, [wait(8)]);
    s = fork(s, "main", [1, 3], "cut");
    s = submit(s, "cut", "probe-region", {});
    const branch = s.branches.get("cut");
    expect(branch?.rows[1]?.args).toEqual({ cutWait: 3 });
    const replayed = replayRows(c, makeStart(c), branch?.rows ?? []);
    expect(replayed.boundaries[replayed.boundaries.length - 1]?.digest).toBe(branch?.head.digest);
    expect(headState(s, "cut").tick).toBe(4);
  });

  it("forking inside a paid probe neither refunds its time nor reveals its result early", () => {
    const doc = fixtureJson("pool-limited-ops") as { common: { actions: { id: string; costTicks: number }[]; observations: { id: string; costTicks: number }[] } } & Record<string, Json>;
    const slow = JSON.parse(JSON.stringify(doc)) as typeof doc;
    for (const a of slow.common.actions) if (a.id === "compare-revision") a.costTicks = 2;
    for (const o of slow.common.observations) if (o.id === "hold-profile" || o.id === "release-diff") o.costTicks = 2;
    const sc = compileJson(slow as unknown as Json);
    let s = play(sc, [["compare-revision", {}]]);
    s = fork(s, "main", [1, 1], "mid");
    const mid = projectSeat(sc, headState(s, "mid"));
    expect(mid.busy).toEqual({ verb: "compare-revision", remaining: 1 });
    expect(mid.read.some((r) => r.obs === "hold-profile")).toBe(false);
    s = submit(s, "mid", "probe-pool", {});
    const after = headState(s, "mid");
    expect(after.tick).toBe(3);
    expect(after.diagnoses.paid).toEqual([["ops", 3]]);
    expect(s.branches.get("mid")?.rows[1]?.args).toEqual({});
  });
});

describe("equal-horizon comparison", () => {
  it("aligns bypass and rollback at their common prefix and reports raw signed deltas at T", () => {
    let s = play(c, [["probe-region", {}], ["probe-pool", {}]], "a");
    s = fork(s, "a", [2, 1], "b");
    s = submit(s, "a", "bypass", {});
    s = submit(s, "a", "wait", { ticks: 6 });
    s = submit(s, "b", "compare-revision", {});
    s = submit(s, "b", "rollback", {});
    s = submit(s, "b", "wait", { ticks: 5 });
    const a = s.branches.get("a");
    const b = s.branches.get("b");
    if (a === undefined || b === undefined) throw new Error("missing branches");
    const d = diffBranches(c, a, b);
    expect(d.detached).toBe(false);
    expect(d.commonInputs).toBe(2);
    expect(d.divergence?.index).toBe(3);
    expect(d.horizon).toBe(8);
    expect(d.deltas.burnCents).toBe(21000 - 25000);
    expect(d.deltas.failedOrders).toBe(21);
    expect(d.deltas.featureOffers).toBe(-500);
    expect(d.deltas.featureTicks).toBe(-5);
    expect(d.deltas.ttrTicks).toBe(8 - 6);
  });

  it("gives no numeric TTR delta unless both are restored by T", () => {
    let s = play(c, [["probe-region", {}]], "a");
    s = fork(s, "a", [1, 1], "b");
    s = submit(s, "a", "wait", { ticks: 7 });
    s = submit(s, "b", "probe-pool", {});
    s = submit(s, "b", "bypass", {});
    s = submit(s, "b", "wait", { ticks: 6 });
    const a = s.branches.get("a");
    const b = s.branches.get("b");
    if (a === undefined || b === undefined) throw new Error("missing branches");
    const d = diffBranches(c, a, b);
    expect(d.deltas.ttrTicks).toBeNull();
    expect(d.b.measures.ttrTicks).toBe(6);
    expect(d.a.measures.ttrTicks).toBeNull();
  });
});
