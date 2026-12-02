/**
 * `npm run test:branch` · the wired debrief below the pixels (07 M8): real bundled flagships, the
 * real session store on in-memory devices, the one gateway. S5 view, rename, practice measures on
 * finish, handoff by file (original → copy → return → attach once) and detached returns.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryStore, decodeMoment, readCapsule, capsuleBytes } from "@branchlab/core/local";
import type { SessionStore } from "@branchlab/core/session";
import { postmortemView, reportDoc, cardView } from "@branchlab/core/session/postmortem";
import { debriefOf } from "@branchlab/core/session/debrief";
import { deskView } from "@branchlab/core/session/views";
import type { SeatInfo } from "@branchlab/core/session/views";
import type { Json } from "@branchlab/core/engine";
import { branchOf, bundled, flagship, headOf, storeOn } from "../local/support.ts";
import { witness } from "./flagship.ts";

beforeAll(() => {
  bundled();
}, 180_000);

const SEATS: readonly SeatInfo[] = [
  { seat: "ops", id: "opsarena", title: "OpsArena", verb: "", sentence: "", route: "#/seat/opsarena" },
  { seat: "talk", id: "talktrack", title: "TalkTrack", verb: "", sentence: "", route: "#/seat/talktrack" },
];

let n = 0;
function act(store: SessionStore, branchId: string, verb: string, args: Json): void {
  const r = store.issue(branchId, headOf(store, branchId), verb, args, `m8-${String((n += 1))}`);
  if (!r.ok) throw new Error(`${verb} rejected: ${r.code} ${r.message}`);
}

function header(store: SessionStore, branchId: string) {
  const desk = deskView(store.getSnapshot(), branchId, SEATS, null, null);
  if (desk === null) throw new Error("no desk");
  return desk.header;
}

/** Original plays reference A; Branch B forks before decision 3 and plays reference B. */
async function opsRun(store: SessionStore) {
  const item = flagship("ops");
  const startId = item.starts.find((s) => s.seed === "0")?.id ?? "";
  const run = store.startRun({ item, startId, mode: "standard", daily: null });
  for (const i of witness(item, "policyA")) act(store, run.branchId, i.verb, i.args);
  const forked = store.forkBefore(run.branchId, headOf(store, run.branchId), 3, `m8-fork-${String((n += 1))}`);
  if (!forked.ok) throw new Error("fork rejected");
  for (const i of witness(item, "policyB").slice(2)) act(store, forked.branchId, i.verb, i.args);
  await store.settled();
  return { run, b: forked.branchId };
}

