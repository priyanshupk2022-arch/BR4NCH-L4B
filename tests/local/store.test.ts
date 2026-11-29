/**
 * `npm run test:storage` (Vitest half): the session store on a real LocalStore contract with
 * failures injected only at the storage boundary (07 M5, V5 step 3 at M5 depth).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryStore, StorageError, decodeTree } from "@branchlab/core/local";
import { SessionStore } from "@branchlab/core/session";
import { FlakyStore, branchOf, bundled, deps, flagship, headOf, quota, storeOn } from "./support.ts";

beforeAll(() => {
  bundled();
}, 180_000);

function start(store: SessionStore, seat: "ops" | "talk" = "ops") {
  const item = flagship(seat);
  return store.startRun({ item, startId: item.starts[0]?.id ?? "", mode: "standard", daily: null });
}

let requests = 0;
function act(store: SessionStore, branchId: string, verb: string, args: Record<string, unknown> = {}, requestId = `r-${verb}-${String((requests += 1))}`) {
  return store.issue(branchId, headOf(store, branchId), verb, args as never, requestId);
}

describe("accepted in memory versus saved on device", () => {
  it("shows saving until the commit completes, then saved with the exact head", async () => {
    const device = new MemoryStore();
    const store = await storeOn(device);
    const entered = start(store);
    expect(branchOf(store, entered.branchId).durability).toBe("saving");
    await store.settled();
    expect(branchOf(store, entered.branchId).durability).toBe("saved");
    const receipt = act(store, entered.branchId, "status-checkout");
    expect(receipt.ok).toBe(true);
    const after = branchOf(store, entered.branchId);
    expect(after.durability).toBe("saving");
    expect(after.durable?.digest).not.toBe(after.head.digest);
    await store.settled();
    const saved = branchOf(store, entered.branchId);
    expect(saved.durability).toBe("saved");
    expect(saved.durable?.digest).toBe(saved.head.digest);
    expect(saved.projection.tick).toBe(1);
    expect(store.getSnapshot().unsaved).toBe(false);
  });

  it("restores the exact head in a new tab and returns the original receipt for a retried request", async () => {
    const device = new MemoryStore();
    const a = await storeOn(device);
    const entered = start(a);
    act(a, entered.branchId, "status-checkout", {}, "req-status");
    expect(act(a, entered.branchId, "inspect-pressure", {}, "req-pressure").ok).toBe(true);
    await a.settled();
    const head = headOf(a, entered.branchId);
    const tick = branchOf(a, entered.branchId).projection.tick;

    const b = await storeOn(device);
    const opened = await b.openBranch(entered.branchId);
    expect(opened?.index).toBe(2);
    expect(headOf(b, entered.branchId)).toBe(head);
    expect(branchOf(b, entered.branchId).projection.tick).toBe(tick);
    const loaded = await device.loadRun(entered.runId);
    const retried = b.issue(entered.branchId, loaded?.decisions.find((d) => d.index === 2)?.expectedHead ?? "", "inspect-pressure", {}, "req-pressure");
    expect(retried.ok).toBe(true);
    expect(headOf(b, entered.branchId)).toBe(head);
  });

  it("writes start, every-32 and current/prior head checkpoints only", async () => {
    const device = new MemoryStore();
    const store = await storeOn(device);
    const entered = start(store);
    for (let i = 0; i < 33; i += 1) {
      const r = act(store, entered.branchId, "wait", { ticks: 1 });
      expect(r.ok).toBe(true);
      await store.settled();
    }
    const loaded = await device.loadRun(entered.runId);
    const kinds = (loaded?.checkpoints ?? []).map((c) => `${c.kind}:${String(c.index)}`).sort();
    expect(kinds).toEqual(["every-32:32", "head:33", "start:0"]);
    const reopened = await storeOn(device);
    expect((await reopened.openBranch(entered.branchId))?.index).toBe(33);
  });
});

describe("two tabs at one expected head", () => {
  it("keeps the losing proposal and can save it as a separate branch", async () => {
    const device = new MemoryStore();
    const a = await storeOn(device);
    const entered = start(a);
    await a.settled();
    const b = await storeOn(device);
    await b.openBranch(entered.branchId);
    act(a, entered.branchId, "status-checkout");
    await a.settled();
    act(b, entered.branchId, "inspect-pressure");
    await b.settled();
    const lost = branchOf(b, entered.branchId);
    expect(lost.durability).toBe("conflict");
    expect(lost.decisions.at(-1)?.label).toBe("Worker and pool sample");
    const kept = await b.keepAsBranch(entered.branchId);
    expect(kept).not.toBeNull();
    const loaded = await device.loadRun(entered.runId);
    expect(loaded?.branches).toHaveLength(2);
    const fresh = await storeOn(device);
    await fresh.openRun(entered.runId);
    const run = fresh.getSnapshot().runs.get(entered.runId);
    expect(run?.branches.map((x) => x.decisions.at(-1)?.label).sort()).toEqual(["Order flow / 30 s", "Worker and pool sample"]);
  });
});

describe("session-only fallback", () => {
  it("denied from the start: every head is session-only and the tree exports from memory", async () => {
    const store = new SessionStore(deps(() => Promise.reject(new StorageError("denied", "SecurityError: injected"))));
    await store.open();
    expect(store.getSnapshot().storage.mode).toBe("session-only");
    const entered = start(store);
    act(store, entered.branchId, "status-checkout");
    await store.settled();
    expect(branchOf(store, entered.branchId).durability).toBe("session-only");
    expect(store.getSnapshot().unsaved).toBe(true);
    const file = await store.exportRun(entered.runId);
    expect(file?.name).toMatch(/\.branchlab-replay\.json$/);
    const tree = decodeTree(file?.bytes ?? new Uint8Array());
    expect(tree.branches[0]?.boundary.digest).toBe(headOf(store, entered.branchId));

    const writable = await storeOn(new MemoryStore());
    const imported = await writable.importFile(file?.bytes ?? new Uint8Array());
    expect(imported.ok).toBe(true);
    if (!imported.ok || imported.kind !== "tree") throw new Error("expected a tree import");
    expect(headOf(writable, imported.branchId)).toBe(headOf(store, entered.branchId));
    expect(branchOf(writable, imported.branchId).projection.tick).toBe(branchOf(store, entered.branchId).projection.tick);
    const again = await writable.importFile(file?.bytes ?? new Uint8Array());
    expect(again.ok && again.kind === "tree" && again.duplicate).toBe(true);
  });

  it("quota mid-run: the first failed write announces once, the last save stays intact, retry writes the tail", async () => {
    const device = new FlakyStore();
    const store = await storeOn(device);
    const entered = start(store);
    act(store, entered.branchId, "status-checkout");
    await store.settled();
    const durable = branchOf(store, entered.branchId).durable;
    device.failCommits = quota();
    act(store, entered.branchId, "inspect-pressure");
    await store.settled();
    const snap = store.getSnapshot();
    expect(snap.storage.mode).toBe("session-only");
    expect(snap.announce.text).toBe("Saving stopped. Session only · export before closing.");
    const announced = snap.announce.id;
    act(store, entered.branchId, "wait", { ticks: 1 });
    await store.settled();
    expect(store.getSnapshot().announce.id).toBe(announced);
    expect(branchOf(store, entered.branchId).durability).toBe("session-only");
    expect((await device.loadRun(entered.runId))?.branches[0]?.head.digest).toBe(durable?.digest);

    device.failCommits = null;
    expect(await store.retrySaving()).toBe(true);
    const saved = branchOf(store, entered.branchId);
    expect(saved.durability).toBe("saved");
    expect((await device.loadRun(entered.runId))?.branches[0]?.head.digest).toBe(saved.head.digest);
  });

  it("a corrupted latest generation opens the prior validated head and names the lost decision", async () => {
    const device = new FlakyStore();
    const store = await storeOn(device);
    const entered = start(store);
    act(store, entered.branchId, "status-checkout");
    await store.settled();
    const prior = headOf(store, entered.branchId);
    act(store, entered.branchId, "inspect-pressure");
    await store.settled();
    device.tamper = (run) => ({ ...run, decisions: run.decisions.map((d) => (d.index === 2 ? { ...d, issueTick: d.issueTick + 1 } : d)) });
    const reopened = await storeOn(device);
    await reopened.openBranch(entered.branchId);
    const b = branchOf(reopened, entered.branchId);
    expect(b.durability).toBe("last-intact");
    expect(b.head.digest).toBe(prior);
    expect(b.lost).toMatch(/Decision 2 could not be verified/);
    expect((await device.inner.loadRun(entered.runId))?.decisions.find((d) => d.index === 2)?.issueTick).toBe(1);
  });

  it("a cleared store opens nothing and names the missing run", async () => {
    const store = await storeOn(new MemoryStore());
    expect(await store.openBranch("not-on-this-device")).toBeNull();
    expect(store.getSnapshot().recoveries.get("not-on-this-device")?.reason).toMatch(/not saved on this device/);
    expect(store.getSnapshot().history.runs).toEqual([]);
  });
});
