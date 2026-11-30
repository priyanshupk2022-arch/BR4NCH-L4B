/**
 * `npm run test:ops` (Vitest half): the wired OpsArena war room below the pixels (07 M6).
 * Real bundled scenario, real session store on an in-memory device, real MessageChannel between
 * the engine host and the view mirror, the one command gateway. Expected numbers are the
 * independent values printed in 05 §3 and 06a/06b S2, not read back from the build.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryStore } from "@branchlab/core/local";
import { FeedHost, FeedMirror, openFeedChannel } from "@branchlab/core/session";
import type { ClientMessage, FeedPort, HostMessage, MirrorSnapshot, SessionStore } from "@branchlab/core/session";
import { actionForCommand, opsView } from "@branchlab/core/session/ops";
import { deskView } from "@branchlab/core/session/views";
import type { SeatInfo } from "@branchlab/core/session/views";
import { CommandGateway } from "@branchlab/core/session";
import { makeStart, openSession } from "@branchlab/core/engine";
import type { Json, Session } from "@branchlab/core/engine";
import type { OpsView } from "@branchlab/core/ui";
import { resolve } from "../../apps/opsarena/src/ops/Terminal.tsx";
import { branchOf, bundled, flagship, headOf, newId, storeOn } from "../local/support.ts";

beforeAll(() => {
  bundled();
}, 180_000);

const SEATS: readonly SeatInfo[] = [
  { seat: "ops", id: "opsarena", title: "OpsArena", verb: "Restore checkout", sentence: "", route: "#/seat/opsarena" },
  { seat: "talk", id: "talktrack", title: "TalkTrack", verb: "Keep people informed", sentence: "", route: "#/seat/talktrack" },
];

function startOps(store: SessionStore, seed = "0") {
  const item = flagship("ops");
  const startId = item.starts.find((s) => s.seed === seed)?.id ?? "";
  return { ...store.startRun({ item, startId, mode: "standard", daily: null }), startId, item };
}

function viewOf(store: SessionStore, branchId: string, startId: string): OpsView {
  const desk = deskView(store.getSnapshot(), branchId, SEATS, null, null);
  if (desk === null) throw new Error("no desk");
  return opsView({ compiled: flagship("ops").compiled, startId, feed: branchOf(store, branchId).feed, header: desk.header });
}

let n = 0;
function act(store: SessionStore, branchId: string, verb: string, args: Json = {}): void {
  const r = store.issue(branchId, headOf(store, branchId), verb, args, `t-${String((n += 1))}`);
  if (!r.ok) throw new Error(`${verb} rejected: ${r.code} ${r.message}`);
}

function command(view: OpsView, text: string): string {
  const c = actionForCommand(flagship("ops").compiled, text);
  if (c === undefined) throw new Error(`no command ${text}`);
  expect(view.commands.some((x) => x.id === c.id)).toBe(true);
  return c.id;
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe("opening war room from the real projection (06a S2, 05 §3 alert payload)", () => {
  it("shows one measured 6/100 alert, the scoped test briefing, one attributed lead and three +30s probes", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    const view = viewOf(store, run.branchId, run.startId);
    expect(view.alert.harm.statement).toBe("6 of 100 original orders failed in the preceding 30 s.");
    expect(view.alert.harm.source).toBe("measured");
    expect(view.alert.harm.scope).toContain("East checkout buyers");
    expect(view.alert.harm.scope).toContain("14:00Z");
    expect(view.alert.endpoint.source).toBe("briefing");
    expect(view.alert.endpoint.scope).toContain("failures below 2.00% · pool below 80.00%");
    expect(view.lead.text).toContain("rev-c81f2a");
    expect(view.chips.map((c) => [c.text, c.costTicks, c.kind])).toEqual([
      ["status checkout", 1, "probe"],
      ["inspect pressure", 1, "probe"],
      ["logs checkout", 1, "probe"],
    ]);
    expect(view.measures).toEqual([]);
    expect(view.receipts).toEqual([]);
    expect(view.header.clock).toMatchObject({ tick: 0, mode: "holding" });
    // Path from the authored dependency edges; nothing sampled yet reads Unknown, settings are labelled.
    expect(view.edges.map((e) => `${e.from}>${e.to}`)).toEqual(["edge>checkout", "checkout>order-pool", "checkout>checkout-fifo", "checkout>suggestions", "checkout>pay"]);
    expect(view.edges.find((e) => e.to === "suggestions")?.kind).toBe("optional");
    expect(view.nodes.find((x) => x.id === "order-pool")).toMatchObject({ reading: null, state: "unknown" });
    expect(view.nodes.find((x) => x.id === "checkout")).toMatchObject({ basis: "setting", reading: "4 workers set" });
  });

  it("offers at most four contextual probes after the first receipt, including the current revision comparison", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    act(store, run.branchId, "status-checkout");
    act(store, run.branchId, "inspect-pressure");
    const view = viewOf(store, run.branchId, run.startId);
    expect(view.chips.length).toBeLessThanOrEqual(4);
    expect(view.chips[0]?.text).toBe("diff rev-c81f2a");
    expect(view.commands.find((c) => c.text === "diff rev-e4b690")?.available).toBe(false);
    expect(view.commands.length).toBe(22);
  });
});

describe("terminal and chips resolve to the same command (AC-10)", () => {
  it("normalizes case and spacing, suggests within one edit, maps aliases and refuses unknown text", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    const view = viewOf(store, run.branchId, run.startId);
    expect(resolve("  STATUS    checkout ", view).exact?.id).toBe("status-checkout");
    expect(resolve("statuz checkout", view).suggestions.map((c) => c.text)).toEqual(["status checkout"]);
    expect(resolve("checkout status", view).suggestions[0]?.text).toBe("status checkout");
    expect(resolve("add servers", view).suggestions[0]?.text).toBe("scale checkout up");
    expect(resolve("sta", view).suggestions.length).toBeLessThanOrEqual(3);
    expect(resolve("reboot everything", view)).toEqual({ exact: null, suggestions: [] });
  });

  it("gives identical target, cost, sample window and values for typed and chip probes on matching branches", async () => {
    const store = await storeOn(new MemoryStore());
    const a = startOps(store);
    const b = startOps(store);
    const chip = viewOf(store, a.branchId, a.startId).chips[0];
    act(store, a.branchId, chip?.id ?? "");
    const typed = resolve("Status Checkout", viewOf(store, b.branchId, b.startId)).exact;
    act(store, b.branchId, typed?.id ?? "");
    const ra = viewOf(store, a.branchId, a.startId).receipts[0];
    const rb = viewOf(store, b.branchId, b.startId).receipts[0];
    const strip = (r: typeof ra) => (r === undefined ? null : { ...r, requestId: "" });
    expect(strip(ra)).toEqual(strip(rb));
    expect(ra?.rows.map((r) => [r.label, r.value])).toEqual([["queue.close orders", 22], ["lookup.repeat attempts per 30 s", 12]]);
    expect([ra?.issuedTick, ra?.sampleFrom, ra?.sampleTo]).toEqual([0, 0, 1]);
    expect(branchOf(store, a.branchId).head.digest).toBe(branchOf(store, b.branchId).head.digest);
  });

  it("keeps all six dated log lines whole, including the 107-character 503, and isolates the 503 on the error slice", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    act(store, run.branchId, command(viewOf(store, run.branchId, run.startId), "logs checkout"));
    act(store, run.branchId, command(viewOf(store, run.branchId, run.startId), "logs checkout errors"));
    const [logs, errors] = viewOf(store, run.branchId, run.startId).receipts;
    expect(logs?.lines).toEqual([
      "13:59:41Z INFO edge GET /assets/basket.css 304 cache=hit rt_ms=2",
      "13:59:43Z INFO batch inventory.cursor saved shard=east-02 duration_ms=11",
      "13:59:45Z INFO pay auth.read status=200 trace_id=441da7966fa7442db9aa2be03d72133a",
      "13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa",
      "13:59:54Z INFO edge GET /ready 200 rt_ms=1 peer=checkout",
      "13:59:57Z INFO collector export=ok spans=128 dropped=0",
    ]);
    expect(Math.max(...(logs?.lines ?? []).map((l) => l.length))).toBe(107);
    expect(errors?.lines).toEqual(["13:59:50Z WARN checkout POST /orders 503 reason=upstream_deadline trace_id=142fe191dcfc42cda32fb25145d6ecfa"]);
    expect(errors?.sampleFrom).toBe(1);
  });
});

describe("telemetry, feed and consequence chain on the reference rollback (AC-09, AC-12)", () => {
  it("dates every sample, keeps old work and shows two fresh drain samples then the qualifying pair at 3:30 and 4:00", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    for (const verb of ["status-checkout", "inspect-pressure", "diff-rev-c81f2a"]) act(store, run.branchId, verb);
    const before = viewOf(store, run.branchId, run.startId);
    const rollback = before.mitigations.find((m) => m.command === "rollback checkout rev-b79a11");
    expect(rollback).toMatchObject({ available: true, costTicks: 1, effectiveDelay: 1 });
    expect(rollback?.existingWork).toBe("22 orders queued · sampled 0:30");
    act(store, run.branchId, "restore-rev-b79a11");
    const pending = viewOf(store, run.branchId, run.startId).change;
    expect(pending).toMatchObject({ acceptedTick: 3, earliestEffect: 4, effectiveTick: 4, revision: "rev-b79a11" });
    act(store, run.branchId, "status-checkout");
    act(store, run.branchId, "status-checkout");
    act(store, run.branchId, "wait", { ticks: 2 });
    const view = viewOf(store, run.branchId, run.startId);
    const queue = view.measures.find((m) => m.label === "queue.close orders");
    expect(queue?.points.map((p) => [p.tick, p.value])).toEqual([[1, 22], [5, 130], [6, 80]]);
    expect(queue?.window).toBeNull();
    expect(queue?.source).toBe("Checkout admission queue");
    const pool = view.measures.find((m) => m.label.startsWith("pool.reserved"));
    expect(pool).toMatchObject({ format: "bp", window: "30 s", severity: "critical", threshold: { value: 8000 } });
    expect(view.change?.windows.map((w) => [w.endTick, w.pass])).toEqual([[5, false], [6, false], [7, true], [8, true]]);
    // 05 §3 reactive room on seed 0: Support at 2:00 (first closing queue ≥70 delivered next tick),
    // release at 2:30 after the first staged build.
    const dated = view.room.map((m) => [m.tick, m.speaker, m.text.slice(0, 40)]);
    expect(dated).toContainEqual([4, "Frontline support", "I have orders with no response yet. Can "]);
    expect(dated).toContainEqual([5, "Regional release controller", "Previous cohort is taking traffic. There"]);
    expect(view.room.every((m, i, all) => i === 0 || (all[i - 1]?.tick ?? 0) <= m.tick)).toBe(true);
  });

  it("finishing records the restored verdict with time to restore from the seat's own grade", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    for (const verb of ["status-checkout", "inspect-pressure", "diff-rev-c81f2a", "restore-rev-b79a11"]) act(store, run.branchId, verb);
    act(store, run.branchId, "wait", { ticks: 4 });
    act(store, run.branchId, "finish", { intent: "close" });
    const view = viewOf(store, run.branchId, run.startId);
    expect(view.verdict).toMatchObject({ state: "restored", ttrTicks: 8 });
    expect(view.waits).toEqual([]);
    expect(view.header.clock.mode).toBe("ended");
  });
});

describe("forks at equal horizon through the gateway (AC-11, 06a S2 add-servers check)", () => {
  function physical(startId: string, last: readonly [string, Json]): { raw: number; timeouts: number | null; served: number; session: Session } {
    const c = flagship("ops").compiled;
    const gw = new CommandGateway(newId);
    let s = openSession(c, makeStart(c, { startId, seat: "ops", dailyDate: null, dailyEdition: null }), "root", "main");
    const steps: [string, Json][] = [["status-checkout", {}], ["inspect-pressure", {}]];
    // Fork the pre-scale node at 1:00: the child takes the branch input and is compared at 2:00.
    for (const [verb, args] of steps) {
      const out = gw.input(s, "main", s.branches.get("main")?.head.digest ?? "", verb, args, gw.requestId());
      s = out.session;
    }
    const pre = s.branches.get("main")?.head;
    const forked = gw.fork(s, "main", pre?.digest ?? "", pre?.cursor ?? [0, 0], "child", gw.requestId());
    s = forked.session;
    for (const [verb, args] of last[0] === "wait" ? [last] : [last, ["wait", { ticks: 1 }] as [string, Json]]) {
      s = gw.input(s, "child", s.branches.get("child")?.head.digest ?? "", verb, args, gw.requestId()).session;
    }
    const row = s.branches.get("child")?.boundaries.map((b) => b.state.flows[0]?.row).filter((r) => r?.tick === 4).at(-1);
    if (row === undefined || row === null) throw new Error("no 2:00 row");
    return { raw: row.rawWaiters, timeouts: row.paymentTimeouts, served: row.served, session: s };
  }

  it("seed 0: wait versus scale is 121 versus 146 raw waiters and 12 versus 14 payment timeouts at 2:00", () => {
    const wait = physical("a-pool-early", ["wait", { ticks: 2 }]);
    const scale = physical("a-pool-early", ["add-worker", {}]);
    expect([wait.raw, scale.raw]).toEqual([121, 146]);
    expect([wait.timeouts, scale.timeouts]).toEqual([12, 14]);
    expect(wait.session.branches.get("main")?.rows.map((r) => r.verb)).toEqual(["status-checkout", "inspect-pressure"]);
  });

  it("seed 2: the same comparison gives 53 versus 98 completed originals", () => {
    expect([physical("c-cpu-early", ["wait", { ticks: 2 }]).served, physical("c-cpu-early", ["add-worker", {}]).served]).toEqual([53, 98]);
  });

  it("the seat sees the matched payment impact only on the scale branch, from the on-call report at 2:30", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    act(store, run.branchId, "status-checkout");
    act(store, run.branchId, "inspect-pressure");
    act(store, run.branchId, "add-worker");
    act(store, run.branchId, "wait", { ticks: 2 });
    const fork = store.forkBefore(run.branchId, headOf(store, run.branchId), 3, "fork-1");
    if (!fork.ok) throw new Error(fork.message);
    act(store, fork.branchId, "wait", { ticks: 3 });
    const scale = viewOf(store, run.branchId, run.startId).room.filter((m) => m.text.includes("Payments is seeing more waits"));
    const wait = viewOf(store, fork.branchId, run.startId).room.filter((m) => m.text.includes("Payments is seeing more waits"));
    expect(scale.map((m) => m.tick)).toEqual([5]);
    expect(wait).toEqual([]);
    expect(viewOf(store, fork.branchId, run.startId).header.clock.tick).toBe(viewOf(store, run.branchId, run.startId).header.clock.tick);
  });

  it("a fork inside the staged rollback keeps the outstanding queue and the remaining stages", async () => {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    for (const verb of ["status-checkout", "inspect-pressure", "diff-rev-c81f2a", "restore-rev-b79a11"]) act(store, run.branchId, verb);
    act(store, run.branchId, "wait", { ticks: 4 });
    const fork = store.forkBefore(run.branchId, headOf(store, run.branchId), 5, "fork-mid");
    if (!fork.ok) throw new Error(fork.message);
    expect(branchOf(store, fork.branchId).head.tick).toBe(4);
    const child = viewOf(store, fork.branchId, run.startId);
    expect(child.change).toMatchObject({ command: "rollback checkout rev-b79a11", effectiveTick: 4 });
    act(store, fork.branchId, "wait", { ticks: 4 });
    expect(viewOf(store, fork.branchId, run.startId).change?.windows).toEqual(viewOf(store, run.branchId, run.startId).change?.windows);
  });
});

describe("projection channel: initial/delta revision check and one gateway (04 §11)", () => {
  async function opened() {
    const store = await storeOn(new MemoryStore());
    const run = startOps(store);
    await store.settled();
    return { store, run };
  }

  function waitFor(mirror: FeedMirror, ok: (s: MirrorSnapshot) => boolean): Promise<MirrorSnapshot> {
    return new Promise((done) => {
      const check = () => {
        const s = mirror.getSnapshot();
        if (ok(s)) {
          off();
          done(s);
        }
      };
      const off = mirror.subscribe(check);
      check();
    });
  }

  it("mirrors the host exactly over a MessageChannel and advances one revision per accepted input", async () => {
    const { store, run } = await opened();
    const ch = openFeedChannel(store.feedSource(), run.branchId, { newId });
    const first = await waitFor(ch.mirror, (s) => s.status === "ready");
    expect(first.state).toEqual(branchOf(store, run.branchId).feed);
    const rev = first.revision ?? 0;
    expect(ch.mirror.issue("status-checkout", {})).not.toBeNull();
    const second = await waitFor(ch.mirror, (s) => (s.revision ?? 0) > rev && s.inflight === 0);
    expect(second.head).toBe(headOf(store, run.branchId));
    expect(second.state).toEqual(branchOf(store, run.branchId).feed);
    expect(second.refreshes).toBe(0);
    ch.close();
  });

  it("a double activation against one head reuses its request ID and adds exactly one decision", async () => {
    const { store, run } = await opened();
    const ch = openFeedChannel(store.feedSource(), run.branchId, { newId });
    await waitFor(ch.mirror, (s) => s.status === "ready");
    const a = ch.mirror.issue("status-checkout", {});
    const b = ch.mirror.issue("status-checkout", {});
    expect(a).toBe(b);
    await waitFor(ch.mirror, (s) => s.inflight === 0 && s.state?.clock.tick === 1);
    await settle();
    expect(branchOf(store, run.branchId).decisions).toHaveLength(1);
    expect(branchOf(store, run.branchId).head.tick).toBe(1);
    ch.close();
  });

  it("a dropped delta sends exactly one refresh, holds commits until the initial arrives, then converges", async () => {
    const { store, run } = await opened();
    const channel = new MessageChannel();
    let drop = false;
    const refreshes: ClientMessage[] = [];
    const hostPort: FeedPort<ClientMessage, HostMessage> = {
      postMessage: (m) => {
        if (drop && m.kind === "delta") {
          drop = false;
          return;
        }
        channel.port1.postMessage(m);
      },
      onmessage: null,
    };
    channel.port1.onmessage = (e: MessageEvent<ClientMessage>) => {
      if (e.data.kind === "refresh") refreshes.push(e.data);
      hostPort.onmessage?.({ data: e.data });
    };
    const viewPort: FeedPort<HostMessage, ClientMessage> = { postMessage: (m) => channel.port2.postMessage(m), onmessage: null };
    channel.port2.onmessage = (e: MessageEvent<HostMessage>) => viewPort.onmessage?.({ data: e.data });
    const host = new FeedHost(store.feedSource(), hostPort);
    const mirror = new FeedMirror(viewPort, run.branchId, { newId });
    await waitFor(mirror, (s) => s.status === "ready");
    drop = true;
    act(store, run.branchId, "status-checkout");
    act(store, run.branchId, "inspect-pressure");
    const healed = await waitFor(mirror, (s) => s.status === "ready" && s.refreshes === 1 && s.state?.clock.tick === 2);
    expect(refreshes).toHaveLength(1);
    expect(healed.state).toEqual(branchOf(store, run.branchId).feed);
    expect(healed.head).toBe(headOf(store, run.branchId));
    host.close();
    mirror.close();
    channel.port1.close();
    channel.port2.close();
  });

  it("refuses to issue while refreshing and ignores an older revision", async () => {
    const { store, run } = await opened();
    const port: FeedPort<HostMessage, ClientMessage> = { postMessage: () => undefined, onmessage: null };
    const mirror = new FeedMirror(port, run.branchId, { newId });
    const state = branchOf(store, run.branchId).feed;
    port.onmessage?.({ data: { protocol: 1, kind: "initial", branchId: run.branchId, head: "h2", revision: 2, state } });
    port.onmessage?.({ data: { protocol: 1, kind: "initial", branchId: run.branchId, head: "h1", revision: 1, state } });
    expect(mirror.getSnapshot()).toMatchObject({ head: "h2", revision: 2, status: "ready" });
    port.onmessage?.({ data: { protocol: 1, kind: "delta", branchId: run.branchId, head: "h4", revision: 4, prior: 3, changes: [] } });
    expect(mirror.getSnapshot()).toMatchObject({ status: "refreshing", head: "h2", refreshes: 1 });
    expect(mirror.issue("status-checkout", {})).toBeNull();
    port.onmessage?.({ data: { protocol: 1, kind: "delta", branchId: run.branchId, head: "h5", revision: 5, prior: 4, changes: [] } });
    expect(mirror.getSnapshot().refreshes).toBe(1);
  });
});