describe("S5 from the engine: outcome, four axes with facts then, tree records and the 4:00 comparison", () => {
  it("builds the debrief of Branch B compared with the Original", async () => {
    const store = await storeOn(new MemoryStore());
    const { run, b } = await opsRun(store);
    const data = debriefOf(store, b, null, run.branchId, header(store, b));
    if (data === null) throw new Error("no debrief");
    const view = postmortemView(data, { header: header(store, b), otherSeat: null, link: { state: "none", href: null, detail: null } });
    expect(view.outcome).toMatch(/restored in 4:00/);
    expect(view.axes.map((a) => a.name)).toEqual(["Service Recovery", "Evidence & Diagnostic Discipline", "Collateral Damage", "Communication & Promise Integrity"]);
    expect(view.axes.find((a) => a.id === "service")?.scoreBp).toBe(10_000);
    expect(view.axes.find((a) => a.id === "collateral")?.scoreBp).toBe(5_800);
    // Every assessed criterion names its actor and time; the evidence criteria cite records the seat read.
    const evidence = view.live?.criteria["evidence"] ?? [];
    expect(evidence.length).toBe(3);
    expect(evidence.some((c) => c.facts.length > 0)).toBe(true);
    expect(evidence.some((c) => c.decisions.some((d) => d.label.includes("submit diagnosis")))).toBe(true);
    // One record set: start, ticks, predecisions, endpoints on both branches, child under its fork.
    const kinds = new Set(view.nodes.map((x) => x.kind));
    expect([...kinds].sort()).toEqual(["endpoint", "predecision", "start", "tick"]);
    const childNodes = view.nodes.filter((x) => x.branchId === b);
    expect(childNodes.every((x) => x.depth === 1 && x.parentNodeId !== null)).toBe(true);
    expect(view.live?.chronological.length).toBe(view.nodes.length);
    // The comparison is A = Original, B = Branch B through 4:00 (06a S5 table).
    const cmp = view.compare;
    if (cmp === null) throw new Error("no compare");
    expect(cmp.a).toBe("Original");
    expect(cmp.b).toBe("Branch B");
    expect(cmp.commonThrough).toBe("Common ancestor · after decision 2 at 1:00");
    expect(cmp.firstChange).toMatch(/^Decision 3 at 1:00/);
    expect(cmp.firstSignal).not.toBe("No different signal yet");
    const row = (m: string) => cmp.rows.find((r) => r.measure.startsWith(m));
    expect(row("Time to restore")).toMatchObject({ a: "3:00", b: "4:00", delta: "+1:00 later" });
    expect(row("Distinct failed orders")).toMatchObject({ a: "0", b: "21", delta: "+21 orders" });
    expect(row("Offers without")).toMatchObject({ a: "500", b: "0" });
    expect(row("Estimated lost contribution")).toMatchObject({ a: "$250.00", b: "$210.00", delta: "−$40.00" });
    expect(row("Collateral Damage")).toMatchObject({ a: "50.00%", b: "58.00%", delta: "+8.00 pp" });
  });

  it("forks from a tree node through the gateway and leaves the parent unchanged", async () => {
    const store = await storeOn(new MemoryStore());
    const { run } = await opsRun(store);
    const data = debriefOf(store, run.branchId, null, null, header(store, run.branchId));
    const node = data?.index.records.find((r) => r.branchId === run.branchId && r.kind === "predecision" && r.decision === 4);
    if (data === null || node === undefined) throw new Error("no node");
    const parentHead = headOf(store, run.branchId);
    const r = store.fork(run.branchId, parentHead, node.cursor, "m8-tree-fork");
    if (!r.ok) throw new Error("fork rejected");
    expect(r.tick).toBe(3);
    expect(r.index).toBe(3);
    expect(headOf(store, run.branchId)).toBe(parentHead);
    expect(branchOf(store, r.branchId).name).toBe("Branch C");
  });

  it("renames a branch for presentation only and keeps the name across a reload", async () => {
    const device = new MemoryStore();
    const store = await storeOn(device);
    const { run, b } = await opsRun(store);
    const digest = headOf(store, b);
    expect(store.rename(b, "Rollback first")).toEqual({ ok: true });
    await store.settled();
    expect(headOf(store, b)).toBe(digest);
    const again = await storeOn(device);
    await again.openRun(run.runId);
    expect(branchOf(again, b).name).toBe("Rollback first");
    expect(store.rename(b, " ")).toMatchObject({ ok: false });
  });

  it("finishing records typed measures: TTR 3:00 restored with a verified cause on a reviewed seed", async () => {
    const store = await storeOn(new MemoryStore());
    await opsRun(store);
    const p = store.practiceOf("ops", flagship("ops").incidentId);
    expect(p.runs).toBe(2);
    expect(p.values.map((v) => v.ms)).toEqual([180_000, 240_000]);
    expect(p.meanMs).toBe(210_000);
    expect(p.responder.earned).toBe(flagship("ops").receipt.review === "reviewed");
  });
});

describe("handoff by file: original → copy → return → attach once; foreign return is detached", () => {
  it("plays a copy in a fresh browser, returns one changed decision and attaches it once", async () => {
    const sender = await storeOn(new MemoryStore());
    const { run } = await opsRun(sender);
    // Share the Original before decision 3 at 1:00.
    const original = debriefOf(sender, run.branchId, null, null, header(sender, run.branchId));
    const node = original?.index.records.find((r) => r.branchId === run.branchId && r.kind === "predecision" && r.decision === 3);
    if (node === undefined) throw new Error("no node");
    const file = sender.exportMoment(run.branchId, "original", node.cursor);
    if ("error" in file) throw new Error(file.error);
    const moment = decodeMoment(file.bytes);
    expect(moment.kind).toBe("original");
    expect(moment.boundary.tick).toBe(2);
    expect(capsuleBytes(moment.capsule).length).toBeLessThanOrEqual(1024);
    expect(readCapsule(capsuleBytes(moment.capsule)).outcome).toBe("in-progress");
    // The shared prefix carries no later decision.
    expect(moment.rows.map((r) => r.verb)).toEqual(["status-checkout", "inspect-pressure"]);

    const guest = await storeOn(new MemoryStore());
    const copy = await guest.importFile(file.bytes);
    if (!copy.ok || copy.kind !== "tree") throw new Error(copy.ok ? "wrong kind" : copy.reason);
    expect(copy.moment).toBe("copy");
    expect(branchOf(guest, copy.branchId).name).toBe("Your copy");
    expect(branchOf(guest, copy.branchId).head.tick).toBe(2);
    act(guest, copy.branchId, "diff-rev-c81f2a", {});
    act(guest, copy.branchId, "restore-rev-b79a11", {});
    await guest.settled();
    const back = guest.exportMoment(copy.branchId, "return");
    if ("error" in back) throw new Error(back.error);
    expect(decodeMoment(back.bytes).ancestor?.digest).toBe(moment.boundary.digest);

    const attached = await sender.importFile(back.bytes);
    if (!attached.ok || attached.kind !== "tree") throw new Error(attached.ok ? "wrong kind" : attached.reason);
    expect(attached.moment).toBe("return");
    expect(attached.duplicate).toBe(false);
    expect(branchOf(sender, attached.branchId).parent?.branchId).toBe(run.branchId);
    expect(branchOf(sender, attached.branchId).name.startsWith("Return · Branch")).toBe(true);
    const twice = await sender.importFile(back.bytes);
    if (!twice.ok || twice.kind !== "tree") throw new Error("second import failed");
    expect(twice.duplicate).toBe(true);
    expect(twice.branchId).toBe(attached.branchId);
    const count = [...sender.getSnapshot().runs.values()].find((r) => r.record.runId === run.runId)?.branches.length;
    expect(count).toBe(3);
    // The attached return compares with the original from the common ancestor.
    const dx = debriefOf(sender, attached.branchId, null, run.branchId, header(sender, attached.branchId));
    expect(dx?.compare?.detached).toBe(false);
    expect(dx?.compare?.firstChange?.index).toBe(3);

    // A browser without that root imports the same return as a labelled detached history.
    const stranger = await storeOn(new MemoryStore());
    const foreign = await stranger.importFile(back.bytes);
    if (!foreign.ok || foreign.kind !== "tree") throw new Error(foreign.ok ? "wrong kind" : foreign.reason);
    expect(foreign.moment).toBe("detached");
    expect(branchOf(stranger, foreign.branchId).name).toBe("Detached return");
  });

  it("the card is spoiler-safe and the report has ten groups, both from the same projection", async () => {
    const store = await storeOn(new MemoryStore());
    const { run, b } = await opsRun(store);
    const data = debriefOf(store, run.branchId, null, b, header(store, run.branchId));
    if (data === null) throw new Error("no debrief");
    const card = cardView(data, null);
    expect(card.cost).toBe("500 offers without basket recommendations × $0.50 · $250.00 estimated contribution lost");
    expect(card.time).toBe("Time to restore 3:00");
    expect(card.link).toBeNull();
    const text = JSON.stringify(card);
    // No decisive input and no cause in the card.
    for (const hidden of ["Bypass", "bypass", "pool-hold", "Pool hold", "release-trigger", "Release trigger", "diagnos"]) expect(text).not.toContain(hidden);
    const doc = reportDoc(data, null);
    expect(doc.axes).toHaveLength(4);
    // Compare with Branch B as the baseline A; the playing Original is B: $250 − $210.
    expect(doc.diff?.rows.find((r) => r.measure.startsWith("Estimated"))?.delta).toBe("+$40.00");
    expect(doc.diagnosis).toMatch(/submitted at 4:00/);
  });
});
